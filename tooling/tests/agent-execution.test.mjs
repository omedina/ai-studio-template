import { test } from "node:test";
import assert from "node:assert/strict";
import { inScope, safePath, secretLike } from "../agent-execution.mjs";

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
