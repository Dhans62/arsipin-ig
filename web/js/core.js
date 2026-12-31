// Logika murni Arsipin IG: parsing input, format salin, ekspor/impor,
// bio inspector, kelengkapan data, dan jejak perubahan.
// File ini tidak melakukan request jaringan.

const USERNAME_RE = /^[A-Za-z0-9._]{1,30}$/;
const RESERVED_PATHS = new Set([
  "p", "reel", "reels", "tv", "stories", "story", "explore", "accounts",
  "direct", "about", "developer", "legal", "privacy", "terms", "api",
]);

export function parseProfileInput(raw) {
  const input = String(raw ?? "").trim();
  if (!input) {
    return { ok: false, code: "empty", message: "Isi username atau link akun dulu." };
  }

  const looksLikeUrl = /instagram\.com/i.test(input) || /^https?:\/\//i.test(input);
  if (looksLikeUrl) {
    let url;
    try {
      url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    } catch {
      return { ok: false, code: "invalid_link", message: "Link tidak bisa dibaca. Tempel link akun Instagram yang utuh." };
    }
    const host = url.hostname.toLowerCase();
    if (!["instagram.com", "www.instagram.com", "m.instagram.com"].includes(host)) {
      return { ok: false, code: "invalid_host", message: "Link harus berasal dari instagram.com." };
    }
    const segments = url.pathname.split("/").filter(Boolean).map((s) => {
      try { return decodeURIComponent(s); } catch { return s; }
    });
    if (segments.length === 0) {
      return { ok: false, code: "invalid_link", message: "Link itu belum menunjuk ke akun tertentu." };
    }
    const first = segments[0].toLowerCase();
    if (RESERVED_PATHS.has(first)) {
      return {
        ok: false,
        code: "unsupported_link",
        message: "Itu link post, reel, story, atau halaman lain. Masukkan username atau link akunnya.",
      };
    }
    if (segments.length > 1) {
      return {
        ok: false,
        code: "unsupported_link",
        message: "Link akun harus berbentuk instagram.com/username tanpa jalur tambahan.",
      };
    }
    return validateUsername(segments[0]);
  }

  return validateUsername(input.replace(/^@+/, ""));
}

function validateUsername(value) {
  const username = String(value ?? "").trim().toLowerCase();
  if (
    !USERNAME_RE.test(username) ||
    username.startsWith(".") ||
    username.endsWith(".") ||
    username.includes("..")
  ) {
    return {
      ok: false,
      code: "invalid_username",
      message: "Username hanya boleh berisi huruf, angka, titik, dan underscore, maksimal 30 karakter.",
    };
  }
  if (RESERVED_PATHS.has(username)) {
    return { ok: false, code: "invalid_username", message: "Itu bukan username akun." };
  }
  return { ok: true, username };
}

export function profileUrl(username) {
  return `https://www.instagram.com/${encodeURIComponent(username)}/`;
}

export function inspectBio(biography) {
  const text = String(biography ?? "");
  const urls = [...text.matchAll(/https?:\/\/[^\s<>"']+/gi)].map((m) => m[0].replace(/[),.]+$/, ""));
  const mentions = [...text.matchAll(/(?<![\w.])@([A-Za-z0-9._]{1,30})/g)].map((m) => m[1].toLowerCase());
  const hashtags = [...text.matchAll(/(?<![\w#])#([\p{L}\p{N}_]+)/gu)].map((m) => m[1]);
  return {
    urls: [...new Set(urls)],
    mentions: [...new Set(mentions)],
    hashtags: [...new Set(hashtags)],
  };
}

const COMPLETENESS_FIELDS = [
  ["username", "Username", (p) => Boolean(p.username)],
  ["fullName", "Nama", (p) => Boolean(p.fullName)],
  ["profilePicUrl", "Foto profil", (p) => Boolean(p.profilePicUrl)],
  ["biography", "Bio", (p) => Boolean(p.biography)],
  ["posts", "Jumlah post", (p) => Number.isFinite(p.counts?.posts)],
  ["followers", "Follower", (p) => Number.isFinite(p.counts?.followers)],
  ["following", "Following", (p) => Number.isFinite(p.counts?.following)],
  ["isVerified", "Status verified", (p) => typeof p.isVerified === "boolean"],
  ["bioLinks", "Tautan bio", (p) => Array.isArray(p.bioLinks) && p.bioLinks.length > 0],
];

export function completeness(profile) {
  const available = [];
  const missing = [];
  for (const [key, label, test] of COMPLETENESS_FIELDS) {
    (test(profile) ? available : missing).push({ key, label });
  }
  return { available, missing, score: available.length, total: COMPLETENESS_FIELDS.length };
}

export function diffSnapshots(current, previous) {
  if (!current || !previous || current.username !== previous.username) return null;
  const countDiff = (key) => {
    const a = current.counts?.[key];
    const b = previous.counts?.[key];
    return Number.isFinite(a) && Number.isFinite(b) ? a - b : null;
  };
  const linksOf = (p) => (p.bioLinks ?? []).map((l) => l.url).join("\n");
  return {
    previousCheckedAt: previous.checkedAt,
    posts: countDiff("posts"),
    followers: countDiff("followers"),
    following: countDiff("following"),
    fullNameChanged: (current.fullName ?? "") !== (previous.fullName ?? ""),
    biographyChanged: (current.biography ?? "") !== (previous.biography ?? ""),
    bioLinksChanged: linksOf(current) !== linksOf(previous),
    profilePicChanged: (current.profilePicUrl ?? "") !== (previous.profilePicUrl ?? ""),
  };
}

export function previousSnapshot(items, current) {
  const sorted = [...items]
    .filter((item) => item.username === current.username && item.id !== current.id)
    .sort((a, b) => String(b.checkedAt).localeCompare(String(a.checkedAt)));
  return sorted.find((item) => String(item.checkedAt) < String(current.checkedAt)) ?? sorted[0] ?? null;
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export const CSV_COLUMNS = [
  "username", "full_name", "posts", "followers", "following",
  "verified", "source", "checked_at", "profile_url",
];

export function snapshotToCsvRow(profile) {
  return [
    profile.username,
    profile.fullName ?? "",
    profile.counts?.posts ?? "",
    profile.counts?.followers ?? "",
    profile.counts?.following ?? "",
    typeof profile.isVerified === "boolean" ? String(profile.isVerified) : "",
    profile.source ?? "",
    profile.checkedAt ?? "",
    profileUrl(profile.username),
  ].map(csvCell).join(",");
}

export function historyToCsv(items) {
  return [CSV_COLUMNS.join(","), ...items.map(snapshotToCsvRow)].join("\n") + "\n";
}

export function formatSummary(profile, format = "text") {
  const url = profileUrl(profile.username);
  if (format === "csv") return snapshotToCsvRow(profile);
  if (format === "json") return JSON.stringify(profile, null, 2);
  if (format === "markdown") {
    const lines = [
      `## ${profile.fullName || profile.username} (@${profile.username})`,
      "",
      `- Profil: ${url}`,
      `- Post: ${formatCount(profile.counts?.posts)}`,
      `- Follower: ${formatCount(profile.counts?.followers)}`,
      `- Following: ${formatCount(profile.counts?.following)}`,
      `- Verified: ${profile.isVerified ? "ya" : "tidak/tidak tersedia"}`,
      `- Dicek: ${profile.checkedAt ?? "-"}`,
      `- Sumber: ${profile.source ?? "-"}`,
    ];
    if (profile.biography) lines.push("", profile.biography);
    return lines.join("\n");
  }
  const lines = [
    `${profile.fullName || profile.username} (@${profile.username})`,
    url,
    `Post ${formatCount(profile.counts?.posts)} | Follower ${formatCount(profile.counts?.followers)} | Following ${formatCount(profile.counts?.following)}`,
    `Verified: ${profile.isVerified ? "ya" : "tidak/tidak tersedia"}`,
    `Dicek: ${profile.checkedAt ?? "-"} | Sumber: ${profile.source ?? "-"}`,
  ];
  if (profile.biography) lines.push("", profile.biography);
  return lines.join("\n");
}

export function formatCount(value) {
  if (!Number.isFinite(value)) return "-";
  return new Intl.NumberFormat("id-ID").format(value);
}

export function exportHistoryJson(items, exportedAt = new Date().toISOString()) {
  return JSON.stringify({ app: "arsipin-ig", version: 1, exportedAt, items }, null, 2);
}

export function sanitizeSnapshot(raw) {
  if (!raw || typeof raw !== "object") return null;
  const parsed = parseProfileInput(raw.username ?? "");
  if (!parsed.ok) return null;
  const count = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : null);
  const bioLinks = Array.isArray(raw.bioLinks)
    ? raw.bioLinks
        .filter((l) => l && typeof l.url === "string" && /^https?:\/\//i.test(l.url))
        .map((l) => ({ title: String(l.title ?? l.url), url: l.url }))
    : [];
  const checkedAt = typeof raw.checkedAt === "string" && !Number.isNaN(Date.parse(raw.checkedAt))
    ? raw.checkedAt
    : new Date().toISOString();
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : `${parsed.username}-${checkedAt}`,
    username: parsed.username,
    fullName: typeof raw.fullName === "string" ? raw.fullName : "",
    biography: typeof raw.biography === "string" ? raw.biography : "",
    profilePicUrl: typeof raw.profilePicUrl === "string" && /^https:\/\//i.test(raw.profilePicUrl)
      ? raw.profilePicUrl
      : "",
    isVerified: typeof raw.isVerified === "boolean" ? raw.isVerified : null,
    isPrivate: false,
    bioLinks,
    counts: {
      posts: count(raw.counts?.posts),
      followers: count(raw.counts?.followers),
      following: count(raw.counts?.following),
    },
    checkedAt,
    source: ["sample", "android", "import", "web"].includes(raw.source) ? raw.source : "import",
    favorite: Boolean(raw.favorite),
  };
}

export function importHistoryJson(text) {
  let data;
  try {
    data = JSON.parse(String(text ?? ""));
  } catch {
    return { ok: false, message: "File bukan JSON yang valid." };
  }
  const list = Array.isArray(data) ? data : data?.items;
  if (!Array.isArray(list)) {
    return { ok: false, message: "JSON tidak memuat daftar riwayat Arsipin IG." };
  }
  const items = list.map(sanitizeSnapshot).filter(Boolean);
  return { ok: true, items, skipped: list.length - items.length };
}

export function mergeHistory(existing, incoming) {
  const byId = new Map(existing.map((item) => [item.id, item]));
  for (const item of incoming) byId.set(item.id, item);
  return [...byId.values()].sort((a, b) => String(b.checkedAt).localeCompare(String(a.checkedAt)));
}
