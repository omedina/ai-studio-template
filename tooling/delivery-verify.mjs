import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
export function assessDelivery(pr,runs){
 if(!pr.merged||!pr.merge_commit_sha||pr.base?.ref!=="main")return ["No confirmed integration merge"];
 const errors=[];
 for(const name of ["CI","Sync Live Studio Whiteboard (STATE.md)"]){
  const matching=runs.filter(r=>r.name===name&&r.head_sha===pr.merge_commit_sha&&r.head_branch==="main"&&r.event==="push").sort((a,b)=>b.id-a.id);
  const latest=matching[0];
  if(!latest||latest.status!=="completed"||latest.conclusion!=="success")errors.push(name+": exact merged push must succeed");
 }
 return errors;
}
function api(endpoint){return JSON.parse(execFileSync("gh",["api","--paginate","--slurp",endpoint],{encoding:"utf8",maxBuffer:32*1024*1024}));}
function main(){
 const [repo,number]=process.argv.slice(2);
 if(!/^[\w.-]+\/[\w.-]+$/.test(repo||"")||!/^[1-9]\d*$/.test(number||""))throw Error("Usage: delivery:verify OWNER/REPO PR");
 const [pr]=api("repos/"+repo+"/pulls/"+number);
 if(!pr.merged||!pr.merge_commit_sha)throw Error("PR not merged");
 const runs=api("repos/"+repo+"/actions/runs?branch=main&head_sha="+pr.merge_commit_sha+"&per_page=100").flatMap(p=>p.workflow_runs);
 const errors=assessDelivery(pr,runs);
 if(errors.length)throw Error(errors.join("; "));
 console.log("Exact merged push passed: "+pr.merge_commit_sha+". Confirm task-specific operational acceptance before closing issue.");
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{main();}catch(e){console.error("Delivery not verified: "+e.message);process.exitCode=1;}
}
