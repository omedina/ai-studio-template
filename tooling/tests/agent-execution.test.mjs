import { test } from "vitest";
import assert from "node:assert/strict";
import { inScope, safePath, secretLike, validateBlob, registrationLeaseArgs } from "../agent-execution.mjs";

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
