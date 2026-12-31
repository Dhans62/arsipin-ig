// Data contoh lokal untuk mencoba UI dan riwayat di versi web.
// Selalu diberi label DATA CONTOH dan source "sample".

import { completeness } from "./core.js";

function hash(text) {
  let value = 0;
  for (let i = 0; i < text.length; i += 1) {
    value = (value * 31 + text.charCodeAt(i)) >>> 0;
  }
  return value;
}

export function makeSampleProfile(username, { variant = 0, checkedAt = new Date().toISOString() } = {}) {
  const seed = hash(username);
  const baseFollowers = 1200 + (seed % 48000);
  const profile = {
    id: `${username}-${checkedAt}`,
    username,
    fullName: username
      .split(/[._]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ") || username,
    biography:
      variant > 0
        ? "Akun contoh Arsipin IG. Bio berubah pada cek contoh berikutnya. Tautan ada di bawah. #arsip @contoh"
        : "Akun contoh Arsipin IG untuk mencoba kartu arsip. Ini bukan data Instagram asli. #arsip @contoh",
    profilePicUrl: "",
    isVerified: seed % 5 === 0,
    isPrivate: false,
    bioLinks: [{ title: "Situs contoh", url: "https://example.com/" }],
    counts: {
      posts: 24 + (seed % 180) + variant,
      followers: baseFollowers + variant * 37,
      following: 90 + (seed % 640) + (variant > 0 ? 2 : 0),
    },
    checkedAt,
    source: "sample",
    favorite: false,
  };
  profile.completeness = completeness(profile);
  return profile;
}
