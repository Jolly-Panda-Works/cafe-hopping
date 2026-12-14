import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { submit } from "./bazaar-release.mjs";

const apk = Buffer.from("signed-apk-fixture");
const config = { token: "test", version: "1.1", code: 23, apk };
const pkg = { version_code: 23, version_name: "1.1", sha1_hash: createHash("sha1").update(apk).digest("hex") };
function mock({ draft, committed, invalid, corrupt } = {}) {
  const posts = [];
  const request = async (url, opts) => {
    assert.equal(opts.headers["CAFEBAZAAR-PISHKHAN-API-SECRET"], config.token);
    const path = url.split("/apps/releases/")[1];
    if (invalid) return Response.json({type: "access_forbidden"});
    if (opts.method === "GET") {
      const current = path === "last-uncommitted/" ? draft : committed;
      return Response.json(current ? {type:"success", release:{packages:current}} : {type:"not-exists"});
    }
    posts.push(path);
    if (!path) return Response.json({type:"success",release:{packages:[]}},{status:201});
    if (path === "upload/") {
      assert.equal(opts.body.get("architecture"), "all");
      assert.equal(opts.body.get("apk").size, apk.length);
      draft = [pkg];
      return Response.json({type:"success", package:corrupt ? {} : pkg});
    }
    assert.equal(path, "commit/");
    assert.equal(JSON.parse(opts.body).auto_publish, false);
    return Response.json({type:"success"});
  };
  return { request, posts };
}
test("create, upload, verify and submit for manual publication", async () => {
  const m = mock();
  await submit(config, m.request);
  assert.deepEqual(m.posts, ["","upload/","commit/"]);
});
test("resume only an identical draft", async () => {
  const m = mock({draft:[pkg]});
  await submit(config,m.request);
  assert.deepEqual(m.posts,["commit/"]);
});
test("skip an identical submission", async () => {
  const m = mock({committed:[pkg]});
  await submit(config,m.request);
  assert.deepEqual(m.posts,[]);
});
for (const [label, opts] of Object.entries({
  invalidToken:{invalid:true}, unrelatedDraft:{draft:[{}]}, emptyDraft:{draft:[]},
  newerRelease:{committed:[{version_code:25}]}, mismatchedUpload:{corrupt:true}
})) test(label, async () => {
  const m = mock(opts);
  await assert.rejects(submit(config,m.request));
  assert.deepEqual(m.posts, opts.corrupt ? ["","upload/"] : []);
});
