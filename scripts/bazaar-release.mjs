import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export async function submit({ token, version, code, apk, autoPublish = false, fa, en }, request = fetch) {
  if (!token?.trim() || !version || !Number.isSafeInteger(code) || code <= 0 || !apk?.length) {
    throw new Error("Missing Bazaar token, version or APK");
  }
  async function api(endpoint, body) {
    const json = body && !(body instanceof FormData);
    const response = await request("https://api.pishkhan.cafebazaar.ir/v1/apps/releases/" + endpoint, {
      method: body === undefined ? "GET" : "POST", redirect: "error",
      headers: { "CAFEBAZAAR-PISHKHAN-API-SECRET": token.trim(),
        ...(json ? { "Content-Type": "application/json" } : {}) },
      body: json ? JSON.stringify(body) : body, signal: AbortSignal.timeout(180000),
    });
    const data = await response.json();
    if (response.ok && !body && data.type === "not-exists") return null;
    if (!response.ok || data.type !== "success") {
      throw new Error("Bazaar rejected " + (endpoint || "create") + " (HTTP " + response.status + "). Check Pishkhan.");
    }
    return data;
  }

  const digest = createHash("sha1").update(apk).digest("hex");
  const matches = pkg => pkg?.version_code === code && pkg.version_name === version &&
    pkg.sha1_hash?.toLowerCase() === digest;
  for (const stage of ["last-committed/", "last-published/"]) {
    const result = await api(stage);
    if (!result) continue;
    const packages = result.release.packages;
    if (packages.some(matches)) return "Already submitted";
    if (packages.some(pkg => pkg.version_code >= code)) throw new Error("Bazaar has an equal or newer version code");
  }
  const draft = await api("last-uncommitted/");
  const exact = release => release?.packages?.length === 1 && matches(release.packages[0]);
  if (draft && !exact(draft.release)) throw new Error("Existing Bazaar draft left untouched. Resolve it in Pishkhan.");
  if (!draft) {
    const created = await api("", {});
    if (created.release?.packages?.length !== 0) throw new Error("Unexpected nonempty release");
    const form = new FormData();
    form.set("architecture", "all");
    form.set("apk", new Blob([apk], { type: "application/vnd.android.package-archive" }), "cafe-fa.apk");
    const uploaded = await api("upload/", form);
    if (!matches(uploaded.package)) throw new Error("Bazaar upload verification failed");
  }
  const check = await api("last-uncommitted/");
  if (!exact(check?.release)) throw new Error("Draft changed before review. No submission made.");
  await api("commit/", {
    changelog_fa: fa || ("به‌روزرسانی کافه‌گردی به نسخه " + version),
    changelog_en: en || ("Café Hopping version " + version),
    developer_note: "Android Persian edition " + version,
    auto_publish: autoPublish, staged_rollout_percentage: 100,
  });
  return "Submitted for review. Automatic publication: " + autoPublish;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  const apk = await readFile("out/CafeHopping-" + env.VERSION + "-Android-fa.apk");
  console.log(await submit({ token: env.BAZAAR_PISHKHAN_TOKEN, version: env.VERSION,
    code: Number(env.VERSION_CODE), apk, autoPublish: env.AUTO_PUBLISH === "true",
    fa: env.CHANGELOG_FA, en: env.CHANGELOG_EN }));
}
