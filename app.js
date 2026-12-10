import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import QRCode from "https://esm.sh/qrcode@1.5.4";
import { TEMPLATES, imageToTemplate, drawThumb, createGuide } from "./templates.js?v=8";

const SUPABASE_URL = "https://nnbpbsiuhldvsricclax.supabase.co";
const SUPABASE_KEY = "sb_publishable_eVDMoqywEWnvtSTn13SHkg_LeREQUsV";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const SIZE = 64;
const COOLDOWN_MS = 3000;
const PALETTE = ["#0b0b0f","#f4f1ea","#ff4d2e","#ffb020","#ffe14d","#3ecf8e","#1f9d6b","#2ec4ff",
                 "#3a5bff","#8b5cf6","#ff5fa2","#7a4a2a","#9aa0a6","#1e293b","#fca5a5","#a7f3d0"];

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const ctx = canvas.getContext("2d");
const board = $("board");
const cursor = $("cursor");

// ---------- identidad local ----------
let clientId = localStorage.getItem("lv_client");
if (!clientId) { clientId = crypto.randomUUID(); localStorage.setItem("lv_client", clientId); }
// ---------- entrada con nombre ----------
let myName = localStorage.getItem("lv_name") || "";
const gate = $("gate"), gateName = $("gateName");
const nameInput = { get value() { return myName; } };

function renderMe() {
  $("meName").textContent = myName || "—";
  $("meAvatar").textContent = (myName[0] || "?").toUpperCase();
}
function openGate() {
  gateName.value = myName;
  gateBtn.disabled = !validateName(myName)[0];
  gateError.textContent = "";
  gate.hidden = false;
  document.body.classList.add("gated");
  setTimeout(() => gateName.focus(), 50);
}
function validateName(raw) {
  const n = raw.replace(/\s+/g, " ").trim();
  if (n.length < 2) return [null, "Escribe al menos 2 caracteres"];
  if (n.length > 20) return [null, "Máximo 20 caracteres"];
  if (n.toLowerCase() === "anon") return [null, "Elige un nombre de verdad 🙂"];
  return [n, ""];
}
const gateBtn = $("gateBtn"), gateError = $("gateError");
gateName.addEventListener("input", () => {
  const [ok] = validateName(gateName.value);
  gateBtn.disabled = !ok;
  gateError.textContent = "";
  gateName.classList.remove("invalid");
});
$("gateForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const [n, err] = validateName(gateName.value);
  if (!n) {
    gateError.textContent = err;
    gateName.classList.remove("invalid"); void gateName.offsetWidth;
    gateName.classList.add("invalid");
    gateName.focus();
    return;
  }
  myName = n;
  localStorage.setItem("lv_name", n);
  renderMe();
  gate.hidden = true;
  document.body.classList.remove("gated");
  toast(`¡Hola, ${n}! Toca el lienzo para pintar`);
  if (typeof channel !== "undefined") channel.track({ at: Date.now(), name: n });
});
$("changeName").addEventListener("click", openGate);
if (myName && !validateName(myName)[0]) { myName = ""; localStorage.removeItem("lv_name"); }
renderMe();
if (!myName && !new URLSearchParams(location.search).has("tv")) openGate();

// ---------- estado del lienzo ----------
const grid = new Map(); // "x,y" -> {color, painter}
ctx.fillStyle = "#f4f1ea";
ctx.fillRect(0, 0, SIZE, SIZE);

function drawPixel(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
}

function flash(x, y, color) {
  const el = document.createElement("div");
  el.className = "flash";
  el.style.left = `${(x / SIZE) * 100}%`;
  el.style.top = `${(y / SIZE) * 100}%`;
  el.style.background = color;
  el.style.color = color;
  board.appendChild(el);
  el.addEventListener("animationend", () => el.remove());
}

let tpl = null; // guía de plantilla (se crea más abajo)
function applyPixel(p, animate) {
  grid.set(`${p.x},${p.y}`, { color: p.color, painter: p.painter });
  drawPixel(p.x, p.y, p.color);
  if (animate) flash(p.x, p.y, p.color);
  tpl?.render();
}

async function loadBoard() {
  for (let from = 0; from < SIZE * SIZE; from += 1000) {
    const { data, error } = await supabase
      .from("pixels").select("x,y,color,painter")
      .range(from, from + 999);
    if (error) { toast("Error cargando el lienzo"); console.error(error); return; }
    data.forEach((p) => applyPixel(p, false));
    if (data.length < 1000) break;
  }
  const { data: s } = await supabase.from("stats").select("placements").single();
  if (s) setPlacements(s.placements);
}

// ---------- contador animado ----------
let shownPlacements = 0;
function setPlacements(n) {
  const start = shownPlacements, delta = n - start, t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 400);
    shownPlacements = Math.round(start + delta * k);
    $("placements").textContent = shownPlacements.toLocaleString("es");
    $("bigPlacements").textContent = shownPlacements.toLocaleString("es");
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- paleta ----------
let currentColor = localStorage.getItem("lv_color") || PALETTE[5];
const paletteEl = $("palette");
PALETTE.forEach((c, i) => {
  const b = document.createElement("button");
  b.className = "swatch";
  b.style.background = c;
  b.title = `${c} (tecla ${(i + 1) % 10})`;
  b.setAttribute("aria-pressed", String(c === currentColor));
  b.addEventListener("click", () => selectColor(c));
  paletteEl.appendChild(b);
});
function selectColor(c) {
  currentColor = c;
  localStorage.setItem("lv_color", c);
  [...paletteEl.children].forEach((b, i) => b.setAttribute("aria-pressed", String(PALETTE[i] === c)));
}
window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  const n = parseInt(e.key, 10);
  if (!Number.isNaN(n)) selectColor(PALETTE[(n + 9) % 10]);
});

// ---------- cooldown ----------
let readyAt = 0;
const cdEl = $("cooldown"), bar = $("bar"), cdText = $("cdText");
function tickCooldown() {
  const left = readyAt - Date.now();
  if (left > 0) {
    cdEl.classList.add("waiting");
    bar.style.transform = `scaleX(${1 - left / COOLDOWN_MS})`;
    cdText.textContent = `Recargando… ${(left / 1000).toFixed(1)}s`;
    requestAnimationFrame(tickCooldown);
  } else {
    cdEl.classList.remove("waiting");
    bar.style.transform = "scaleX(1)";
    cdText.textContent = "¡Listo para pintar!";
  }
}

// ---------- interacción ----------
function cellFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - r.left) / r.width) * SIZE);
  const y = Math.floor(((e.clientY - r.top) / r.height) * SIZE);
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return null;
  return { x, y };
}

canvas.addEventListener("pointermove", (e) => {
  const c = cellFromEvent(e);
  if (!c) return;
  cursor.style.left = `${(c.x / SIZE) * 100}%`;
  cursor.style.top = `${(c.y / SIZE) * 100}%`;
  tpl?.handleMove(c);
  const guideColor = tpl && !tpl.moving && $("tplAuto").checked ? tpl.colorAt(c.x, c.y) : null;
  cursor.style.background = guideColor || currentColor;
  const info = grid.get(`${c.x},${c.y}`);
  $("hoverInfo").textContent = tpl?.moving
    ? "Haz clic para colocar la plantilla"
    : `(${c.x}, ${c.y})` + (info ? ` · pintado por ${info.painter}` : " · vacío");
});

canvas.addEventListener("click", async (e) => {
  const c = cellFromEvent(e);
  if (!c) return;
  if (tpl?.handleClick(c)) { toast("Plantilla colocada · ¡a calcar!"); return; }
  if (!myName) { openGate(); return; }
  if (Date.now() < readyAt) { toast("Espera a que se recargue tu pincel"); return; }

  const guideColor = tpl && $("tplAuto").checked ? tpl.colorAt(c.x, c.y) : null;
  if (guideColor && guideColor !== currentColor) selectColor(guideColor);
  const color = guideColor || currentColor;

  const prev = grid.get(`${c.x},${c.y}`);
  const name = nameInput.value.trim() || "anon";
  applyPixel({ x: c.x, y: c.y, color, painter: name }, true); // optimista
  readyAt = Date.now() + COOLDOWN_MS;
  tickCooldown();

  const { data, error } = await supabase.rpc("paint_pixel", {
    p_x: c.x, p_y: c.y, p_color: color, p_client: clientId, p_name: name,
  });
  if (error || !data?.ok) {
    if (prev) applyPixel({ x: c.x, y: c.y, ...prev }, false);
    else { grid.delete(`${c.x},${c.y}`); drawPixel(c.x, c.y, "#f4f1ea"); }
    if (data?.wait_ms) { readyAt = Date.now() + data.wait_ms; tickCooldown(); }
    if (data?.error === "nombre") { toast("Necesitas un nombre para pintar"); openGate(); return; }
    toast(data?.error === "espera" ? "Demasiado rápido 😅" : "No se pudo pintar");
  }
});

// ---------- feed ----------
const feed = $("feed");
function addFeed(p) {
  const li = document.createElement("li");
  li.innerHTML = `<i></i><b></b><span></span>`;
  li.querySelector("i").style.background = p.color;
  li.querySelector("b").textContent = p.painter;
  li.querySelector("span").textContent = `→ (${p.x}, ${p.y})`;
  feed.prepend(li);
  while (feed.children.length > 12) feed.lastChild.remove();
}

// ---------- cursores en vivo (Realtime Broadcast) ----------
const peers = new Map(); // id -> {el, timer}
function showPeer({ id, x, y, color, name }) {
  if (!id || id === clientId) return;
  let peer = peers.get(id);
  if (!peer) {
    const el = document.createElement("div");
    el.className = "peer";
    el.innerHTML = `<svg viewBox="0 0 16 16" width="18" height="18"><path d="M1 1l5.5 14 2-6 6-2z"/></svg><span></span>`;
    board.appendChild(el);
    peer = { el, timer: 0 };
    peers.set(id, peer);
  }
  peer.el.style.left = `${x * 100}%`;
  peer.el.style.top = `${y * 100}%`;
  peer.el.style.setProperty("--c", color);
  peer.el.querySelector("span").textContent = name;
  peer.el.classList.add("on");
  peer.el.classList.remove("idle");
  clearTimeout(peer.timer);
  peer.timer = setTimeout(() => peer.el.classList.add("idle"), 4000);
}
function idlePeer(id) {
  const peer = peers.get(id);
  if (peer) { clearTimeout(peer.timer); peer.el.classList.add("idle"); }
}
function removePeer(id) {
  const peer = peers.get(id);
  if (!peer) return;
  clearTimeout(peer.timer);
  peer.el.remove();
  peers.delete(id);
}

let lastSent = 0, pending = null, sendTimer = 0;
function sendCursor(e) {
  const r = canvas.getBoundingClientRect();
  pending = {
    id: clientId,
    x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
    y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    color: currentColor,
    name: nameInput.value.trim() || "anon",
  };
  const wait = 50 - (performance.now() - lastSent);
  if (wait <= 0) flushCursor();
  else if (!sendTimer) sendTimer = setTimeout(flushCursor, wait);
}
function flushCursor() {
  sendTimer = 0;
  if (!pending) return;
  lastSent = performance.now();
  channel.send({ type: "broadcast", event: "cursor", payload: pending });
  pending = null;
}
canvas.addEventListener("pointermove", sendCursor);
canvas.addEventListener("pointerleave", () =>
  channel.send({ type: "broadcast", event: "cursor-leave", payload: { id: clientId } }));

// ---------- quién está pintando (Presence) ----------
const whoEl = $("who");
const lastPaintBy = new Map(); // nombre -> {color, at}
function renderWho(state = channel.presenceState()) {
  const names = new Map();
  for (const [id, metas] of Object.entries(state)) {
    const n = metas[0]?.name;
    if (n) names.set(id, n);
  }
  $("whoCount").textContent = names.size;
  const list = [...names.entries()].sort((a, b) =>
    (lastPaintBy.get(b[1])?.at || 0) - (lastPaintBy.get(a[1])?.at || 0));
  whoEl.replaceChildren(...list.map(([id, n]) => {
    const li = document.createElement("li");
    const recent = lastPaintBy.get(n);
    if (recent && Date.now() - recent.at < 5000) li.classList.add("active");
    if (id === clientId) li.classList.add("me-chip");
    li.style.setProperty("--c", recent?.color || "#9aa0a6");
    li.innerHTML = "<i></i><span></span>";
    li.querySelector("span").textContent = id === clientId ? `${n} (tú)` : n;
    return li;
  }));
  if (!list.length) whoEl.innerHTML = `<li class="empty">Nadie ha entrado aún</li>`;
}
function markPainter(name, color) {
  lastPaintBy.set(name, { color, at: Date.now() });
  renderWho();
}
setInterval(() => renderWho(), 2000);

// ---------- realtime ----------
const channel = supabase.channel("lienzo", { config: { presence: { key: clientId } } });
channel
  .on("postgres_changes", { event: "*", schema: "public", table: "pixels" }, ({ new: p }) => {
    if (!p) return;
    const cur = grid.get(`${p.x},${p.y}`);
    const same = cur && cur.color === p.color && cur.painter === p.painter;
    if (!same) applyPixel(p, true);
    addFeed(p);
    markPainter(p.painter, p.color);
  })
  .on("postgres_changes", { event: "UPDATE", schema: "public", table: "stats" }, ({ new: s }) => {
    if (s) setPlacements(s.placements);
  })
  .on("broadcast", { event: "cursor" }, ({ payload }) => showPeer(payload))
  .on("broadcast", { event: "cursor-leave" }, ({ payload }) => idlePeer(payload.id))
  .on("presence", { event: "sync" }, () => {
    const state = channel.presenceState();
    $("online").textContent = Object.keys(state).length;
    $("bigOnline").textContent = Object.keys(state).length;
    $("gateOnline").textContent = Object.keys(state).length;
    for (const id of peers.keys()) if (!state[id]) removePeer(id);
    renderWho(state);
  })
  .subscribe(async (status) => {
    if (status === "SUBSCRIBED") await channel.track({ at: Date.now(), name: myName });
  });

// ---------- QR / proyector ----------
const shareUrl = location.origin + location.pathname;
$("url").textContent = shareUrl.replace(/^https?:\/\//, "");
QRCode.toDataURL(shareUrl, { margin: 0, width: 512, color: { dark: "#0b0b0f", light: "#f4f1ea" } })
  .then((src) => ($("qr").src = src));

const tvBtn = $("tvBtn");
function setTv(on) {
  document.body.classList.toggle("tv", on);
  tvBtn.textContent = on ? "✎ Pintar" : "⛶ Proyector";
}
if (new URLSearchParams(location.search).has("tv")) setTv(true);
tvBtn.addEventListener("click", () => setTv(!document.body.classList.contains("tv")));

// ---------- plantillas para calcar ----------
tpl = createGuide({
  guide: $("guide"), grid, size: SIZE, emptyColor: "#f4f1ea",
  onProgress(done, total, moving) {
    $("tplControls").hidden = total === 0 && !tpl?.active;
    $("tplStatus").textContent = moving
      ? "Mueve el ratón y haz clic en el lienzo para colocarla"
      : total && done === total ? `¡Completada! ${done} / ${total} 🎉` : `${done} / ${total} píxeles calcados`;
    $("tplBar").style.transform = `scaleX(${total ? done / total : 0})`;
    $("tplMove").classList.toggle("on", moving);
  },
});
const tplList = $("tplList");
function selectTemplate(t, btn) {
  [...tplList.children].forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
  tpl.set(t);
  $("tplControls").hidden = false;
  if (t) toast(`Plantilla «${t.name}»: haz clic en el lienzo para colocarla`);
}
function addTemplateButton(t, prepend = false) {
  const b = document.createElement("button");
  b.className = "tpl-item";
  b.title = t.name;
  b.setAttribute("aria-pressed", "false");
  b.append(drawThumb(t));
  const label = document.createElement("span");
  label.textContent = t.name;
  b.append(label);
  b.addEventListener("click", () => selectTemplate(t, b));
  prepend ? tplList.prepend(b) : tplList.append(b);
  return b;
}
TEMPLATES.forEach((t) => addTemplateButton(t));

$("tplMove").addEventListener("click", () => tpl.startMove());
$("tplClear").addEventListener("click", () => {
  [...tplList.children].forEach((b) => b.setAttribute("aria-pressed", "false"));
  tpl.set(null);
  $("tplControls").hidden = true;
});
$("tplFile").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) { toast("Elige un archivo de imagen"); return; }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const t = imageToTemplate(img, parseInt($("tplSize").value, 10), PALETTE);
    if (!t.cells.some(Boolean)) { toast("La imagen quedó vacía; prueba otra"); return; }
    tplList.querySelector(".tpl-item.custom")?.remove();
    const b = addTemplateButton(t, true);
    b.classList.add("custom");
    selectTemplate(t, b);
  } catch {
    toast("No se pudo leer la imagen");
  } finally {
    URL.revokeObjectURL(url);
  }
});

// ---------- lienzo en grande ----------
const bigBtn = $("bigBtn");
function setBig(on) {
  document.body.classList.toggle("big", on);
  bigBtn.textContent = on ? "✕ Salir" : "⤢ Ver en grande";
  const fs = document.fullscreenElement;
  if (on && !fs && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else if (!on && fs) {
    document.exitFullscreen().catch(() => {});
  }
}
bigBtn.addEventListener("click", (e) => { e.stopPropagation(); setBig(!document.body.classList.contains("big")); });
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && document.body.classList.contains("big")) setBig(false);
});
window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if (e.key === "Escape" && document.body.classList.contains("big")) setBig(false);
  if (e.key.toLowerCase() === "f") setBig(!document.body.classList.contains("big"));
});
if (new URLSearchParams(location.search).has("big")) setBig(true);

// ---------- toast ----------
let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
}

loadBoard();
