// Adapter data Arsipin IG.
// Web (GitHub Pages) adalah pendamping: cek langsung tidak tersedia karena
// CORS, dan adapter web tidak berpura-pura fetch Instagram.
// APK Android memakai CapacitorHttp untuk satu request halaman profil publik.

import { profileUrl } from "./core.js";
import { parseProfileHtml } from "./profile-parser.js";

export const USER_AGENT = "ArsipinIG/0.1.0-alpha.3 (public profile check; no login)";
export const CACHE_TTL_MS = 20 * 60 * 1000;
export const DEFAULT_COOLDOWN_MS = 5 * 60 * 1000;

export function isNativeApp() {
  return Boolean(globalThis.Capacitor?.isNativePlatform?.());
}

export function webCompanionResult(username) {
  return {
    status: "web_companion",
    username,
    message:
      "Cek langsung tidak tersedia di versi web GitHub Pages karena browser terhalang CORS. " +
      "Pakai APK Arsipin IG untuk cek penuh, atau aktifkan Mode data contoh untuk mencoba tampilan dan riwayat lokal.",
  };
}

/**
 * Checker dengan cache per username dan cooldown sesudah rate limit.
 * fetchProfileHtml(username) harus mengembalikan { status, headers, body }
 * atau melempar error jaringan. Satu panggilan = satu request, tanpa retry.
 */
export function createProfileChecker({ fetchProfileHtml, now = () => Date.now() } = {}) {
  if (typeof fetchProfileHtml !== "function") {
    throw new TypeError("fetchProfileHtml wajib berupa fungsi.");
  }
  const cache = new Map();
  let cooldownUntil = 0;

  async function check(username, { force = false } = {}) {
    const at = now();
    if (at < cooldownUntil) {
      return {
        status: "rate_limited",
        username,
        retryAfterSeconds: Math.ceil((cooldownUntil - at) / 1000),
        message: "Masih dalam jeda sesudah rate limit. Tunggu dulu sebelum cek lagi.",
      };
    }
    const cached = cache.get(username);
    if (!force && cached && at - cached.at < CACHE_TTL_MS) {
      return { ...cached.result, fromCache: true };
    }

    let response;
    try {
      response = await fetchProfileHtml(username);
    } catch {
      return {
        status: "network_error",
        username,
        message: "Request gagal. Periksa koneksi lalu coba lagi satu kali.",
      };
    }

    const result = parseProfileHtml(response.body, username, {
      status: response.status,
      headers: response.headers ?? {},
      checkedAt: new Date(at).toISOString(),
      source: "android",
    });

    if (result.status === "rate_limited") {
      const waitMs = result.retryAfterSeconds != null
        ? result.retryAfterSeconds * 1000
        : DEFAULT_COOLDOWN_MS;
      cooldownUntil = at + Math.max(waitMs, 1000);
    }
    if (result.status === "ok") {
      cache.set(username, { at, result });
    }
    return result;
  }

  return {
    check,
    clearCache: () => cache.clear(),
    cooldownRemainingMs: () => Math.max(0, cooldownUntil - now()),
  };
}

// Fetcher native lewat CapacitorHttp. Tanpa cookie, token, atau login.
let capacitorHttpPlugin = null;
function nativeHttpPlugin() {
  if (capacitorHttpPlugin) return capacitorHttpPlugin;
  const capacitor = globalThis.Capacitor;
  capacitorHttpPlugin =
    capacitor?.Plugins?.CapacitorHttp ??
    (typeof capacitor?.registerPlugin === "function"
      ? capacitor.registerPlugin("CapacitorHttp")
      : null);
  return capacitorHttpPlugin;
}

export async function fetchProfileHtmlNative(username) {
  const http = nativeHttpPlugin();
  if (!http?.get) {
    throw new Error("CapacitorHttp tidak tersedia di perangkat ini.");
  }
  const response = await http.get({
    url: profileUrl(username),
    headers: {
      Accept: "text/html",
      "User-Agent": USER_AGENT,
    },
    responseType: "text",
    connectTimeout: 15000,
    readTimeout: 20000,
  });
  const headers = {};
  for (const [key, value] of Object.entries(response.headers ?? {})) {
    headers[key.toLowerCase()] = value;
  }
  return {
    status: response.status,
    headers,
    body: typeof response.data === "string" ? response.data : String(response.data ?? ""),
  };
}
