import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";

const required=["CI","Durable agent policy","Adversarial PR Review","Sync Live Studio Whiteboard (STATE.md)"];
export function assessReadiness(pr,runs,transition){
 const errors=[];
 if(pr.state!=="open"||pr.draft!==false||pr.merged||pr.mergeable!==true)errors.push("PR must be open, ready and mergeable");
 if(!transition||!["ready_for_review","synchronize","reopened","opened","edited"].includes(transition.event)||transition.sha!==pr.head?.sha||!Number.isFinite(Date.parse(transition.at)))errors.push("Current head/ready transition evidence required");
 const relevant=runs.filter(r=>r.event==="pull_request"&&r.head_sha===pr.head?.sha&&r.pull_requests?.some(p=>p.number===pr.number));
 for(const name of required){
  const candidates=relevant.filter(r=>r.name===name).sort((a,b)=>b.id-a.id);
  const latest=candidates[0];
  if(!latest||latest.status!=="completed"||latest.conclusion!=="success")errors.push(name+": latest run must succeed");
  if(name==="Durable agent policy"&&latest&&Date.parse(latest.created_at)<Date.parse(transition?.at))errors.push(name+": run predates latest transition");
 }
 return errors;
}
function api(endpoint){return JSON.parse(execFileSync("gh",["api","--paginate","--slurp",endpoint],{encoding:"utf8",maxBuffer:32*1024*1024}));}
function main(){
 const [repo,number,sha,at,event]=process.argv.slice(2);
 if(!/^[\w.-]+\/[\w.-]+$/.test(repo||"")||!/^[1-9]\d*$/.test(number||"")||!/^[a-f0-9]{40}$/.test(sha||""))throw Error("Usage: merge:verify OWNER/REPO PR HEAD_SHA TRANSITION_ISO EVENT");
 const [pr]=api("repos/"+repo+"/pulls/"+number);
 const runs=api("repos/"+repo+"/actions/runs?event=pull_request&head_sha="+sha+"&per_page=100").flatMap(p=>p.workflow_runs);
 const errors=assessReadiness(pr,runs,{sha,at,event});
 if(pr.head?.sha!==sha)errors.push("Head changed");
 if(errors.length)throw Error(errors.join("; "));
 console.log("Preflight passed for "+sha+"; recheck current head and merge immediately using expected SHA. Server-side rulesets are still required.");
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{main();}catch(e){console.error("Merge blocked: "+e.message);process.exitCode=1;}
}
