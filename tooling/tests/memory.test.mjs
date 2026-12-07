import {describe,it,expect} from "vitest";
import {parseRecord,search,renderIndex,collect,verify,context} from "../memory.mjs";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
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
  expect(context(root,entries,"recovery").candidates.some(e=>e.id==="durable-recovery")).toBe(true);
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
