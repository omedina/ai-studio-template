#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync, lstatSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function inScope(file, scope) {
  return scope.some(p => p.endsWith("/") ? file.startsWith(p) : file === p);
}
export function safePath(file) {
  return !/(^|\/)(\.env($|\.)|\.git($|\/)|id_rsa|id_ed25519|credentials\.json|.*\.(pem|key|p12|pfx)$)/i.test(file)
    && typeof file === "string" && file.length > 0 && !file.startsWith("/") && !file.startsWith("-") && !file.includes("\\") && !file.includes(":") && !Array.from(file).some(c=>c.charCodeAt(0)<32) && !file.split("/").some(p=>p===".."||p===".");
}
export function secretLike(text) {
  return /-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|sk-(?:proj-)?|xox[baprs]-)[A-Za-z0-9_-]{20,}|AKIA[A-Z0-9]{16}|(?:api[_-]?key|password|secret|token)\s*[:=]\s*["'][A-Za-z0-9_+/=-]{24,}["']/i.test(text);
}
function run(cmd,args) {
  return execFileSync(cmd,args,{encoding:"utf8",stdio:["ignore","pipe","pipe"],maxBuffer:32*1024*1024}).trimEnd();
}
const git=(...args)=>run("git",["--literal-pathspecs",...args]);
const gh=(...args)=>run("gh",args);
const json=(...args)=>JSON.parse(gh(...args));
const split=s=>s.split("\0").filter(Boolean);
const fail=message=>{throw new Error(message);};
function repo() {
  const remote=git("config","--get","remote.origin.url");
  const match=remote.match(/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w.-]+\/[\w.-]+?)(?:\.git)?$/);
  if(!match) fail("Expected a GitHub origin.");
  return match[1];
}
function prs(r) {
  const pages=json("api","--paginate","--slurp","repos/"+r+"/pulls?state=open&per_page=100");
  return pages.flat();
}
function issue(r,n) {return json("api","repos/"+r+"/issues/"+n);}
function metadata(body) {
  const match=(body||"").match(/<!-- studio-task (\{[^\n]*\}) -->/);
  if(!match) return null;
  const m=JSON.parse(match[1]);
  if(!Number.isSafeInteger(m.issue)||!Array.isArray(m.scope)||!m.scope.length||m.scope.some(p=>typeof p!=="string"||!safePath(p))||typeof m.branch!=="string") fail("Invalid task metadata");
  return m;
}
function overlap(a,b) {return a.some(x=>b.some(y=>inScope(x,[y])||inScope(y,[x])));}
function listFiles(r,n) {
  return json("api","--paginate","--slurp","repos/"+r+"/pulls/"+n+"/files?per_page=100").flat().flatMap(f=>[f.filename,...(f.previous_filename?[f.previous_filename]:[])]);
}
function live(r,branch) {
  const all=prs(r);
  const p=all.find(x=>x.head.ref===branch&&x.head.repo?.full_name===r);
  if(!p) fail("No active PR for this branch.");
  const m=metadata(p.body);
  if(!m||m.branch!==branch||issue(r,m.issue).state!=="open") fail("Task ownership is not active.");
  for(const other of all.filter(x=>x.number!==p.number)) {
    const om=metadata(other.body);
    if(om?.issue===m.issue) fail("Duplicate active task ownership.");
    if(overlap(m.scope,[...(om?.scope||[]),...listFiles(r,other.number)])) fail("Scope overlaps PR #"+other.number);
  }
  return {p,m};
}
function publish(branch) {
  if(git("branch","--show-current")!==branch) fail("Checkout changed during execution.");
  git("push","origin","HEAD:refs/heads/"+branch);
  const sha=git("rev-parse","HEAD");
  if(git("ls-remote","origin","refs/heads/"+branch).split(/\s/)[0]!==sha) fail("Remote checkpoint not verified.");
  console.log("Durable checkpoint "+sha);
}
export function validateBlob(mode, bytes, file) {
  if(!["100644","100755"].includes(mode)||bytes.length>1024*1024||bytes.includes(0)||secretLike(bytes.toString("utf8"))) fail("Unsafe blob: "+file);
}
function scanTreeEntry(sha,file) {
  const entry=git("ls-tree","-z",sha,"--",file);
  if(!entry) return;
  const match=entry.match(/^(\d+) (\w+) ([a-f0-9]+)\t/);
  if(!match||match[2]!=="blob") fail("Non-regular tree entry: "+file);
  const size=Number(git("cat-file","-s",match[3]));
  if(size>1024*1024) fail("Oversize blob: "+file);
  validateBlob(match[1],execFileSync("git",["cat-file","blob",match[3]],{maxBuffer:2*1024*1024}),file);
}
export function discoveryMessage(raw){
  const d=JSON.parse(raw);
  const required=["conclusion","evidence","next"];
  const optional=["failedApproach","uncertainty"];
  if(!d||typeof d!=="object"||Array.isArray(d)||Object.keys(d).some(k=>![...required,...optional].includes(k))||required.some(k=>typeof d[k]!=="string"||!d[k].trim())||optional.some(k=>d[k]!==undefined&&typeof d[k]!=="string"))fail("Invalid discovery: conclusion, evidence and next are required strings");
  const normalized=JSON.stringify(d);
  if(Buffer.byteLength(normalized)>4000||secretLike(normalized))fail("Unsafe discovery note");
  return "studio-discovery: "+normalized;
}
function checkpoint(r,branch,note,discovery=false) {
  if(secretLike(note)) fail("Potential secret in checkpoint note.");
  const {p,m}=live(r,branch);
  if(!p.draft) fail("Return PR to draft before modifying work.");
  if(git("branch","--show-current")!==branch) fail("Checkout changed during execution.");
  if(git("ls-files","-u")) fail("Unmerged paths.");
  const files=[...new Set([...split(git("diff","--no-renames","--name-only","-z","HEAD")), ...split(git("diff","--cached","--no-renames","--name-only","-z")), ...split(git("ls-files","--others","--exclude-standard","-z"))])];
  for(const file of files) {
    if(!inScope(file,m.scope)||!safePath(file)) fail("Out-of-scope or restricted file: "+file);
    let bytes;
    try {if(!lstatSync(file).isFile()) fail("Not a regular file: "+file);bytes=readFileSync(file);} catch(e) {if(e.code==="ENOENT") continue;throw e;}
    if(bytes.length>1024*1024||bytes.includes(0)||secretLike(bytes.toString("utf8"))) fail("Unsafe checkpoint content: "+file);
  }
  if(files.length) {
    git("add","-A","--",...files);
    // Scan staged bytes, including edits made between read and staging.
    for(const file of split(git("diff","--cached","--no-renames","--name-only","--diff-filter=ACMT","-z"))) {
      const bytes=execFileSync("git",["show",":"+file],{maxBuffer:2*1024*1024});
      if(!inScope(file,m.scope)||!safePath(file)) fail("Unsafe staged path: "+file);
      validateBlob(git("ls-files","--stage","--",file).split(" ")[0],bytes,file);
    }
    if(git("diff","--cached","--name-only")) git("commit","-m","checkpoint: "+note);
  }
  if(discovery)git("commit","--allow-empty","-m",note);
  // Inspect unpublished commits as well; do not assume all commits came from this command.
  const remote=git("ls-remote","origin","refs/heads/"+branch).split(/\s/)[0];
  if(!remote) fail("Remote branch missing.");
  git("fetch","origin",branch);
  git("merge-base","--is-ancestor",remote,"HEAD");
  for(const sha of git("rev-list",remote+"..HEAD").split("\n").filter(Boolean)) {
    if(git("rev-list","--parents","-n","1",sha).split(" ").length>2) fail("Merge commits require manual review before publication.");
    if(secretLike(git("show","-s","--format=%B",sha))) fail("Potential secret in commit message.");
    for(const file of split(git("diff-tree","--root","--no-renames","--no-commit-id","--name-only","-r","-z",sha))) {
      if(!inScope(file,m.scope)||!safePath(file)) fail("Unpublished commit outside scope: "+file);
      scanTreeEntry(sha,file);
    }
    
  }
  live(r,branch);
  publish(branch);
  gh("pr","comment",String(p.number),"--repo",r,"--body","Checkpoint "+git("rev-parse","HEAD")+"; next: "+note);
}
export function registrationLeaseArgs(sha) {
  return ["push","--force-with-lease=refs/heads/studio/registration-lock:","origin",sha+":refs/heads/studio/registration-lock"];
}
function recoverRegistrationLock(args) {
  const [sha,confirmation]=args;
  if(!/^[a-f0-9]{40}$/.test(sha||"")||confirmation!=="--owner-stopped") fail("Usage: agent:start --unlock SHA --owner-stopped");
  const ref="refs/heads/studio/registration-lock";
  if(git("ls-remote","origin",ref).split(/\s/)[0]!==sha) fail("Lock changed; inspect again.");
  git("push","--force-with-lease="+ref+":"+sha,"origin",":"+ref);
  console.log("Registration lock released; inspect orphan task branches before restarting.");
}
function withRegistrationLock(fn) {
  const ref="refs/heads/studio/registration-lock";
  const existing=git("ls-remote","origin",ref);
  if(existing) fail("Registration locked at "+existing.split(/\s/)[0]+"; inspect owner before recovery.");
  git("fetch","origin","main");
  const tree=git("rev-parse","origin/main^{tree}");
  const token=git("commit-tree",tree,"-p","origin/main","-m","studio registration "+randomUUID());
  git(...registrationLeaseArgs(token));
  if(git("ls-remote","origin",ref).split(/\s/)[0]!==token) fail("Registration ownership unverified.");
  try {return fn();}
  finally {
    git("push","--force-with-lease="+ref+":"+token,"origin",":"+ref);
  }
}
function start(r,args) {
  const [number,...scope]=args;
  const n=Number(number);
  if(!Number.isSafeInteger(n)||n<=0||!scope.length||scope.some(p=>!safePath(p)||p==="."||p==="")) fail("Usage: agent:start ISSUE path [directory/ ...]");
  if(git("status","--porcelain")) fail("Start requires a clean dedicated checkout.");
  const task=issue(r,n);
  if(task.state!=="open"||task.pull_request) fail("An open issue is required.");
  for(const p of prs(r)) {
    const m=metadata(p.body);
    if(m?.issue===n) fail("Task already active; recover explicitly.");
    if(overlap(scope,[...(m?.scope||[]),...listFiles(r,p.number)])) fail("Scope overlaps PR #"+p.number);
  }
  // Legacy claimed issues may lack machine-readable scope: refuse until reconciled.
  const claimed=json("api","--paginate","--slurp","repos/"+r+"/issues?state=open&labels=agent%3Aclaimed&per_page=100").flat().filter(x=>!x.pull_request);
  if(claimed.some(x=>x.number!==n)) fail("Reconcile legacy claimed issues before starting.");
  git("fetch","origin","main");
  const branch="agent/task/"+n+"-"+randomUUID();
  git("switch","-c",branch,"origin/main");
  git("commit","--allow-empty","-m","chore: register task #"+n);
  publish(branch);
  const body="Tracks #"+n+"\n\nScope: "+scope.join(", ")+"\n\nNext: implement acceptance criteria and checkpoint each increment.\n\n<!-- studio-task "+JSON.stringify({issue:n,branch,scope})+" -->";
  gh("pr","create","--repo",r,"--base","main","--head",branch,"--draft","--title","Task #"+n+": "+task.title,"--body",body);
  live(r,branch);
}
function recover(r,args) {
  const n=Number(args[0]);
  if(!Number.isSafeInteger(n)||args[1]!=="--takeover") fail("Usage: agent:start --resume PR --takeover (explicit ownership transfer)");
  if(git("status","--porcelain")) fail("Recovery requires clean dedicated checkout.");
  const old=json("api","repos/"+r+"/pulls/"+n);
  const m=metadata(old.body);
  if(!m||old.head.repo?.full_name!==r||m.branch!==old.head.ref||old.merged||issue(r,m.issue).state!=="open") fail("Invalid recovery source.");
  const all=prs(r);
  for(const other of all.filter(x=>x.number!==n)) {
    const om=metadata(other.body);
    if(om?.issue===m.issue||overlap(m.scope,[...(om?.scope||[]),...listFiles(r,other.number)])) fail("Another active owner or overlapping scope.");
  }
  git("fetch","origin",old.head.ref);
  const sha=git("rev-parse","FETCH_HEAD");
  const branch="agent/task/"+m.issue+"-"+randomUUID();
  git("switch","-c",branch,sha);
  git("commit","--allow-empty","-m","chore: recover task #"+m.issue+" from PR #"+n);
  publish(branch);
  if(old.state==="open") gh("pr","close",String(n),"--repo",r,"--comment","Ownership transferred to "+branch+". Retain branch for recovery.");
  const body="Tracks #"+m.issue+"\n\nRecovered from PR #"+n+" at "+sha+". Read prior PR and checkpoints.\n\n<!-- studio-task "+JSON.stringify({...m,branch})+" -->";
  gh("pr","create","--repo",r,"--base","main","--head",branch,"--draft","--title","Recover task #"+m.issue,"--body",body);
  live(r,branch);
}
function main() {
  const [action,...args]=process.argv.slice(2);
  const r=repo();
  if(action==="start") {
    if(args[0]==="--unlock") return recoverRegistrationLock(args.slice(1));
    return withRegistrationLock(()=>args[0]==="--resume"?recover(r,args.slice(1)):start(r,args));
  }
  const branch=git("branch","--show-current");
  if(!/^agent\/task\/\d+-[a-f0-9-]+$/.test(branch)) fail("Not a registered task branch.");
  if(action==="checkpoint") {
    if(args[0]==="--discovery")return checkpoint(r,branch,discoveryMessage(args.slice(1).join(" ")),true);
    if(args[0]!=="--watch") return checkpoint(r,branch,args.join(" ")||"continue task");
    // Foreground process in an independent terminal; never claim it survives host termination.
    const tick=()=>{try {checkpoint(r,branch,"periodic recovery checkpoint");} catch(e) {console.error("Checkpoint failed: "+e.message.split("\n")[0]);process.exitCode=1;}};
    tick();
    const timer=setInterval(tick,300000);
    process.on("SIGINT",()=>{clearInterval(timer);});
    return;
  }
  if(action==="finish") {
    checkpoint(r,branch,"verify acceptance criteria");
    const verified=git("rev-parse","HEAD");
    for(const command of ["lint","typecheck","verify:arch","memory:verify","test","build"]) {
      execFileSync("pnpm",[command],{stdio:"inherit"});
    }
    if(git("status","--porcelain")||git("rev-parse","HEAD")!==verified||git("ls-remote","origin","refs/heads/"+branch).split(/\s/)[0]!==verified) fail("Verified tree changed during testing.");
    const {p}=live(r,branch);
    gh("pr","ready",String(p.number),"--repo",r);
    console.log("Ready for independent review; not merged.");
    return;
  }
  fail("Expected start, checkpoint or finish.");
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try {main();} catch(e) {console.error("Agent operation stopped: "+e.message.split("\n")[0]);process.exitCode=1;}
}
