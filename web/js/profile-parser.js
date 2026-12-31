// Parser murni HTML halaman profil publik Instagram.
// Tanpa jaringan, tanpa cookie/token. Diuji hanya dengan fixture lokal.

import { completeness } from "./core.js";

function decodeEntities(text) {
  return String(text ?? "")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function metaContent(html, property) {
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${property}["'][^>]+content=["']([^"']*)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+property=["']${property}["']`, "i"),
    new RegExp(`<meta[^>]+name=["']${property}["'][^>]+content=["']([^"']*)["']`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return decodeEntities(match[1]);
  }
  return null;
}

export function parseOpenGraph(html) {
  const title = metaContent(html, "og:title");
  const description = metaContent(html, "og:description");
  const image = metaContent(html, "og:image");
  const url = metaContent(html, "og:url");
  const counts = { posts: null, followers: null, following: null };
  if (description) {
    const grab = (label) => {
      const match = description.match(new RegExp(`([\\d.,]+\\s*[KMB]?)\\s+${label}`, "i"));
      return match ? parseCompactCount(match[1]) : null;
    };
    counts.followers = grab("Followers?");
    counts.following = grab("Following");
    counts.posts = grab("Posts?");
  }
  const usernameMatch = `${title ?? ""} ${description ?? ""}`.match(/\(@([A-Za-z0-9._]{1,30})\)/);
  return {
    title,
    description,
    image: image && /^https:\/\//i.test(image) ? image : null,
    url,
    username: usernameMatch ? usernameMatch[1].toLowerCase() : null,
    counts,
  };
}

export function parseCompactCount(raw) {
  if (raw == null) return null;
  const text = String(raw).trim().replace(/\s+/g, "");
  const match = text.match(/^([\d.,]+)([KMB])?$/i);
  if (!match) return null;
  const suffix = (match[2] ?? "").toUpperCase();
  const multiplier = { K: 1e3, M: 1e6, B: 1e9 }[suffix] ?? 1;
  let numberPart = match[1];
  if (suffix) {
    numberPart = numberPart.replace(",", ".");
  } else {
    numberPart = numberPart.replace(/[.,](?=\d{3}\b)/g, "").replace(",", ".");
  }
  const value = Number(numberPart) * multiplier;
  return Number.isFinite(value) ? Math.round(value) : null;
}

// Ambil objek JSON sesudah kunci xig_user_by_username dengan pemindaian
// kurung seimbang yang menghormati string dan escape.
export function extractEmbeddedProfile(html) {
  const keys = ['"xig_user_by_username"', '\\"xig_user_by_username\\"'];
  for (const key of keys) {
    let searchFrom = 0;
    while (true) {
      const keyIndex = html.indexOf(key, searchFrom);
      if (keyIndex === -1) break;
      const colonIndex = html.indexOf(":", keyIndex + key.length);
      if (colonIndex === -1) break;
      let start = colonIndex + 1;
      while (start < html.length && /\s/.test(html[start])) start += 1;
      if (html[start] !== "{") {
        searchFrom = keyIndex + key.length;
        continue;
      }
      const objectText = scanBalancedObject(html, start);
      if (objectText) {
        try {
          return JSON.parse(objectText);
        } catch {
          try {
            return JSON.parse(objectText.replaceAll('\\"', '"').replaceAll("\\\\", "\\"));
          } catch {
            // lanjut cari kandidat berikutnya
          }
        }
      }
      searchFrom = keyIndex + key.length;
    }
  }
  return null;
}

function scanBalancedObject(text, start) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function retryAfterSeconds(headers, now = Date.now()) {
  const raw = headers?.["retry-after"] ?? headers?.["Retry-After"];
  if (!raw) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds);
  const date = Date.parse(raw);
  if (!Number.isNaN(date)) return Math.max(0, Math.round((date - now) / 1000));
  return null;
}

function numberOrNull(value) {
  return Number.isFinite(Number(value)) && value !== null && value !== ""
    ? Math.round(Number(value))
    : null;
}

function sanitizeBioLinks(links) {
  if (!Array.isArray(links)) return [];
  return links
    .map((link) => {
      const url = typeof link?.url === "string" && /^https?:\/\//i.test(link.url)
        ? link.url
        : typeof link?.lynx_url === "string" && /^https?:\/\//i.test(link.lynx_url)
          ? link.lynx_url
          : null;
      if (!url) return null;
      return { title: String(link.title || url), url };
    })
    .filter(Boolean);
}

/**
 * Ubah respons halaman profil menjadi hasil ternormalisasi.
 * Status: ok | private | not_found_or_unavailable | restricted |
 *         rate_limited | parse_error
 * network_error dihasilkan adapter saat request gagal total.
 */
export function parseProfileHtml(html, expectedUsername, options = {}) {
  const status = options.status ?? 200;
  const headers = options.headers ?? {};
  const checkedAt = options.checkedAt ?? new Date().toISOString();
  const username = String(expectedUsername ?? "").toLowerCase();

  if (status === 429) {
    return {
      status: "rate_limited",
      username,
      retryAfterSeconds: retryAfterSeconds(headers),
      message: "Instagram membatasi request untuk sementara. Tunggu jedanya, jangan diulang beruntun.",
    };
  }
  if (status === 401 || status === 403) {
    return {
      status: "restricted",
      username,
      message: "Halaman profil dibatasi atau meminta login. Arsipin IG tidak membypass batas itu.",
    };
  }
  if (status === 404) {
    return {
      status: "not_found_or_unavailable",
      username,
      message: "Akun tidak ditemukan atau tidak tersedia untuk publik.",
    };
  }
  if (status < 200 || status >= 300) {
    return {
      status: "parse_error",
      username,
      message: `Respons tidak dikenal (HTTP ${status}).`,
    };
  }

  const body = String(html ?? "");
  const og = parseOpenGraph(body);
  const embedded = extractEmbeddedProfile(body);

  if (!embedded) {
    if (!og.title && !og.description && !og.image) {
      return {
        status: "not_found_or_unavailable",
        username,
        message: "Akun tidak ditemukan atau tidak tersedia untuk publik.",
      };
    }
    return {
      status: "parse_error",
      username,
      message: "Struktur halaman profil berubah dan status private tidak bisa dipastikan, jadi detail tidak ditampilkan.",
    };
  }

  const embeddedUsername = String(embedded.username ?? "").toLowerCase();
  if (embeddedUsername !== username) {
    return {
      status: "parse_error",
      username,
      message: "Data profil yang kembali tidak cocok dengan username yang diminta.",
    };
  }

  // Gerbang private: detail dibuang sebelum sempat ditampilkan/disimpan.
  if (embedded.is_private === true) {
    return {
      status: "private",
      username,
      message: "Akun ini private. Arsipin IG hanya memproses akun publik.",
    };
  }
  if (embedded.is_private !== false) {
    return {
      status: "parse_error",
      username,
      message: "Status private akun tidak bisa dipastikan, jadi detail tidak ditampilkan.",
    };
  }

  const profile = {
    id: `${username}-${checkedAt}`,
    username,
    fullName: String(embedded.full_name ?? ""),
    biography: String(embedded.biography ?? ""),
    profilePicUrl:
      typeof embedded.profile_pic_url === "string" && /^https:\/\//i.test(embedded.profile_pic_url)
        ? embedded.profile_pic_url
        : og.image ?? "",
    isVerified: typeof embedded.is_verified === "boolean" ? embedded.is_verified : null,
    isPrivate: false,
    bioLinks: sanitizeBioLinks(embedded.bio_links),
    counts: {
      posts: og.counts.posts,
      followers: numberOrNull(embedded.follower_count) ?? og.counts.followers,
      following: numberOrNull(embedded.following_count) ?? og.counts.following,
    },
    checkedAt,
    source: options.source ?? "android",
    favorite: false,
  };
  profile.completeness = completeness(profile);
  return { status: "ok", username, profile };
}
