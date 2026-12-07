import { test } from "vitest";
import assert from "node:assert/strict";
import { inScope, safePath, secretLike, validateBlob } from "../agent-execution.mjs";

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
