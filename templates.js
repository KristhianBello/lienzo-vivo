// Plantillas para calcar: guía semitransparente sobre el lienzo.
// Todos los dibujos son originales, hechos para Lienzo Vivo.

const KEY = {
  k: "#0b0b0f", w: "#f4f1ea", r: "#ff4d2e", o: "#ffb020", y: "#ffe14d",
  g: "#3ecf8e", G: "#1f9d6b", c: "#2ec4ff", b: "#3a5bff", p: "#8b5cf6",
  m: "#ff5fa2", n: "#7a4a2a", s: "#9aa0a6", d: "#1e293b", P: "#fca5a5", M: "#a7f3d0",
};

const ART = {
  "Corazón": [
    ".kk...kk.",
    "kmmk.kmmk",
    "kmwmkmmmk",
    "kmmmmmmmk",
    ".kmmmmmk.",
    "..kmmmk..",
    "...kmk...",
    "....k....",
  ],
  "Cohete": [
    "....k....",
    "...krk...",
    "..kwwwk..",
    "..kwcwk..",
    "..kwwwk..",
    "..kwcwk..",
    "..kwwwk..",
    ".kkwwwkk.",
    "krkwwwkrk",
    "krkkkkkrk",
    "kk.kok.kk",
    "...oyo...",
    "....y....",
  ],
  "Gato": [
    "k.......k",
    "kk.....kk",
    "kokkkkkok",
    "koooooook",
    "kokoookok",
    "koooooook",
    "kooomoook",
    ".koooook.",
    "..kkkkk..",
  ],
  "Flor": [
    "...mmm...",
    "..mmymm..",
    "...mmm...",
    "....G....",
    "..ggG....",
    "....G.gg.",
    "....G....",
    ".rrrrrrr.",
    ".rrrrrrr.",
    "..rrrrr..",
    "..rrrrr..",
  ],
  "Hongo": [
    "...kkkkk...",
    "..kpypppk..",
    ".kpppppypk.",
    "kpypppppppk",
    "kpppppyyppk",
    "kkkkkkkkkkk",
    "...kwwwk...",
    "...kwkwk...",
    "...kwwwk...",
    "...kkkkk...",
  ],
  "Estrella": [
    "....k....",
    "...kyk...",
    "kkkyyykkk",
    ".kyyyyyk.",
    "..kyyyk..",
    ".kyykyyk.",
    ".kyk.kyk.",
    ".kk...kk.",
  ],
  "Café": [
    "..w.w.....",
    "...w.w....",
    ".kkkkkkk..",
    ".kwwwwwkkk",
    ".knnnnnk.k",
    ".knnnnnkkk",
    ".knnnnnk..",
    "..kkkkk...",
    "kkkkkkkkk.",
  ],
  "Cactus": [
    "....g....",
    "...gGg...",
    ".g.gGg...",
    ".g.gGg.g.",
    ".gggGg.g.",
    "...gGggg.",
    "...gGg...",
    "...gGg...",
    ".rrrrrrr.",
    "..rrrrr..",
    "..rrrrr..",
  ],
  "Carita": [
    "..kkkkk..",
    ".kyyyyyk.",
    "kykyyykyk",
    "kyyyyyyyk",
    "kymyyymyk",
    "kykyyykyk",
    "kyykkkyyk",
    ".kyyyyyk.",
    "..kkkkk..",
  ],
};

function fromRows(name, rows) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const cells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push(KEY[rows[y][x]] || null);
  return { name, w, h, cells };
}

function boltTemplate() {
  const filas = [[7,8],[6,8],[5,8],[4,8],[3,8],[2,8],[1,11],[1,11],[3,9],[3,8],[3,7],[3,6],[3,5],[3,4]];
  const w = 14, h = 16, cells = Array(w * h).fill(null);
  const inShape = (x, y) => y >= 1 && y <= 14 && filas[y - 1] && x - 1 >= filas[y - 1][0] && x - 1 <= filas[y - 1][1];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (inShape(x, y)) {
      const dx = x - 1, dy = y - 1, [, x1] = filas[dy];
      const dark = (dx === 8 && dy <= 5) || (dy === 7 && dx >= 8) || (dx === x1 && dy >= 8);
      cells[y * w + x] = dark ? KEY.G : KEY.g;
    } else if ([[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => inShape(x + a, y + b))) {
      cells[y * w + x] = KEY.k;
    }
  }
  return { name: "Rayo", w, h, cells };
}

export const TEMPLATES = [boltTemplate(), ...Object.entries(ART).map(([n, r]) => fromRows(n, r))];

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function imageToTemplate(img, size, palette, removeLight = true) {
  const ratio = img.width / img.height;
  const w = ratio >= 1 ? size : Math.max(1, Math.round(size * ratio));
  const h = ratio >= 1 ? Math.max(1, Math.round(size / ratio)) : size;
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  cx.imageSmoothingQuality = "high";
  cx.drawImage(img, 0, 0, w, h);
  const data = cx.getImageData(0, 0, w, h).data;
  const pal = palette.map((c) => [c, hexToRgb(c)]);
  const cells = [];
  for (let i = 0; i < w * h; i++) {
    const [r, g, b, a] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]];
    if (a < 128 || (removeLight && r > 232 && g > 232 && b > 232)) { cells.push(null); continue; }
    let best = null, bd = Infinity;
    for (const [hex, [pr, pg, pb]] of pal) {
      // distancia ponderada (aprox. percepción humana)
      const d = 2 * (r - pr) ** 2 + 4 * (g - pg) ** 2 + 3 * (b - pb) ** 2;
      if (d < bd) { bd = d; best = hex; }
    }
    cells.push(best === "#f4f1ea" ? null : best);
  }
  return { name: "Tu imagen", w, h, cells };
}

export function drawThumb(t, px = 4) {
  const cv = document.createElement("canvas");
  cv.width = t.w; cv.height = t.h;
  const cx = cv.getContext("2d");
  t.cells.forEach((c, i) => { if (c) { cx.fillStyle = c; cx.fillRect(i % t.w, Math.floor(i / t.w), 1, 1); } });
  return cv;
}

// Capa de guía + lógica de colocación
export function createGuide({ guide, grid, size, emptyColor, onProgress }) {
  const gx = guide.getContext("2d");
  const cell = guide.width / size;
  let tpl = null, ox = 0, oy = 0, moving = false, raf = 0;

  const at = (x, y) => {
    if (!tpl) return null;
    const tx = x - ox, ty = y - oy;
    if (tx < 0 || ty < 0 || tx >= tpl.w || ty >= tpl.h) return null;
    return tpl.cells[ty * tpl.w + tx];
  };

  function draw() {
    raf = 0;
    gx.clearRect(0, 0, guide.width, guide.height);
    if (!tpl) return;
    let total = 0, done = 0;
    for (let ty = 0; ty < tpl.h; ty++) for (let tx = 0; tx < tpl.w; tx++) {
      const c = tpl.cells[ty * tpl.w + tx];
      const x = ox + tx, y = oy + ty;
      if (!c || x < 0 || y < 0 || x >= size || y >= size) continue;
      total++;
      const cur = grid.get(`${x},${y}`)?.color || emptyColor;
      if (cur === c) { done++; continue; }
      gx.globalAlpha = 0.38;
      gx.fillStyle = c;
      gx.fillRect(x * cell, y * cell, cell, cell);
      gx.globalAlpha = 1;
      const inset = cell * 0.3;
      gx.fillRect(x * cell + inset, y * cell + inset, cell - inset * 2, cell - inset * 2);
    }
    // marco de la plantilla
    gx.setLineDash([cell * 0.6, cell * 0.4]);
    gx.lineWidth = Math.max(1, cell * 0.18);
    gx.strokeStyle = moving ? "#ff4d2e" : "rgba(11,11,15,.55)";
    gx.strokeRect(ox * cell, oy * cell, tpl.w * cell, tpl.h * cell);
    gx.setLineDash([]);
    onProgress?.(done, total, moving);
  }
  const render = () => { if (!raf) raf = requestAnimationFrame(draw); };

  function centerOn(x, y) {
    ox = Math.round(x - tpl.w / 2);
    oy = Math.round(y - tpl.h / 2);
    ox = Math.max(-tpl.w + 1, Math.min(size - 1, ox));
    oy = Math.max(-tpl.h + 1, Math.min(size - 1, oy));
    render();
  }

  return {
    set(t, at) {
      tpl = t;
      if (t) {
        if (at) { ox = at.x; oy = at.y; } else centerOn(size / 2, size / 2);
        moving = true;
      } else moving = false;
      render();
      if (!t) onProgress?.(0, 0, false);
    },
    get active() { return !!tpl; },
    get moving() { return moving; },
    startMove() { if (tpl) { moving = true; render(); } },
    colorAt: at,
    // true si el clic se usó para colocar la plantilla
    handleClick(c) {
      if (!tpl || !moving) return false;
      centerOn(c.x, c.y);
      moving = false;
      render();
      return true;
    },
    handleMove(c) { if (tpl && moving) centerOn(c.x, c.y); },
    render,
  };
}
