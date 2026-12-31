import test from "node:test";
import assert from "node:assert/strict";
import {
  diffSnapshots, exportHistoryJson, formatSummary, historyToCsv,
  importHistoryJson, inspectBio, mergeHistory, parseProfileInput,
} from "../web/js/core.js";
import { makeSampleProfile } from "../web/js/sample-data.js";

test("input username, @username, dan link akun dinormalisasi", () => {
  assert.deepEqual(parseProfileInput("Contoh.Arsip"), { ok: true, username: "contoh.arsip" });
  assert.deepEqual(parseProfileInput("@contoh_arsip"), { ok: true, username: "contoh_arsip" });
  assert.deepEqual(
    parseProfileInput("https://www.instagram.com/Contoh.Arsip/?igsh=abc"),
    { ok: true, username: "contoh.arsip" },
  );
  assert.deepEqual(parseProfileInput("instagram.com/contoh.arsip"), { ok: true, username: "contoh.arsip" });
});

test("link post, reel, story, dan username tidak valid ditolak", () => {
  for (const input of [
    "https://www.instagram.com/p/ABC123/",
    "https://www.instagram.com/reel/ABC123/",
    "https://www.instagram.com/stories/contoh/123/",
    "https://example.com/contoh",
    ".contoh", "contoh..arsip", "nama dengan spasi", "",
  ]) {
    assert.equal(parseProfileInput(input).ok, false, input);
  }
  assert.equal(parseProfileInput("https://www.instagram.com/reel/ABC/").code, "unsupported_link");
});

test("bio inspector memisah tautan, mention, hashtag", () => {
  const result = inspectBio("Lihat https://example.com/a, halo @Teman dan #ArsipFoto #arsip_foto");
  assert.deepEqual(result.urls, ["https://example.com/a"]);
  assert.deepEqual(result.mentions, ["teman"]);
  assert.deepEqual(result.hashtags, ["ArsipFoto", "arsip_foto"]);
});

test("format salin teks, CSV, Markdown, JSON", () => {
  const profile = makeSampleProfile("contoh.arsip", { checkedAt: "2026-12-31T00:00:00.000Z" });
  assert.match(formatSummary(profile, "text"), /@contoh\.arsip/);
  assert.match(formatSummary(profile, "csv"), /^contoh\.arsip,/);
  assert.match(formatSummary(profile, "markdown"), /^## /);
  assert.equal(JSON.parse(formatSummary(profile, "json")).username, "contoh.arsip");
});

test("ekspor dan impor JSON riwayat bolak-balik", () => {
  const items = [makeSampleProfile("satu", { checkedAt: "2026-12-31T00:00:00.000Z" })];
  const imported = importHistoryJson(exportHistoryJson(items));
  assert.equal(imported.ok, true);
  assert.equal(imported.items.length, 1);
  assert.equal(imported.items[0].username, "satu");
  assert.equal(importHistoryJson("bukan json").ok, false);
  assert.equal(importHistoryJson('{"items":[{"username":"ok"},{"username":"tidak valid"}]}').skipped, 1);
});

test("ekspor CSV dan merge riwayat", () => {
  const a = makeSampleProfile("satu", { checkedAt: "2026-12-30T00:00:00.000Z" });
  const b = makeSampleProfile("satu", { variant: 1, checkedAt: "2026-12-31T00:00:00.000Z" });
  const csv = historyToCsv([a, b]);
  assert.match(csv, /^username,full_name,posts/);
  assert.equal(csv.trim().split("\n").length, 3);
  assert.equal(mergeHistory([a], [b, a]).length, 2);
});

test("jejak perubahan dari snapshot lokal", () => {
  const before = makeSampleProfile("contoh", { checkedAt: "2026-12-30T00:00:00.000Z" });
  const after = makeSampleProfile("contoh", { variant: 1, checkedAt: "2026-12-31T00:00:00.000Z" });
  const diff = diffSnapshots(after, before);
  assert.equal(diff.followers, 37);
  assert.equal(diff.posts, 1);
  assert.equal(diff.biographyChanged, true);
});
