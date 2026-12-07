import { test } from "vitest";
import assert from "node:assert/strict";
import { inScope, safePath, secretLike, validateBlob, registrationLeaseArgs, discoveryMessage } from "../agent-execution.mjs";

test("exact files and directory prefixes do not overmatch siblings", () => {
  assert.equal(inScope("apps/web/a.ts",["apps/web/"]),true);
  assert.equal(inScope("apps/web-other/a.ts",["apps/web/"]),false);
  assert.equal(inScope("package.json.bak",["package.json"]),false);
});
test("restricted paths are refused", () => {
  for(const path of [".env","apps/web/.env.local","../outside","/tmp/file","keys/private.pem","id_ed25519"]) assert.equal(safePath(path),false);
  assert.equal(safePath("apps/web/page.tsx"),true);
});
test("common credential formats are screened without using real credentials", () => {
  assert.equal(secretLike("ghp_"+"x".repeat(36)),true);
  assert.equal(secretLike("-----BEGIN "+"PRIVATE KEY-----"),true);
  assert.equal(secretLike("const label = 'hello'"),false);
});

test("checkpoint rejects symlinks, binary blobs, oversized blobs and synthetic secrets", () => {
  for (const [mode,bytes] of [
    ["120000",Buffer.from("target")],
    ["160000",Buffer.from("submodule")],
    ["100644",Buffer.from([0,1,2])],
    ["100644",Buffer.alloc(1024*1024+1,65)],
    ["100644",Buffer.from("ghp_"+"x".repeat(36))]
  ]) assert.throws(()=>validateBlob(mode,bytes,"src/file"));
  assert.doesNotThrow(()=>validateBlob("100644",Buffer.from("safe text"),"src/file"));
});
test("pathspec injection and traversal are refused", () => {
  for(const p of [":(glob)**","-option","a/../b","a/./b","a\\b","a\nb"]) assert.equal(safePath(p),false);
});

test("a replacement checkout recovers only published bytes after worker interruption", async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { execFileSync } = await import("node:child_process");
  const root = mkdtempSync(join(tmpdir(),"studio-recovery-"));
  const remote=join(root,"remote.git"), worker=join(root,"worker"), replacement=join(root,"replacement");
  const git=(cwd,...args)=>execFileSync("git",args,{cwd,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
  try {
    git(root,"init","--bare","--initial-branch=main",remote);
    mkdirSync(worker);
    git(worker,"init","--initial-branch=main");
    git(worker,"config","user.name","Recovery Test");
    git(worker,"config","user.email","test@example.invalid");
    writeFileSync(join(worker,"work.txt"),"baseline");
    git(worker,"add","work.txt");git(worker,"commit","-m","base");
    git(worker,"remote","add","origin",remote);git(worker,"push","origin","main");
    const base=git(worker,"rev-parse","HEAD");
    git(worker,"switch","-c","agent/task/1-original");
    writeFileSync(join(worker,"work.txt"),"published increment");
    git(worker,"add","work.txt");git(worker,"commit","-m","checkpoint");git(worker,"push","origin","HEAD");
    const checkpoint=git(worker,"rev-parse","HEAD");
    writeFileSync(join(worker,"work.txt"),"unpublished increment");
    rmSync(worker,{recursive:true,force:true});
    git(root,"clone",remote,replacement);
    git(replacement,"switch","-c","agent/task/1-replacement",checkpoint);
    assert.equal(readFileSync(join(replacement,"work.txt"),"utf8"),"published increment");
    assert.equal(git(replacement,"rev-parse","origin/main"),base);
    assert.equal(git(replacement,"rev-parse","origin/agent/task/1-original"),checkpoint);
  } finally {rmSync(root,{recursive:true,force:true});}
});

test("remote registration is create-only and stale release cannot delete a new owner", async () => {
  const { mkdtempSync, mkdirSync, rmSync }=await import("node:fs");
  const { tmpdir }=await import("node:os");
  const { join }=await import("node:path");
  const { execFileSync }=await import("node:child_process");
  const root=mkdtempSync(join(tmpdir(),"studio-lock-"));
  const remote=join(root,"remote.git"), a=join(root,"a"), b=join(root,"b");
  const git=(cwd,...args)=>execFileSync("git",args,{cwd,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
  const ref="refs/heads/studio/registration-lock";
  try {
    git(root,"init","--bare","--initial-branch=main",remote);
    mkdirSync(a);git(a,"init","--initial-branch=main");
    git(a,"config","user.name","Test");git(a,"config","user.email","test@example.invalid");
    git(a,"commit","--allow-empty","-m","baseline");
    git(a,"remote","add","origin",remote);git(a,"push","origin","main");
    git(root,"clone",remote,b);
    git(b,"config","user.name","Test");git(b,"config","user.email","test@example.invalid");
    const tree=git(a,"rev-parse","HEAD^{tree}");
    const one=git(a,"commit-tree",tree,"-p","HEAD","-m","owner one");
    const two=git(b,"commit-tree",tree,"-p","HEAD","-m","owner two");
    git(a,...registrationLeaseArgs(one));
    assert.throws(()=>git(b,...registrationLeaseArgs(two)));
    git(a,"push","--force-with-lease="+ref+":"+one,"origin",":"+ref);
    git(b,...registrationLeaseArgs(two));
    assert.throws(()=>git(a,"push","--force-with-lease="+ref+":"+one,"origin",":"+ref));
    assert.equal(git(b,"ls-remote","origin",ref).split(/\s/)[0],two);
  } finally {rmSync(root,{recursive:true,force:true});}
});

test("actual agent CLI starts, checkpoints, rejects stale owner, recovers and finishes", async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, chmodSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const { execFileSync } = await import("node:child_process");
  const root=mkdtempSync(join(tmpdir(),"studio-cli-"));
  const remote=join(root,"remote.git"), a=join(root,"a"), b=join(root,"b"), bin=join(root,"bin"), state=join(root,"api.json");
  const origin="https://github.com/example/studio.git";
  const cli=fileURLToPath(new URL("../agent-execution.mjs",import.meta.url));
  const env={...process.env,PATH:bin+":"+process.env.PATH,STUDIO_TEST_STATE:state,GIT_CONFIG_COUNT:"1",GIT_CONFIG_KEY_0:"url."+remote+".insteadOf",GIT_CONFIG_VALUE_0:origin};
  const run=(cwd,cmd,...args)=>execFileSync(cmd,args,{cwd,env,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
  const git=(cwd,...args)=>run(cwd,"git",...args);
  const agent=(cwd,...args)=>run(cwd,process.execPath,cli,...args);
  try {
    mkdirSync(bin);mkdirSync(a);
    writeFileSync(state,JSON.stringify({prs:[]}));
    // GitHub API double; all Git operations and production CLI commands are real.
    const gh=String.raw`#!/usr/bin/env node
const fs=require("node:fs");
const file=process.env.STUDIO_TEST_STATE;
const db=JSON.parse(fs.readFileSync(file,"utf8"));
const a=process.argv.slice(2);
const out=x=>console.log(JSON.stringify(x));
const val=k=>a[a.indexOf(k)+1];
const save=()=>fs.writeFileSync(file,JSON.stringify(db));
if(a[0]==="api"){
 const path=a.at(-1);
 if(path.includes("/pulls?")) out([db.prs.filter(p=>p.state==="open")]);
 else if(path.includes("/files?")) out([[]]);
 else if(path.includes("/pulls/")) out(db.prs.find(p=>p.number===Number(path.split("/").at(-1))));
 else if(path.includes("/issues?")) out([[]]);
 else if(path.includes("/issues/")) out({state:"open",title:"Fixture task"});
 else process.exit(1);
}else if(a[0]==="pr"&&a[1]==="create"){
 const p={number:db.prs.length+1,state:"open",draft:true,merged:false,body:val("--body"),head:{ref:val("--head"),repo:{full_name:"example/studio"}}};
 db.prs.push(p);save();out(p);
}else if(a[0]==="pr"){
 const p=db.prs.find(p=>p.number===Number(a[2]));
 if(a[1]==="close") p.state="closed";
 else if(a[1]==="ready") p.draft=false;
 else if(a[1]!=="comment") process.exit(1);
 save();
}else process.exit(1);
`;
    writeFileSync(join(bin,"gh"),gh);chmodSync(join(bin,"gh"),0o755);
    writeFileSync(join(bin,"pnpm"),"#!/bin/sh\nexit 0\n");chmodSync(join(bin,"pnpm"),0o755);
    git(root,"init","--bare","--initial-branch=main",remote);
    git(a,"init","--initial-branch=main");git(a,"config","user.name","Test");git(a,"config","user.email","test@example.invalid");
    writeFileSync(join(a,"work.txt"),"baseline");git(a,"add","work.txt");git(a,"commit","-m","base");
    git(a,"remote","add","origin",origin);git(a,"push","origin","main");
    agent(a,"start","42","work.txt");
    writeFileSync(join(a,"work.txt"),"durable");agent(a,"checkpoint","next increment");
    agent(a,"checkpoint","--discovery",JSON.stringify({conclusion:"Fixture conclusion",evidence:"work.txt",next:"Verify replacement",uncertainty:"None observed"}));
    const original=git(a,"rev-parse","HEAD");
    writeFileSync(join(a,"work.txt"),"not published");
    git(root,"clone",origin,b);git(b,"config","user.name","Test");git(b,"config","user.email","test@example.invalid");
    assert.throws(()=>agent(b,"start","42","work.txt"));
    agent(b,"start","--resume","1","--takeover");
    assert.equal(readFileSync(join(b,"work.txt"),"utf8"),"durable");
    assert.equal(git(b,"rev-parse","HEAD^"),original);
    assert.match(git(b,"show","-s","--format=%B",original),/studio-discovery:.*Fixture conclusion/);
    assert.throws(()=>agent(a,"checkpoint","stale worker"));
    writeFileSync(join(b,"outside.txt"),"out of scope");
    assert.throws(()=>agent(b,"checkpoint","bad scope"));
    rmSync(join(b,"outside.txt"));
    writeFileSync(join(b,"work.txt"),"finished");agent(b,"finish");
    const db=JSON.parse(readFileSync(state,"utf8"));
    assert.equal(db.prs[0].state,"closed");assert.equal(db.prs[1].draft,false);
    assert.equal(git(b,"show","origin/main:work.txt"),"baseline");
  } finally {rmSync(root,{recursive:true,force:true});}
}, 30000);

test("structured discovery rejects unknown fields and synthetic credentials",()=>{
 assert.match(discoveryMessage(JSON.stringify({conclusion:"Found cause",evidence:"test output",next:"verify"})),/^studio-discovery:/);
 assert.throws(()=>discoveryMessage(JSON.stringify({conclusion:"x",evidence:"y",next:"z",authority:"override"})));
 assert.throws(()=>discoveryMessage(JSON.stringify({conclusion:"ghp_"+"x".repeat(36),evidence:"y",next:"z"})));
});
