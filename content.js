// 土日祝カラー for Googleカレンダー
// Googleカレンダーの日付セルには data-datekey という属性が付いていて、
// (年-1970)<<9 | 月<<5 | 日 という形で日付が埋め込まれています。
// それを読み取って曜日・祝日を判定し、クラスを付けて色を付けます。

(() => {
  const DEFAULTS = {
    satColor: "#1a73e8",
    sunColor: "#d93025",
    holColor: "#d93025",
    colorNumbers: true, // 日付の数字に色
    colorBackground: false, // 背景に色
    opacity: 12, // 背景の濃さ %
    useHolidays: true,
  };
  const HOLIDAY_URL = "https://holidays-jp.github.io/api/v1/date.json";
  const HOLIDAY_TTL = 24 * 60 * 60 * 1000; // 1日

  let holidays = {}; // { "2026-01-01": "元日", ... }
  let settings = { ...DEFAULTS };

  // ---------- 日付の判定 ----------
  function decodeDateKey(key) {
    const k = parseInt(key, 10);
    if (!Number.isFinite(k)) return null;
    const day = k & 31;
    const month = (k >> 5) & 15;
    const year = (k >> 9) + 1970;
    if (day < 1 || month < 1 || month > 12) return null;
    return { year, month, day };
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function classify(el) {
    const d = decodeDateKey(el.getAttribute("data-datekey"));
    if (!d) return null;
    const iso = `${d.year}-${pad(d.month)}-${pad(d.day)}`;
    if (settings.useHolidays && holidays[iso]) return "gcw-hol";
    const dow = new Date(d.year, d.month - 1, d.day).getDay();
    if (dow === 0) return "gcw-sun";
    if (dow === 6) return "gcw-sat";
    return null;
  }

  // ---------- 色付け ----------
  const CLASSES = ["gcw-sat", "gcw-sun", "gcw-hol"];

  function paint() {
    document.querySelectorAll("[data-datekey]").forEach((el) => {
      const cls = classify(el);
      for (const c of CLASSES) {
        if (c !== cls && el.classList.contains(c)) el.classList.remove(c);
      }
      if (cls && !el.classList.contains(cls)) el.classList.add(cls);
    });
  }

  let scheduled = false;
  function schedulePaint() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      paint();
    });
  }

  // ---------- 設定の反映 ----------
  function hexToRgba(hex, opacityPct) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!m) return hex;
    const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16));
    return `rgba(${r}, ${g}, ${b}, ${opacityPct / 100})`;
  }

  function applyColors() {
    const root = document.documentElement.style;
    document.documentElement.classList.toggle("gcw-no-text", !settings.colorNumbers);
    for (const [key, hex] of [
      ["sat", settings.satColor],
      ["sun", settings.sunColor],
      ["hol", settings.holColor],
    ]) {
      root.setProperty(`--gcw-${key}-text`, hex);
      root.setProperty(
        `--gcw-${key}-bg`,
        settings.colorBackground ? hexToRgba(hex, settings.opacity) : "transparent"
      );
    }
  }

  async function loadSettings() {
    try {
      settings = { ...DEFAULTS, ...(await chrome.storage.sync.get(DEFAULTS)) };
    } catch (e) {
      settings = { ...DEFAULTS };
    }
    applyColors();
  }

  // ---------- 祝日データ ----------
  async function loadHolidays() {
    try {
      const cached = await chrome.storage.local.get(["holidays", "holidaysAt"]);
      if (cached.holidays && Date.now() - (cached.holidaysAt || 0) < HOLIDAY_TTL) {
        holidays = cached.holidays;
        return;
      }
      const res = await fetch(HOLIDAY_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      holidays = await res.json();
      await chrome.storage.local.set({ holidays, holidaysAt: Date.now() });
    } catch (e) {
      // 取得に失敗しても、キャッシュがあればそれを使い、なければ土日だけ色付けする
      const cached = await chrome.storage.local.get("holidays").catch(() => ({}));
      holidays = cached.holidays || {};
      console.warn("[土日祝カラー] 祝日データを取得できませんでした:", e);
    }
  }

  // ---------- 起動 ----------
  async function init() {
    await loadSettings();
    paint();
    await loadHolidays();
    paint();

    // 表示切り替え（週/月/日、前後移動）で DOM が作り直されるので監視する
    new MutationObserver(schedulePaint).observe(document.body, {
      childList: true,
      subtree: true,
    });

    // 設定画面で変更されたら即反映
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync") return;
      for (const [k, { newValue }] of Object.entries(changes)) settings[k] = newValue;
      applyColors();
      paint();
    });
  }

  init();
})();
