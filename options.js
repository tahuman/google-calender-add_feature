const DEFAULTS = {
  satColor: "#669df6", // 薄めの青
  sunColor: "#ee675c", // 薄めの赤
  holColor: "#ee675c",
  dayColor: "#9aa0a6", // 平日の背景（灰色）
  todayColor: "#fbbc04", // 当日の背景（黄色）
  colorNumbers: true,
  colorWeekdays: true,
  colorBackground: true,
  opacity: 12,
  useHolidays: true,
};
const IDS = Object.keys(DEFAULTS);

const $ = (id) => document.getElementById(id);

function rgba(hex, pct) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16));
  return `rgba(${r}, ${g}, ${b}, ${pct / 100})`;
}

function paintPreview(el, hex, s, enabled = true) {
  el.style.color = enabled && s.colorNumbers ? hex : "";
  el.style.background = enabled && s.colorBackground ? rgba(hex, s.opacity) : "";
}

function render(s) {
  for (const id of IDS) {
    if (typeof s[id] === "boolean") $(id).checked = s[id];
    else $(id).value = s[id];
  }
  $("opacityVal").textContent = `${s.opacity}%`;
  $("opacity").disabled = !s.colorBackground;
  $("pDay").style.background = s.colorBackground ? rgba(s.dayColor, s.opacity) : "";
  paintPreview($("pSat"), s.satColor, s);
  paintPreview($("pSun"), s.sunColor, s);
  paintPreview($("pHol"), s.holColor, s, s.useHolidays);
  for (const [id, hex, on] of [
    ["wSat", s.satColor, true],
    ["wSun", s.sunColor, true],
    ["wHol", s.holColor, s.useHolidays],
  ]) {
    $(id).style.color = on && s.colorWeekdays ? hex : "";
  }
}

function current() {
  const s = {};
  for (const id of IDS) {
    if (typeof DEFAULTS[id] === "boolean") s[id] = $(id).checked;
    else if (typeof DEFAULTS[id] === "number") s[id] = Number($(id).value);
    else s[id] = $(id).value;
  }
  return s;
}

async function save() {
  const s = current();
  render(s);
  await chrome.storage.sync.set(s);
}

document.addEventListener("DOMContentLoaded", async () => {
  render(await chrome.storage.sync.get(DEFAULTS));
  for (const id of IDS) $(id).addEventListener("input", save);
  $("reset").addEventListener("click", async () => {
    await chrome.storage.sync.set(DEFAULTS);
    render(DEFAULTS);
  });
});
