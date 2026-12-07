import {test,expect} from "vitest";
import {assessReadiness} from "../merge-readiness.mjs";
const sha="a".repeat(40),at="2026-12-07T09:30:47Z";
const pr={number:11,state:"open",draft:false,merged:false,mergeable:true,head:{sha}};
const transition={sha,at,event:"ready_for_review"};
const runs=["CI","Durable agent policy","Adversarial PR Review","Sync Live Studio Whiteboard (STATE.md)"].map((name,i)=>({name,id:i+1,event:"pull_request",head_sha:sha,pull_requests:[{number:11}],status:"completed",conclusion:"success",created_at:at}));
test("blocks merge when fresh ownership check is pending despite prior success",()=>{
 expect(assessReadiness(pr,[...runs,{...runs[1],id:10,status:"in_progress",conclusion:null}],transition)).toContain("Durable agent policy: latest run must succeed");
});
test("blocks old ownership success, wrong PR, changed head, draft and closed PR",()=>{
 expect(assessReadiness(pr,runs.map(r=>({...r,created_at:"2026-12-07T09:20:00Z"})),transition)).toContain("Durable agent policy: run predates latest transition");
 expect(assessReadiness(pr,runs.map(r=>({...r,pull_requests:[{number:99}]})),transition)).not.toEqual([]);
 expect(assessReadiness({...pr,head:{sha:"b".repeat(40)}},runs,transition)).not.toEqual([]);
 expect(assessReadiness({...pr,draft:true},runs,transition)).not.toEqual([]);
 expect(assessReadiness({...pr,state:"closed"},runs,transition)).not.toEqual([]);
});
test("allows verified ready head and refuses unknown transition",()=>{
 expect(assessReadiness(pr,runs,transition)).toEqual([]);
 expect(assessReadiness(pr,runs,null)).not.toEqual([]);
});
