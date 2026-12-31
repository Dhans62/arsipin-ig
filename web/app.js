import {
  completeness, diffSnapshots, exportHistoryJson, formatCount, formatSummary,
  historyToCsv, importHistoryJson, inspectBio, mergeHistory, parseProfileInput,
  previousSnapshot, profileUrl, sanitizeSnapshot,
} from "./js/core.js";
import { createProfileChecker, fetchProfileHtmlNative, isNativeApp, webCompanionResult } from "./js/adapter.js";
import { makeSampleProfile } from "./js/sample-data.js";

const HISTORY_KEY = "arsipin-ig:history:v1";
const SETTINGS_KEY = "arsipin-ig:settings:v1";
const native = isNativeApp();
const checker = native ? createProfileChecker({ fetchProfileHtml: fetchProfileHtmlNative }) : null;

const els = Object.fromEntries(
  [
    "platformLabel", "webNotice", "searchForm", "profileInput", "inputValid", "inputError",
    "sampleMode", "checkButton", "openProfileButton", "resultRegion", "historySearch",
    "historyList", "historySummary", "exportJsonButton", "exportCsvButton", "importButton",
    "importFile", "clearHistoryButton", "themeSetting", "animationSetting",
    "portraitSizeSetting", "landscapeSizeSetting", "toast",
  ].map((id) => [id, document.getElementById(id)]),
);

let history = loadHistory();
let currentProfile = null;
let toastTimer = 0;

function loadHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.map(sanitizeSnapshot).filter(Boolean) : [];
  } catch {
    return [];
  }
}
function saveHistory() {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}
function loadSettings() {
  try {
    return {
      theme: "auto", animation: "normal", portraitSize: "normal", landscapeSize: "normal",
      ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}"),
    };
  } catch {
    return { theme: "auto", animation: "normal", portraitSize: "normal", landscapeSize: "normal" };
  }
}
let settings = loadSettings();

function applySettings() {
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.dataset.animation = settings.animation;
  const landscape = window.matchMedia("(orientation: landscape)").matches;
  const size = landscape ? settings.landscapeSize : settings.portraitSize;
  const scale = { kecil: 0.9, normal: 1, besar: 1.12 }[size] ?? 1;
  document.documentElement.style.setProperty("--ui-scale", String(scale));
  els.themeSetting.value = settings.theme;
  els.animationSetting.value = settings.animation;
  els.portraitSizeSetting.value = settings.portraitSize;
  els.landscapeSizeSetting.value = settings.landscapeSize;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 3200);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
function icon(name) {
  return `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
}
function formatDate(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "-" : new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium", timeStyle: "short",
  }).format(date);
}
function initials(profile) {
  const base = profile.fullName || profile.username;
  return base.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";
}
function sourceLabel(source) {
  return { sample: "DATA CONTOH", android: "APK", import: "IMPOR", web: "WEB" }[source] ?? String(source ?? "-").toUpperCase();
}

function renderEmpty() {
  els.resultRegion.innerHTML = `
    <div class="empty-state">
      <div class="frame">${icon("archive")}</div>
      <p>Belum ada kartu yang dibuka. Masukkan username atau link akun publik, lalu cek dari APK atau aktifkan Mode data contoh di web.</p>
      <p>Tempel link akun di mana saja pada halaman ini juga akan dikenali.</p>
    </div>`;
}

function renderStatus(result) {
  const titles = {
    private: "Akun private",
    not_found_or_unavailable: "Tidak ditemukan atau tidak tersedia",
    restricted: "Dibatasi",
    rate_limited: "Rate limit",
    network_error: "Gagal jaringan",
    parse_error: "Data tidak bisa dibaca",
    web_companion: "Web pendamping",
  };
  const stamps = {
    private: "PRIVATE", not_found_or_unavailable: "NOT FOUND", restricted: "RESTRICTED",
    rate_limited: "RATE LIMIT", network_error: "NETWORK", parse_error: "PARSE ERROR",
    web_companion: "WEB",
  };
  const wait = result.retryAfterSeconds != null
    ? `<p>Jeda yang disarankan: sekitar ${result.retryAfterSeconds} detik.</p>` : "";
  els.resultRegion.innerHTML = `
    <div class="status-card">
      <span class="stamp danger">${escapeHtml(stamps[result.status] ?? "STATUS")}</span>
      <h3>${escapeHtml(titles[result.status] ?? "Status")}</h3>
      <p>${escapeHtml(result.message ?? "")}</p>
      ${wait}
      ${result.username ? `<div class="button-row"><button class="btn" type="button" data-open-profile="${escapeHtml(result.username)}">${icon("external")} Buka profil</button></div>` : ""}
    </div>`;
  bindResultActions();
}

function animateNumbers() {
  if (settings.animation === "tenang" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const node of els.resultRegion.querySelectorAll("[data-count]")) {
    const target = Number(node.dataset.count);
    if (!Number.isFinite(target)) continue;
    const start = performance.now();
    const duration = settings.animation === "hidup" ? 750 : 480;
    const tick = (at) => {
      const progress = Math.min(1, (at - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      node.textContent = formatCount(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

function renderProfile(profile, { loading = false } = {}) {
  currentProfile = profile;
  const bio = inspectBio(profile.biography);
  const complete = profile.completeness ?? completeness(profile);
  const previous = previousSnapshot(history, profile);
  const diff = previous ? diffSnapshots(profile, previous) : null;
  const favorite = history.find((item) => item.id === profile.id)?.favorite ?? profile.favorite;
  const photo = profile.profilePicUrl
    ? `<img src="${escapeHtml(profile.profilePicUrl)}" alt="Foto profil ${escapeHtml(profile.username)}" referrerpolicy="no-referrer">`
    : `<span class="photo-fallback" aria-hidden="true">${escapeHtml(initials(profile))}</span>`;
  const bioLinks = (profile.bioLinks ?? []).map((link) =>
    `<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${icon("link")}${escapeHtml(link.title)}</a>`,
  ).join("");
  const inspectorChips = [
    ...bio.urls.map((url) => `<button class="chip" type="button" data-copy="${escapeHtml(url)}">${icon("link")}${escapeHtml(url)}</button>`),
    ...bio.mentions.map((m) => `<button class="chip" type="button" data-copy="@${escapeHtml(m)}">${icon("at")}${escapeHtml(m)}</button>`),
    ...bio.hashtags.map((h) => `<button class="chip" type="button" data-copy="#${escapeHtml(h)}">${icon("hash")}${escapeHtml(h)}</button>`),
  ].join("");
  const completenessItems = [
    ...complete.available.map((f) => `<li>${icon("check")}${escapeHtml(f.label)}</li>`),
    ...complete.missing.map((f) => `<li class="missing">${icon("alert")}${escapeHtml(f.label)} tidak tersedia</li>`),
  ].join("");
  const signed = (value) => value == null ? "-" : `${value > 0 ? "+" : ""}${formatCount(value)}`;
  const diffHtml = diff ? `
    <div class="detail-box">
      <h3>${icon("refresh")} Jejak perubahan</h3>
      <p>Sejak cek ${escapeHtml(formatDate(diff.previousCheckedAt))}.</p>
      <ul class="diff-list">
        <li>Post ${signed(diff.posts)} | Follower ${signed(diff.followers)} | Following ${signed(diff.following)}</li>
        <li>Nama ${diff.fullNameChanged ? "berubah" : "tetap"} | Bio ${diff.biographyChanged ? "berubah" : "tetap"} | Tautan ${diff.bioLinksChanged ? "berubah" : "tetap"}</li>
      </ul>
    </div>` : `
    <div class="detail-box">
      <h3>${icon("refresh")} Jejak perubahan</h3>
      <p>Belum ada snapshot sebelumnya untuk username ini. Cek lagi nanti untuk melihat selisihnya.</p>
    </div>`;

  els.resultRegion.innerHTML = `
  <article class="profile-card ${loading ? "is-loading" : ""}">
    <div class="card-top"><span>Arsip Profil / ${escapeHtml(profile.username)}</span><span>${escapeHtml(formatDate(profile.checkedAt))}</span></div>
    <div class="card-main">
      <div class="photo-frame">${photo}<span class="scan-line"></span></div>
      <div>
        <h3 class="profile-name">${escapeHtml(profile.fullName || profile.username)}</h3>
        <div class="username-line"><span>@${escapeHtml(profile.username)}</span>
          ${profile.isVerified ? `<span class="verified" title="Verified">${icon("badge")}</span>` : ""}
        </div>
        ${profile.biography ? `<p class="bio">${escapeHtml(profile.biography)}</p>` : `<p class="bio">Bio tidak tersedia.</p>`}
        ${bioLinks ? `<div class="bio-links">${bioLinks}</div>` : ""}
        <div class="stamps">
          <span class="stamp">PUBLIC</span>
          ${profile.source === "sample" ? `<span class="stamp danger">DATA CONTOH</span>` : ""}
          ${profile.isVerified ? `<span class="stamp olive">VERIFIED</span>` : ""}
          <span class="stamp olive">${escapeHtml(sourceLabel(profile.source))}</span>
        </div>
      </div>
    </div>
    <div class="stats">
      <div class="stat"><div class="num" data-count="${profile.counts?.posts ?? ""}">${formatCount(profile.counts?.posts)}</div><div class="lab">Post</div></div>
      <div class="stat"><div class="num" data-count="${profile.counts?.followers ?? ""}">${formatCount(profile.counts?.followers)}</div><div class="lab">Follower</div></div>
      <div class="stat"><div class="num" data-count="${profile.counts?.following ?? ""}">${formatCount(profile.counts?.following)}</div><div class="lab">Following</div></div>
    </div>
    <div class="detail-grid">
      <div class="detail-box">
        <h3>${icon("search")} Bio inspector</h3>
        ${inspectorChips ? `<div class="chip-list">${inspectorChips}</div><p>Ketuk chip untuk menyalin.</p>` : "<p>Tidak ada tautan, mention, atau hashtag yang terpisah dari bio.</p>"}
      </div>
      <div class="detail-box">
        <h3>${icon("archive")} Kelengkapan data ${complete.score}/${complete.total}</h3>
        <ul class="completeness-list">${completenessItems}</ul>
      </div>
      ${diffHtml}
      <div class="detail-box">
        <h3>${icon("clock")} Waktu dan sumber</h3>
        <p>Terakhir dicek ${escapeHtml(formatDate(profile.checkedAt))}. Sumber: ${escapeHtml(sourceLabel(profile.source))}. Kategori akun dan umur akun tidak ditampilkan karena tidak terbukti tersedia dari info publik.</p>
      </div>
    </div>
    <div class="copy-row">
      <label>Format salin
        <select id="copyFormat">
          <option value="text">Teks</option><option value="csv">Baris CSV</option>
          <option value="markdown">Markdown</option><option value="json">JSON</option>
        </select>
      </label>
      <button class="btn" type="button" id="copySummaryButton">${icon("copy")} Salin ringkasan</button>
      <button class="btn" type="button" id="shareButton">${icon("share")} Bagikan</button>
      <button class="btn" type="button" id="favoriteButton">${icon("pin")} ${favorite ? "Favorit aktif" : "Favorit"}</button>
      <button class="btn primary" type="button" data-open-profile="${escapeHtml(profile.username)}">${icon("external")} Buka profil</button>
    </div>
  </article>`;
  bindResultActions();
  animateNumbers();
}

async function copyText(text, message = "Sudah disalin.") {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    toast("Clipboard tidak tersedia di browser ini.");
  }
}

function bindResultActions() {
  for (const button of els.resultRegion.querySelectorAll("[data-open-profile]")) {
    button.addEventListener("click", () => window.open(profileUrl(button.dataset.openProfile), "_blank", "noopener"));
  }
  for (const button of els.resultRegion.querySelectorAll("[data-copy]")) {
    button.addEventListener("click", () => copyText(button.dataset.copy));
  }
  document.getElementById("copySummaryButton")?.addEventListener("click", () => {
    if (!currentProfile) return;
    const format = document.getElementById("copyFormat").value;
    copyText(formatSummary(currentProfile, format), "Ringkasan sudah disalin.");
  });
  document.getElementById("shareButton")?.addEventListener("click", async () => {
    if (!currentProfile) return;
    const text = formatSummary(currentProfile, "text");
    if (navigator.share) {
      try { await navigator.share({ title: `Arsipin IG @${currentProfile.username}`, text, url: profileUrl(currentProfile.username) }); }
      catch { /* pengguna membatalkan */ }
    } else {
      copyText(text, "Ringkasan sudah disalin untuk dibagikan.");
    }
  });
  document.getElementById("favoriteButton")?.addEventListener("click", () => {
    if (!currentProfile) return;
    toggleFavorite(currentProfile.id);
    renderProfile(history.find((item) => item.id === currentProfile.id) ?? currentProfile);
  });
}

function addToHistory(profile) {
  history = mergeHistory(history, [{ ...profile, favorite: profile.favorite ?? false }]);
  saveHistory();
  renderHistory();
}
function toggleFavorite(id) {
  history = history.map((item) => item.id === id ? { ...item, favorite: !item.favorite } : item);
  saveHistory();
  renderHistory();
}

function renderHistory() {
  const query = els.historySearch.value.trim().toLowerCase();
  const items = [...history]
    .filter((item) => !query || item.username.includes(query) || (item.fullName ?? "").toLowerCase().includes(query))
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || String(b.checkedAt).localeCompare(String(a.checkedAt)));
  els.historySummary.textContent = history.length
    ? `${history.length} snapshot lokal${query ? `, ${items.length} cocok dengan pencarian` : ""}. Favorit tampil lebih dulu.`
    : "Belum ada riwayat. Hasil cek APK dan data contoh akan tersimpan lokal di sini.";
  els.historyList.innerHTML = items.map((item) => `
    <article class="history-item">
      <div class="history-thumb">${item.profilePicUrl
        ? `<img src="${escapeHtml(item.profilePicUrl)}" alt="" referrerpolicy="no-referrer">`
        : escapeHtml(initials(item))}</div>
      <div class="history-main">
        <strong>@${escapeHtml(item.username)}${item.fullName ? ` - ${escapeHtml(item.fullName)}` : ""}</strong>
        <span>${formatCount(item.counts?.followers)} follower | ${formatCount(item.counts?.following)} following | ${formatCount(item.counts?.posts)} post</span>
        <span>${escapeHtml(formatDate(item.checkedAt))} | ${escapeHtml(sourceLabel(item.source))}</span>
      </div>
      <div class="history-actions">
        <button class="icon-btn" type="button" data-history-open="${escapeHtml(item.id)}" title="Buka kartu" aria-label="Buka kartu ${escapeHtml(item.username)}">${icon("archive")}</button>
        <button class="icon-btn ${item.favorite ? "active" : ""}" type="button" data-history-favorite="${escapeHtml(item.id)}" title="Favorit" aria-label="Favorit ${escapeHtml(item.username)}">${icon("pin")}</button>
        <button class="icon-btn danger" type="button" data-history-delete="${escapeHtml(item.id)}" title="Hapus" aria-label="Hapus riwayat ${escapeHtml(item.username)}">${icon("trash")}</button>
      </div>
    </article>`).join("");
  for (const button of els.historyList.querySelectorAll("[data-history-open]")) {
    button.addEventListener("click", () => {
      const item = history.find((entry) => entry.id === button.dataset.historyOpen);
      if (item) { renderProfile(item); els.resultRegion.scrollIntoView({ behavior: "smooth", block: "start" }); }
    });
  }
  for (const button of els.historyList.querySelectorAll("[data-history-favorite]")) {
    button.addEventListener("click", () => toggleFavorite(button.dataset.historyFavorite));
  }
  for (const button of els.historyList.querySelectorAll("[data-history-delete]")) {
    button.addEventListener("click", () => {
      history = history.filter((item) => item.id !== button.dataset.historyDelete);
      saveHistory(); renderHistory(); toast("Satu riwayat dihapus.");
    });
  }
}

function validateProfileInput() {
  const parsed = parseProfileInput(els.profileInput.value);
  els.inputValid.hidden = !parsed.ok;
  els.profileInput.setAttribute("aria-invalid", parsed.ok || !els.profileInput.value.trim() ? "false" : "true");
  if (parsed.ok || !els.profileInput.value.trim()) els.inputError.hidden = true;
  return parsed;
}

async function handleCheck(event) {
  event.preventDefault();
  const parsed = validateProfileInput();
  if (!parsed.ok) {
    els.inputError.textContent = parsed.message;
    els.inputError.hidden = false;
    els.profileInput.focus();
    return;
  }
  els.inputError.hidden = true;

  if (els.sampleMode.checked) {
    const variant = history.filter((item) => item.username === parsed.username && item.source === "sample").length;
    const profile = makeSampleProfile(parsed.username, { variant });
    addToHistory(profile);
    renderProfile(profile);
    toast("Kartu data contoh dibuat dan disimpan ke riwayat lokal.");
    return;
  }

  if (!native) {
    renderStatus(webCompanionResult(parsed.username));
    return;
  }

  els.checkButton.disabled = true;
  els.checkButton.querySelector("span").textContent = "Mengecek...";
  if (currentProfile?.username === parsed.username) renderProfile(currentProfile, { loading: true });
  try {
    const result = await checker.check(parsed.username);
    if (result.status === "ok") {
      addToHistory(result.profile);
      renderProfile(result.profile);
      toast(result.fromCache ? "Menampilkan hasil cache lokal." : "Kartu arsip tersimpan ke riwayat lokal.");
    } else {
      renderStatus(result);
    }
  } finally {
    els.checkButton.disabled = false;
    els.checkButton.querySelector("span").textContent = "Cek akun";
  }
}

function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = filename;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

els.searchForm.addEventListener("submit", handleCheck);
els.profileInput.addEventListener("input", validateProfileInput);
els.openProfileButton.addEventListener("click", () => {
  const parsed = validateProfileInput();
  if (!parsed.ok) {
    els.inputError.textContent = parsed.message;
    els.inputError.hidden = false;
    return;
  }
  window.open(profileUrl(parsed.username), "_blank", "noopener");
});
els.historySearch.addEventListener("input", renderHistory);
els.exportJsonButton.addEventListener("click", () => {
  download("arsipin-ig-riwayat.json", exportHistoryJson(history), "application/json");
  toast("Riwayat JSON diekspor.");
});
els.exportCsvButton.addEventListener("click", () => {
  download("arsipin-ig-riwayat.csv", historyToCsv(history), "text/csv");
  toast("Riwayat CSV diekspor.");
});
els.importButton.addEventListener("click", () => els.importFile.click());
els.importFile.addEventListener("change", async () => {
  const file = els.importFile.files?.[0];
  els.importFile.value = "";
  if (!file) return;
  const result = importHistoryJson(await file.text());
  if (!result.ok) { toast(result.message); return; }
  history = mergeHistory(history, result.items.map((item) => ({ ...item, source: item.source === "sample" ? "sample" : "import" })));
  saveHistory(); renderHistory();
  toast(`${result.items.length} riwayat diimpor${result.skipped ? `, ${result.skipped} dilewati` : ""}.`);
});
els.clearHistoryButton.addEventListener("click", () => {
  if (!history.length) { toast("Riwayat sudah kosong."); return; }
  if (!window.confirm("Hapus semua riwayat lokal Arsipin IG di perangkat ini?")) return;
  history = []; saveHistory(); renderHistory(); toast("Semua riwayat lokal dihapus.");
});

for (const [element, key] of [
  [els.themeSetting, "theme"], [els.animationSetting, "animation"],
  [els.portraitSizeSetting, "portraitSize"], [els.landscapeSizeSetting, "landscapeSize"],
]) {
  element.addEventListener("change", () => { settings[key] = element.value; applySettings(); });
}
window.addEventListener("orientationchange", applySettings);
window.matchMedia("(orientation: landscape)").addEventListener?.("change", applySettings);

document.addEventListener("paste", (event) => {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
  const text = event.clipboardData?.getData("text") ?? "";
  const parsed = parseProfileInput(text);
  if (!parsed.ok) return;
  event.preventDefault();
  els.profileInput.value = text.trim();
  validateProfileInput();
  els.profileInput.focus();
  toast("Link akun dikenali.");
});

if (native) {
  els.platformLabel.textContent = "APK CEK PENUH";
  els.webNotice.innerHTML = `${icon("check")}<p><strong>Mode APK aktif.</strong> Cek penuh memakai satu request halaman profil publik tanpa login, cookie, email, password, atau token. Akun private hanya ditampilkan statusnya.</p>`;
}

applySettings();
renderEmpty();
renderHistory();

if (!native && "serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
