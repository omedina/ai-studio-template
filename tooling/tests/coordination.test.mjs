import {test,expect} from "vitest";
import {collectCoordination,createRestReader} from "../coordination.mjs";
const pr={number:4,title:"work",head:{ref:"agent/task/4-x",sha:"abc"},draft:true,body:'<!-- studio-task {"issue":4,"branch":"agent/task/4-x","scope":["docs/"]} -->'};
const read=(path)=>path.startsWith("pulls?")?[pr]:path.startsWith("pulls/")?[{filename:"docs/new.md",previous_filename:"docs/old.md"}]:path.startsWith("commits/")?{commit:{committer:{date:"2026-12-07T00:00:00Z"}}}:path.startsWith("issues?")?[{number:4,title:"task"},{number:5,title:"PR",pull_request:{}}]:[];
test("collects complete scope, renamed paths, head age and excludes PRs from issue lists",()=>{
 const s=collectCoordination(read);expect(s.coordinationUnknown).toBe(false);expect(s.openPrs[0].files).toEqual(["docs/new.md","docs/old.md","docs/"]);expect(s.claimedIssues).toEqual([{number:4,title:"task",lease:""}]);
});
test("failed reads and malformed task claims fail closed",()=>{
 for(const path of ["pulls?","pulls/","commits/","issues?"]){
  const s=collectCoordination(p=>{if(p.startsWith(path))throw Error("unavailable");return read(p)});expect(s.coordinationUnknown).toBe(true);expect(s.errors.length).toBeGreaterThan(0);
 }
 expect(collectCoordination(p=>p.startsWith("pulls?")?[{...pr,body:""}]:read(p)).coordinationUnknown).toBe(true);
});
test("REST pagination, response shape and sanitized HTTP errors",()=>{
 const fake=(cmd,args)=>args.includes("repo")?"owner/repo":JSON.stringify([[1],[2]]);
 expect(createRestReader(".",fake)("pulls?state=open")).toEqual([1,2]);
 const broken=(cmd,args)=>{if(args.includes("repo"))return "owner/repo";const e=Error("private");e.stderr="gh: forbidden secret (HTTP 403)";throw e;};
 expect(()=>createRestReader(".",broken)("pulls?state=open")).toThrow("REST pulls failed (HTTP 403)");
});
