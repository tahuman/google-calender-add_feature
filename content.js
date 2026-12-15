// 土日祝カラー for Googleカレンダー
// Googleカレンダーの日付セルには data-datekey という属性が付いていて、
// (年-1970)<<9 | 月<<5 | 日 という形で日付が埋め込まれています。
// それを読み取って曜日・祝日を判定し、クラスを付けて色を付けます。

(() => {
  const DEFAULTS = {
    satColor: "#669df6", // 薄めの青
    sunColor: "#ee675c", // 薄めの赤
    holColor: "#ee675c",
    dayColor: "#9aa0a6", // 平日の背景（灰色）
    todayColor: "#fbbc04", // 当日の背景（黄色）
    colorNumbers: true, // 日付の数字に色
    colorWeekdays: true, // 曜日（土・日など）の文字に色
    colorBackground: true, // 背景に色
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

  function isToday(el) {
    const d = decodeDateKey(el.getAttribute("data-datekey"));
    const t = new Date();
    return !!d && d.year === t.getFullYear() && d.month === t.getMonth() + 1 && d.day === t.getDate();
  }

  function classify(el) {
    const d = decodeDateKey(el.getAttribute("data-datekey"));
    if (!d) return null;
    const iso = `${d.year}-${pad(d.month)}-${pad(d.day)}`;
    if (settings.useHolidays && holidays[iso]) return "gcw-hol";
    const dow = new Date(d.year, d.month - 1, d.day).getDay();
    if (dow === 0) return "gcw-sun";
    if (dow === 6) return "gcw-sat";
    return "gcw-day";
  }

  // ---------- 色付け ----------
  const CLASSES = ["gcw-sat", "gcw-sun", "gcw-hol", "gcw-day"];

  function setClass(el, cls, classes) {
    for (const c of classes) {
      if (c !== cls && el.classList.contains(c)) el.classList.remove(c);
    }
    if (cls && !el.classList.contains(cls)) el.classList.add(cls);
  }

  // ---------- 曜日の見出し ----------
  // 月表示の「日 月 火 …」や、週表示の列見出しにある曜日名に色を付ける。
  // 見出しに日付があればそれで判定（祝日も分かる）、なければ曜日名の文字で判定する。
  const WD_CLASSES = ["gcw-wd-sat", "gcw-wd-sun", "gcw-wd-hol"];
  const WEEKDAY_RE = /^[(（]?([日月火水木金土](曜日?)?|(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?)[)）]?$/i;
  const SUN_RE = /^[(（]?(日(曜日?)?|sun(day)?\.?)[)）]?$/i;
  const SAT_RE = /^[(（]?(土(曜日?)?|sat(urday)?\.?)[)）]?$/i;

  function weekdayClass(text, dateCls, hasDate) {
    const t = text.trim();
    if (!WEEKDAY_RE.test(t)) return null;
    if (hasDate) return dateCls === "gcw-day" ? null : dateCls;
    if (SUN_RE.test(t)) return "gcw-sun";
    if (SAT_RE.test(t)) return "gcw-sat";
    return null;
  }

  function paintWeekdays() {
    document.querySelectorAll('[role="columnheader"]').forEach((header) => {
      const dk = header.closest("[data-datekey]") || header.querySelector("[data-datekey]");
      // 当日は style.css で黒の太字にするので、ここでは色を付けない
      const dateCls = dk && !isToday(dk) ? classify(dk) : null;
      for (const el of [header, ...header.querySelectorAll("*")]) {
        if (el.childElementCount > 0) continue; // 文字を直接持つ要素だけ
        const cls = weekdayClass(el.textContent, dateCls, !!dk);
        setClass(el, cls && cls.replace("gcw-", "gcw-wd-"), WD_CLASSES);
      }
    });
  }

  function paint() {
    document.querySelectorAll("[data-datekey]").forEach((el) => {
      setClass(el, classify(el), CLASSES);
      el.classList.toggle("gcw-today", isToday(el));
    });
    paintWeekdays();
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
    document.documentElement.classList.toggle("gcw-no-weekday", !settings.colorWeekdays);
    for (const [key, hex] of [
      ["sat", settings.satColor],
      ["sun", settings.sunColor],
      ["hol", settings.holColor],
      ["day", settings.dayColor],
      ["today", settings.todayColor],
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

    // 日付が変わったときに「当日」を付け替える
    setInterval(schedulePaint, 60 * 1000);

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
