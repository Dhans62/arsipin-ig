import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseCompactCount, parseProfileHtml } from "../web/js/profile-parser.js";
import { createProfileChecker } from "../web/js/adapter.js";

const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const checkedAt = "2026-12-31T00:00:00.000Z";

test("parser profil publik dari fixture lokal", async () => {
  const result = parseProfileHtml(await fixture("public-profile.html"), "contoh.arsip", { checkedAt });
  assert.equal(result.status, "ok");
  assert.equal(result.profile.fullName, "Contoh Arsip");
  assert.equal(result.profile.isVerified, true);
  assert.equal(result.profile.counts.posts, 128);
  assert.equal(result.profile.counts.followers, 12540);
  assert.equal(result.profile.counts.following, 321);
  assert.equal(result.profile.bioLinks[0].url, "https://example.com/");
  assert.equal(result.profile.completeness.score, 9);
});

test("gerbang private membuang detail profil", async () => {
  const result = parseProfileHtml(await fixture("private-profile.html"), "rahasia.contoh", { checkedAt });
  assert.equal(result.status, "private");
  assert.equal(result.profile, undefined);
  assert.doesNotMatch(JSON.stringify(result), /Bio yang tidak boleh tampil|Nama Rahasia/);
});

test("tidak ditemukan, restricted, rate limit, dan mismatch username", async () => {
  assert.equal(
    parseProfileHtml(await fixture("not-found.html"), "tidak.ada", { checkedAt }).status,
    "not_found_or_unavailable",
  );
  assert.equal(parseProfileHtml("", "contoh", { status: 403 }).status, "restricted");
  const limited = parseProfileHtml("", "contoh", { status: 429, headers: { "retry-after": "120" } });
  assert.equal(limited.status, "rate_limited");
  assert.equal(limited.retryAfterSeconds, 120);
  assert.equal(
    parseProfileHtml(await fixture("public-profile.html"), "username.lain", { checkedAt }).status,
    "parse_error",
  );
});

test("parse angka ringkas Open Graph", () => {
  assert.equal(parseCompactCount("104M"), 104000000);
  assert.equal(parseCompactCount("12.5K"), 12500);
  assert.equal(parseCompactCount("5,075"), 5075);
  assert.equal(parseCompactCount("bukan angka"), null);
});

test("adapter cache dan cooldown tanpa jaringan asli", async () => {
  const html = await fixture("public-profile.html");
  let calls = 0;
  let now = Date.parse(checkedAt);
  const checker = createProfileChecker({
    now: () => now,
    fetchProfileHtml: async () => { calls += 1; return { status: 200, headers: {}, body: html }; },
  });
  assert.equal((await checker.check("contoh.arsip")).status, "ok");
  assert.equal((await checker.check("contoh.arsip")).fromCache, true);
  assert.equal(calls, 1);

  const limited = createProfileChecker({
    now: () => now,
    fetchProfileHtml: async () => { calls += 1; return { status: 429, headers: { "retry-after": "60" }, body: "" }; },
  });
  assert.equal((await limited.check("contoh.arsip")).status, "rate_limited");
  const callsAfterLimit = calls;
  assert.equal((await limited.check("contoh.arsip")).status, "rate_limited");
  assert.equal(calls, callsAfterLimit);
  now += 61000;
  assert.equal(limited.cooldownRemainingMs(), 0);
});

test("adapter mengubah kegagalan fetch menjadi network_error", async () => {
  const checker = createProfileChecker({
    fetchProfileHtml: async () => { throw new Error("offline"); },
  });
  assert.equal((await checker.check("contoh")).status, "network_error");
});
