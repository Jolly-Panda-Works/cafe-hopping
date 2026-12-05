import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const releases = git("tag", "--list", "v*", "--sort=-version:refname").split(/\r?\n/)
  .filter(tag => /^v\d+\.\d+\.\d+$/.test(tag));
const current = git("rev-parse", "HEAD");
const run = process.env.GITHUB_RUN_ID;
const tagForRun = run && releases.find(tag =>
  git("for-each-ref", "--format=%(contents:subject)", `refs/tags/${tag}`) === `android-build-run:${run}`,
);
if (tagForRun && git("rev-list", "-n", "1", tagForRun) !== current) { throw new Error("Tag points to a different commit"); }
const version = tagForRun ? tagForRun.slice(1) : chooseVersion();

const [major, minor, patch] = version.split(".").map(Number);
const versionCode = major * 1_000_000 + minor * 1_000 + patch;
if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2_100_000_000 || minor > 999 || patch > 999) {
  throw new Error(`Invalid Android release version: ${version}`);
}
console.log(`version=${version}\nversion_code=${versionCode}`);

function chooseVersion() {
  const latest = releases[0];
  if (!latest) return JSON.parse(readFileSync(new URL("../package.json", import.meta.url))).version;

  const mergedTags = new Set(git("tag", "--merged", current).split(/\r?\n/));
  const ancestor = releases.find(tag => mergedTags.has(tag));
  const range = ancestor ? `${ancestor}..${current}` : current;
  const messages = git("log", "--format=%B%x00", range).split("\0");
  const breaking = messages.some(message =>
    /^\w+(?:\([^\n)]*\))?!:/.test(message.trimStart()) || /^BREAKING[ -]CHANGE:/m.test(message),
  );
  const feature = messages.some(message => /^feat(?:\([^\n)]*\))?:/.test(message.trimStart()));
  let [major, minor, patch] = latest.slice(1).split(".").map(Number);
  if (breaking) return `${major + 1}.0.0`;
  if (feature || patch === 999) {
    return minor === 999 ? `${major + 1}.0.0` : `${major}.${minor + 1}.0`;
  }
  return `${major}.${minor}.${patch + 1}`;
}
