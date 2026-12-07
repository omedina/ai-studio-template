import {execFileSync} from "node:child_process";

// Use REST with explicit pagination, not GraphQL fields that may require unrelated permissions.
// Never print raw response bodies, CLI stderr, credentials, or issue content in diagnostics.
export function createRestReader(cwd, run=execFileSync){
 const repo=process.env.GITHUB_REPOSITORY||run("gh",["repo","view","--json","nameWithOwner","--jq",".nameWithOwner"],{cwd,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
 if(!/^[\w.-]+\/[\w.-]+$/.test(repo))throw Error("Invalid repository identity");
 return (endpoint, paginated=true)=>{
  try{
   const raw=run("gh",["api",...(paginated?["--paginate","--slurp"]:[]),"repos/"+repo+"/"+endpoint],{cwd,encoding:"utf8",maxBuffer:32*1024*1024,stdio:["ignore","pipe","pipe"]});
   const data=JSON.parse(raw);
   if(!paginated)return data;
   if(!Array.isArray(data)||!data.every(Array.isArray))throw Error("Invalid page shape");
   return data.flat();
  }catch(e){
   const status=String(e.stderr||"").match(/\bHTTP (\d{3})\b/)?.[1];
   throw Error("REST "+endpoint.split("?")[0]+" failed"+(status?" (HTTP "+status+")":""), {cause: e});
  }
 };
}
export function collectCoordination(read){
 const errors=[];
 const safe=(name,fn)=>{try{return fn();}catch(e){errors.push(name+": "+e.message);return [];}};
 const openPrs=safe("open PRs",()=>read("pulls?state=open&per_page=100").map(pr=>{
  if(!Number.isInteger(pr.number)||!pr.head?.sha||!pr.head?.ref||typeof pr.changed_files!=="undefined"&&!Number.isInteger(pr.changed_files))throw Error("Invalid PR shape");
  const marker=pr.body?.match(/<!-- studio-task (\{[^\n]*\}) -->/);
  const meta=marker?JSON.parse(marker[1]):null;
  if((pr.head.ref.startsWith("agent/task/")||marker)&&(!meta||!Number.isInteger(meta.issue)||meta.branch!==pr.head.ref||!Array.isArray(meta.scope)||!meta.scope.length||!meta.scope.every(s=>typeof s==="string"&&s.length>0)))throw Error("Invalid task registration for PR "+pr.number);
  const files=read("pulls/"+pr.number+"/files?per_page=100");
  // REST has a documented 3000-file ceiling. Refuse potentially incomplete locks.
  if(files.length>=3000||files.some(f=>typeof f.filename!=="string"||!f.filename))throw Error("Incomplete changed-file list for PR "+pr.number);
  const commit=read("commits/"+pr.head.sha,false);
  if(!commit?.commit?.committer?.date)throw Error("Missing checkpoint timestamp for PR "+pr.number);
  return {number:pr.number,title:pr.title,branch:pr.head.ref+" @ "+pr.head.sha+(pr.draft?" (draft)":""),draft:pr.draft,task:meta?.issue,checkpointAt:commit.commit.committer.date,files:[...new Set([...files.flatMap(f=>[f.filename,f.previous_filename].filter(Boolean)),...(meta?.scope||[])])]};
 }));
 const issues=(label)=>read("issues?state=open&labels="+encodeURIComponent(label)+"&per_page=100").filter(i=>!i.pull_request).map(i=>{
  if(!Number.isInteger(i.number)||typeof i.title!=="string")throw Error("Invalid issue shape");
  return {number:i.number,title:i.title,lease:""};
 });
 const claimedIssues=safe("claimed issues",()=>issues("agent:claimed"));
 const readyIssues=safe("ready issues",()=>issues("agent:ready"));
 return {openPrs,claimedIssues,readyIssues,coordinationUnknown:errors.length>0,errors};
}
