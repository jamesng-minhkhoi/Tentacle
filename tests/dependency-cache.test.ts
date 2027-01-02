import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eligibleDependencyCache, seedDependencyCache } from "../scripts/deploy/dependency-cache";
let root: string;
let prev: string;
let next: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "tentacle-cache-test-"));
  prev = join(root, "1234567-20270101000000");
  next = join(root, "7654321-20270102000000");
  mkdirSync(join(prev, "node_modules", "foo"), { recursive: true });
  mkdirSync(next);
  for (const path of [prev, next]) {
    writeFileSync(join(path, "package.json"), JSON.stringify({ dependencies: { foo: "1.0.0" } }));
    writeFileSync(join(path, "bun.lock"), JSON.stringify({ packages: { foo: ["foo@1.0.0"] } }));
  }
  writeFileSync(join(prev, "node_modules", "foo", "package.json"), '{"name":"foo","version":"1.0.0"}');
  writeFileSync(join(prev, "node_modules", "foo", "data"), "original");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));
test("same manifests and installed version permits cache; clone independent", async () => {
  expect(eligibleDependencyCache(root, prev, next)).not.toBeNull();
  expect(await seedDependencyCache(root, prev, next)).toBe(true);
  writeFileSync(join(next, "node_modules", "foo", "data"), "new");
  expect(readFileSync(join(prev, "node_modules", "foo", "data"), "utf8")).toBe("original");
});
test("changed lock refuses cache", () => {
  writeFileSync(join(next, "bun.lock"), "{}");
  expect(eligibleDependencyCache(root, prev, next)).toBeNull();
});
test("changed manifest refuses cache", () => {
  writeFileSync(join(next, "package.json"), "{}");
  expect(eligibleDependencyCache(root, prev, next)).toBeNull();
});
test("wrong direct installed version refuses cache", () => {
  writeFileSync(join(prev, "node_modules", "foo", "package.json"), '{"name":"foo","version":"2.0.0"}');
  expect(eligibleDependencyCache(root, prev, next)).toBeNull();
});
test("absolute or escaping link refuses cache", () => {
  symlinkSync("/etc/passwd", join(prev, "node_modules", "bad"));
  expect(eligibleDependencyCache(root, prev, next)).toBeNull();
});
test("relative internal link allowed; stale cache at destination refused", () => {
  symlinkSync("foo", join(prev, "node_modules", "relative"));
  expect(eligibleDependencyCache(root, prev, next)).not.toBeNull();
  mkdirSync(join(next, "node_modules"));
  expect(eligibleDependencyCache(root, prev, next)).toBeNull();
});
test("unknown or nonrelease paths refused", () => {
  expect(eligibleDependencyCache(root, null, next)).toBeNull();
  expect(eligibleDependencyCache(root, root, next)).toBeNull();
});
