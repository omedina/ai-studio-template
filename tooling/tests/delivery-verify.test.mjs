import {test,expect} from "vitest";
import {assessDelivery} from "../delivery-verify.mjs";
const pr={merged:true,merge_commit_sha:"merged",base:{ref:"main"}};
const runs=["CI","Sync Live Studio Whiteboard (STATE.md)"].map((name,id)=>({name,id,head_sha:"merged",head_branch:"main",event:"push",status:"completed",conclusion:"success"}));
test("requires exact merged push evidence rather than PR, unrelated or issue runs",()=>{
 expect(assessDelivery(pr,runs)).toEqual([]);
 for(const patch of [{head_sha:"candidate"},{event:"pull_request"},{event:"issues"},{status:"in_progress"},{conclusion:"failure"},{conclusion:"cancelled"}]){
  expect(assessDelivery(pr,runs.map(r=>({...r,...patch})))).not.toEqual([]);
 }
 expect(assessDelivery({...pr,merged:false},runs)).not.toEqual([]);
 expect(assessDelivery(pr,[...runs,{...runs[1],id:99,conclusion:"failure"}])).not.toEqual([]);
});
