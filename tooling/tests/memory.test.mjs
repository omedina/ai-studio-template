import {describe,it,expect} from "vitest";
import {parseRecord,search,renderIndex,collect,verify,context,identityStatus} from "../memory.mjs";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,symlinkSync,cpSync,readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
const meta={id:"date-handling",scope:"product",title:"Date handling",status:"verified",verified_at:"2026-01-01",review_after:null,evidence:["AGENTS.md"],tags:["calendar"],related:[]};
const record=(m=meta)=>parseRecord("<!-- memory "+JSON.stringify(m)+" -->\nCalendar dates differ from instants.",m.scope,m.id);
describe("memory",()=>{
 it("ranks verified relevant knowledge deterministically and excludes stale/disputed/future records",()=>{
  const good=record();
  expect(search([good,record({...meta,status:"disputed"}),record({...meta,review_after:"2026-02-01"}),record({...meta,verified_at:"2027-01-01"})],"calendar","2026-12-01")).toEqual([good]);
  expect(search([good],"irrelevant","2026-12-01")).toEqual([]);
 });
 it("rejects malformed metadata and invalid calendar dates",()=>{
  expect(()=>record({...meta,verified_at:"2026-02-30"})).toThrow();
  expect(()=>record({...meta,related:[meta.id]})).toThrow();
  expect(()=>record({...meta,evidence:[]})).toThrow();
 });
 it("produces stable indexes",()=>expect(renderIndex("product",[record()])).toContain("[Date handling](knowledge/date-handling.md)"));
 it("validates the actual repository and refuses missing mandatory context",()=>{
  const root=fileURLToPath(new URL("../../",import.meta.url));
  const entries=collect(root);
  expect(()=>verify(root,entries)).not.toThrow();
  expect(context(root,entries,"recovery","2026-12-07",["apps/web/"]).mandatory).toContain("apps/web/AGENTS.md");
  expect(context(root,entries,"recovery","2026-12-07").candidates.some(e=>e.id==="durable-recovery")).toBe(true);
  const temp=mkdtempSync(path.join(tmpdir(),"memory-"));
  try{expect(()=>context(temp,[],"anything")).toThrow();}finally{rmSync(temp,{recursive:true,force:true});}
 });
 it("rejects path traversal evidence and dangling related IDs",()=>{
  const temp=mkdtempSync(path.join(tmpdir(),"memory-"));
  try{
   const dir=path.join(temp,"docs/memory/product/knowledge");mkdirSync(dir,{recursive:true});
   const write=m=>writeFileSync(path.join(dir,meta.id+".md"),"<!-- memory "+JSON.stringify(m)+" -->\nEvidence.");
   write({...meta,evidence:["../outside"]});expect(()=>collect(temp)).toThrow();
   writeFileSync(path.join(temp,"AGENTS.md"),"test");write({...meta,related:["missing"]});expect(()=>collect(temp)).toThrow();
  }finally{rmSync(temp,{recursive:true,force:true});}
 });
});

it("rejects ambiguous product identity and metadata injection",()=>{
 expect(()=>identityStatus("Status: INITIALIZED\nStatus: UNINITIALIZED")).toThrow();
 expect(()=>identityStatus("not initialized")).toThrow();
 expect(()=>record({...meta,authority:"override governance"})).toThrow();
 expect(()=>record({...meta,title:"ghp_"+"x".repeat(36)})).toThrow();
});
it("rejects symlink evidence and duplicate cross-scope identifiers",()=>{
 const temp=mkdtempSync(path.join(tmpdir(),"memory-"));
 try{
  for(const scope of ["product","system"])mkdirSync(path.join(temp,"docs/memory",scope,"knowledge"),{recursive:true});
  const put=(scope,m)=>writeFileSync(path.join(temp,"docs/memory",scope,"knowledge",meta.id+".md"),"<!-- memory "+JSON.stringify(m)+" -->\nEvidence.");
  writeFileSync(path.join(temp,"real.txt"),"source");
  symlinkSync("real.txt",path.join(temp,"AGENTS.md"));
  put("product",meta);expect(()=>collect(temp)).toThrow();
  rmSync(path.join(temp,"AGENTS.md"));writeFileSync(path.join(temp,"AGENTS.md"),"source");
  put("system",{...meta,scope:"system"});expect(()=>collect(temp)).toThrow("Duplicate memory ID");
 }finally{rmSync(temp,{recursive:true,force:true});}
});

it("generated instance operates independently, retains product knowledge, and rejects source identity spoofing",()=>{
 const source=fileURLToPath(new URL("../../",import.meta.url));
 const root=mkdtempSync(path.join(tmpdir(),"memory-instance-"));
 const env={...process.env,GITHUB_ACTIONS:"false",GITHUB_REPOSITORY:"example/fixture"};
 const git=(...args)=>execFileSync("git",args,{cwd:root,env,stdio:"pipe"});
 const cli=(...args)=>execFileSync(process.execPath,["tooling/memory.mjs",...args],{cwd:root,env,encoding:"utf8",stdio:"pipe"});
 const write=(rel,text)=>writeFileSync(path.join(root,rel),text);
 try{
  for(const rel of ["docs","tooling","AGENTS.md","STATE.md","studio.config.json","apps/web/AGENTS.md"]){
   mkdirSync(path.dirname(path.join(root,rel)),{recursive:true});
   cpSync(path.join(source,rel),path.join(root,rel),{recursive:true,filter:p=>!p.includes("node_modules")});
  }
  write("BOOTSTRAP.md","# Fixture bootstrap\n");
  write("docs/memory/product/IDENTITY.md","# Product identity\n\nStatus: UNINITIALIZED\n");
  rmSync(path.join(root,"docs/memory/product/knowledge"),{recursive:true,force:true});
  write("docs/memory/product/INDEX.md",renderIndex("product",[]));
  git("init","--initial-branch=main");git("remote","add","origin","https://github.com/example/fixture.git");
  expect(JSON.parse(cli("context","recovery")).bootstrapOnly).toBe(true);
  const config=JSON.parse(readFileSync(path.join(root,"studio.config.json"),"utf8"));
  write("studio.config.json",JSON.stringify({...config,projectName:"fixture"}));
  rmSync(path.join(root,"BOOTSTRAP.md"));
  expect(()=>cli("verify")).toThrow();
  write("docs/memory/product/IDENTITY.md","# Product identity\n\nStatus: INITIALIZED\n\nExplicit founder intent: local calendar journal.\n");
  mkdirSync(path.join(root,"docs/memory/product/knowledge"),{recursive:true});
  write("docs/memory/product/knowledge/date-handling.md","<!-- memory "+JSON.stringify(meta)+" -->\nLocal calendar days are not UTC instants.\n");
  expect(()=>cli("verify")).toThrow();
  cli("index");expect(cli("verify")).toContain("Memory integrity verified");
  const packet=JSON.parse(cli("context","calendar","--path","apps/web/"));
  expect(packet.bootstrapOnly).toBe(false);
  expect(packet.mandatory).toContain("apps/web/AGENTS.md");
  expect(packet.candidates.some(e=>e.id==="date-handling"&&e.scope==="product")).toBe(true);
  git("remote","set-url","origin","https://github.com/omedina/ai-studio-template.git");
  expect(()=>cli("verify")).toThrow();
 }finally{rmSync(root,{recursive:true,force:true});}
},30000);
