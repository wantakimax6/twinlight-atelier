// Scene painters for TWINLIGHT ATELIER.
//
// A painting is a list of placed elements; each element is plain data
// ({ kind, x, y, w, h, c, c2, text, flip, lit, seed }) in a logical
// 800x600 scene, and this module knows how to draw every kind as crisp
// vector shapes — shaded, outlined and highlighted, never raster, so the
// panels stay sharp at any display size. The original and the forgery
// render through the exact same painters; the only difference between
// the two panels is the element data the forger mutated.

export const SCENE_W = 800;
export const SCENE_H = 600;

/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

/** Tiny deterministic variation stream from an element's own seed. */
function vary(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
function circ(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}
function ell(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}
function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
function fillStroke(ctx, fill, lineWidth = 2) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,14,38,0.38)';
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}
function glow(ctx, x, y, r, colour) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = g;
  circ(ctx, x, y, r);
  ctx.fill();
}
function shadow(ctx, el, squash = 0.16) {
  ctx.fillStyle = 'rgba(10,8,30,0.28)';
  ell(ctx, el.x, el.y + el.h / 2 - 2, el.w * 0.46, el.h * squash);
  ctx.fill();
}

/* ------------------------------------------------------------------ */
/* Architecture                                                        */
/* ------------------------------------------------------------------ */

function paintBuilding(ctx, el) {
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  const grad = ctx.createLinearGradient(x, y, x + el.w, y);
  grad.addColorStop(0, shade(el.c, 26));
  grad.addColorStop(0.55, el.c);
  grad.addColorStop(1, shade(el.c, -34));
  rr(ctx, x, y, el.w, el.h, 4);
  fillStroke(ctx, grad, 2.5);
  // cornice + plinth
  ctx.fillStyle = shade(el.c, 44);
  ctx.fillRect(x - 3, y - 7, el.w + 6, 10);
  ctx.strokeRect(x - 3, y - 7, el.w + 6, 10);
  ctx.fillStyle = shade(el.c, -46);
  ctx.fillRect(x - 2, y + el.h - 12, el.w + 4, 12);
  // brick courses
  ctx.strokeStyle = 'rgba(20,14,40,0.13)';
  ctx.lineWidth = 1.4;
  const rnd = vary(el.seed);
  for (let by = y + 16; by < y + el.h - 14; by += 15) {
    ctx.beginPath(); ctx.moveTo(x + 3, by); ctx.lineTo(x + el.w - 3, by); ctx.stroke();
    const off = (Math.floor(by / 15) % 2) * 14 + rnd() * 4;
    for (let bx = x + off; bx < x + el.w - 6; bx += 28) {
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 15); ctx.stroke();
    }
  }
  // awning stripes over the ground floor
  const aw = el.w * 0.86, ax = el.x - aw / 2, ay = y + el.h - 58;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? el.c2 : shade(el.c2, 52);
    const sx = ax + (aw / 8) * i;
    poly(ctx, [[sx, ay], [sx + aw / 8, ay], [sx + aw / 8 - 3, ay + 20], [sx + 3, ay + 20]]);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(18,14,38,0.4)';
  ctx.strokeRect(ax, ay, aw, 4);
}

function paintHouse(ctx, el) {
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  const wallY = y + el.h * 0.34;
  const grad = ctx.createLinearGradient(x, wallY, x + el.w, wallY);
  grad.addColorStop(0, shade(el.c, 30));
  grad.addColorStop(1, shade(el.c, -30));
  rr(ctx, x + 6, wallY, el.w - 12, el.h * 0.66, 3);
  fillStroke(ctx, grad, 2.5);
  // pitched roof with tile rows
  poly(ctx, [[x - 6, wallY + 4], [el.x, y], [x + el.w + 6, wallY + 4]]);
  fillStroke(ctx, el.c2, 2.5);
  ctx.strokeStyle = 'rgba(20,14,40,0.28)';
  ctx.lineWidth = 1.6;
  for (let t = 0.22; t < 1; t += 0.2) {
    const ry = y + (wallY - y) * t;
    const spread = (el.w / 2 + 6) * t;
    ctx.beginPath(); ctx.moveTo(el.x - spread, ry); ctx.lineTo(el.x + spread, ry); ctx.stroke();
  }
  // chimney with a curl of smoke
  ctx.fillStyle = shade(el.c, -40);
  ctx.fillRect(x + el.w * 0.68, y + el.h * 0.08, 15, el.h * 0.24);
  ctx.strokeRect(x + el.w * 0.68, y + el.h * 0.08, 15, el.h * 0.24);
  ctx.fillStyle = 'rgba(240,244,255,0.55)';
  circ(ctx, x + el.w * 0.68 + 10, y + el.h * 0.02, 8); ctx.fill();
  circ(ctx, x + el.w * 0.68 + 20, y - el.h * 0.05, 11); ctx.fill();
  // door with a round window
  const dw = el.w * 0.2, dh = el.h * 0.4;
  rr(ctx, el.x - dw / 2, y + el.h - dh, dw, dh, dw / 2);
  fillStroke(ctx, shade(el.c2, -18), 2);
  circ(ctx, el.x, y + el.h - dh + 16, 6);
  fillStroke(ctx, '#ffe9b0', 1.6);
  circ(ctx, el.x + dw / 2 - 6, y + el.h - dh / 2, 2.6);
  ctx.fillStyle = '#f6d488'; ctx.fill();
}

function paintTower(ctx, el) {
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  const grad = ctx.createLinearGradient(x, y, x + el.w, y);
  grad.addColorStop(0, shade(el.c, 34));
  grad.addColorStop(0.5, el.c);
  grad.addColorStop(1, shade(el.c, -40));
  poly(ctx, [[x + 8, y + el.h], [x + 14, y + 26], [x + el.w - 14, y + 26], [x + el.w - 8, y + el.h]]);
  fillStroke(ctx, grad, 2.5);
  // stone bands
  ctx.strokeStyle = 'rgba(20,14,40,0.22)';
  ctx.lineWidth = 2;
  for (let t = 0.18; t < 1; t += 0.16) {
    const by = y + 26 + (el.h - 26) * t;
    ctx.beginPath(); ctx.moveTo(x + 12, by); ctx.lineTo(x + el.w - 12, by); ctx.stroke();
  }
  // conical cap + pennant
  poly(ctx, [[x + 4, y + 30], [el.x, y - 16], [x + el.w - 4, y + 30]]);
  fillStroke(ctx, el.c2, 2.5);
  ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(el.x, y - 16); ctx.lineTo(el.x, y - 38); ctx.stroke();
  const dir = el.flip ? -1 : 1;
  poly(ctx, [[el.x, y - 38], [el.x + 26 * dir, y - 31], [el.x, y - 24]]);
  fillStroke(ctx, el.c2, 1.6);
}

function paintArch(ctx, el) {
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  ctx.lineWidth = Math.max(7, el.w * 0.07);
  ctx.strokeStyle = el.c;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + el.h);
  ctx.lineTo(x + 8, y + el.h * 0.42);
  ctx.quadraticCurveTo(el.x, y - el.h * 0.16, x + el.w - 8, y + el.h * 0.42);
  ctx.lineTo(x + el.w - 8, y + el.h);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = shade(el.c, 46);
  ctx.beginPath();
  ctx.moveTo(x + 14, y + el.h);
  ctx.lineTo(x + 14, y + el.h * 0.44);
  ctx.quadraticCurveTo(el.x, y - el.h * 0.08, x + el.w - 14, y + el.h * 0.44);
  ctx.lineTo(x + el.w - 14, y + el.h);
  ctx.stroke();
  // keystone + hanging lantern
  rr(ctx, el.x - 11, y - 4, 22, 30, 5);
  fillStroke(ctx, el.c2, 2);
  ctx.strokeStyle = 'rgba(30,24,50,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(el.x, y + 26); ctx.lineTo(el.x, y + 52); ctx.stroke();
  if (el.lit) glow(ctx, el.x, y + 66, 46, 'rgba(255,214,130,0.75)');
  rr(ctx, el.x - 10, y + 52, 20, 27, 6);
  fillStroke(ctx, el.lit ? '#ffd98a' : '#3a4266', 2);
}

function paintWindow(ctx, el) {
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  if (el.lit) glow(ctx, el.x, el.y, el.w * 1.15, 'rgba(255,205,110,0.5)');
  rr(ctx, x - 3, y - 3, el.w + 6, el.h + 6, 5);
  fillStroke(ctx, shade(el.c, -52), 2);
  const grad = ctx.createLinearGradient(x, y, x, y + el.h);
  if (el.lit) { grad.addColorStop(0, '#ffeec2'); grad.addColorStop(1, '#f2a94b'); }
  else { grad.addColorStop(0, '#2c3a63'); grad.addColorStop(1, '#141c38'); }
  rr(ctx, x, y, el.w, el.h, 3);
  ctx.fillStyle = grad; ctx.fill();
  // mullions
  ctx.strokeStyle = shade(el.c, -52); ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(el.x, y); ctx.lineTo(el.x, y + el.h);
  ctx.moveTo(x, el.y); ctx.lineTo(x + el.w, el.y);
  ctx.stroke();
  // curtains, gathered to the sides
  ctx.fillStyle = el.c2;
  poly(ctx, [[x, y], [x + el.w * 0.3, y], [x + el.w * 0.14, y + el.h * 0.55], [x, y + el.h * 0.8]]);
  ctx.fill();
  poly(ctx, [[x + el.w, y], [x + el.w * 0.7, y], [x + el.w * 0.86, y + el.h * 0.55], [x + el.w, y + el.h * 0.8]]);
  ctx.fill();
  // sill with flower box
  ctx.fillStyle = shade(el.c, -30);
  ctx.fillRect(x - 5, y + el.h + 3, el.w + 10, 7);
  const rnd = vary(el.seed);
  for (let i = 0; i < 5; i++) {
    const fx = x + 6 + (el.w - 12) * (i / 4);
    circ(ctx, fx, y + el.h + 1, 4.6);
    ctx.fillStyle = ['#ff7d9c', '#ffd166', '#ff5a6e', '#c9a8ff'][Math.floor(rnd() * 4)];
    ctx.fill();
  }
}

function paintLamp(ctx, el) {
  const topY = el.y - el.h / 2;
  shadow(ctx, el, 0.1);
  ctx.strokeStyle = '#232038'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(el.x, el.y + el.h / 2); ctx.lineTo(el.x, topY + 26); ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(el.x, topY + 34);
  ctx.quadraticCurveTo(el.x, topY + 12, el.x + (el.flip ? -20 : 20), topY + 14);
  ctx.stroke();
  const lx = el.x + (el.flip ? -22 : 22), ly = topY + 26;
  if (el.lit) glow(ctx, lx, ly, 58, 'rgba(255,214,130,0.8)');
  poly(ctx, [[lx - 13, ly - 12], [lx + 13, ly - 12], [lx + 9, ly + 14], [lx - 9, ly + 14]]);
  fillStroke(ctx, el.lit ? '#ffe3a1' : '#39426e', 2.2);
  poly(ctx, [[lx - 16, ly - 12], [lx, ly - 24], [lx + 16, ly - 12]]);
  fillStroke(ctx, el.c, 2);
  ctx.fillStyle = '#232038';
  ctx.fillRect(el.x - 11, el.y + el.h / 2 - 7, 22, 7);
}

function paintLantern(ctx, el) {
  ctx.strokeStyle = 'rgba(30,24,50,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(el.x, el.y - el.h / 2 - 26); ctx.lineTo(el.x, el.y - el.h / 2); ctx.stroke();
  if (el.lit) glow(ctx, el.x, el.y, el.w * 1.5, 'rgba(255,205,110,0.65)');
  const grad = ctx.createRadialGradient(el.x - el.w * 0.18, el.y - el.h * 0.2, 4, el.x, el.y, el.w * 0.62);
  grad.addColorStop(0, shade(el.c, 70));
  grad.addColorStop(1, el.c);
  ell(ctx, el.x, el.y, el.w / 2, el.h / 2);
  fillStroke(ctx, grad, 2);
  ctx.strokeStyle = 'rgba(60,30,10,0.35)'; ctx.lineWidth = 1.6;
  for (const t of [-0.62, -0.32, 0, 0.32, 0.62]) {
    ctx.beginPath();
    ctx.ellipse(el.x, el.y, Math.abs(el.w / 2 * Math.cos(t * 1.35)) + 1, el.h / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a2c14';
  ctx.fillRect(el.x - 9, el.y - el.h / 2 - 5, 18, 7);
  ctx.fillRect(el.x - 7, el.y + el.h / 2 - 2, 14, 6);
  ctx.strokeStyle = el.c2; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(el.x, el.y + el.h / 2 + 4); ctx.lineTo(el.x, el.y + el.h / 2 + 18); ctx.stroke();
}

function paintBunting(ctx, el) {
  const x0 = el.x - el.w / 2, x1 = el.x + el.w / 2, y = el.y - el.h / 2;
  ctx.strokeStyle = 'rgba(30,24,50,0.65)'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.quadraticCurveTo(el.x, y + el.h * 0.85, x1, y);
  ctx.stroke();
  const colours = [el.c, el.c2, '#ffd166', '#2fd4c4', '#ff7d9c'];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const px = x0 + el.w * t;
    const py = y + el.h * 0.85 * 2 * t * (1 - t) * 1.0 + 2;
    const idx = el.flip ? n - 1 - i : i;
    poly(ctx, [[px - 11, py], [px + 11, py], [px, py + 24]]);
    fillStroke(ctx, colours[idx % colours.length], 1.5);
  }
}

function paintFlag(ctx, el) {
  const baseY = el.y + el.h / 2;
  ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(el.x, baseY); ctx.lineTo(el.x, el.y - el.h / 2); ctx.stroke();
  circ(ctx, el.x, el.y - el.h / 2 - 4, 5);
  fillStroke(ctx, '#f6d488', 1.6);
  const dir = el.flip ? -1 : 1;
  const fw = el.w, fh = el.h * 0.34, fy = el.y - el.h / 2 + 4;
  ctx.beginPath();
  ctx.moveTo(el.x, fy);
  ctx.quadraticCurveTo(el.x + fw * 0.55 * dir, fy - 7, el.x + fw * dir, fy + 4);
  ctx.quadraticCurveTo(el.x + fw * 0.55 * dir, fy + fh * 0.62, el.x, fy + fh);
  ctx.closePath();
  fillStroke(ctx, el.c, 2);
  circ(ctx, el.x + fw * 0.34 * dir, fy + fh * 0.44, fh * 0.24);
  ctx.fillStyle = el.c2; ctx.fill();
}

/* ------------------------------------------------------------------ */
/* Nature                                                              */
/* ------------------------------------------------------------------ */

function paintTree(ctx, el) {
  shadow(ctx, el);
  const trunkH = el.h * 0.42;
  ctx.fillStyle = '#5a3d24';
  poly(ctx, [
    [el.x - 7, el.y + el.h / 2], [el.x - 4, el.y + el.h / 2 - trunkH],
    [el.x + 4, el.y + el.h / 2 - trunkH], [el.x + 7, el.y + el.h / 2],
  ]);
  ctx.fill();
  ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x, el.y + el.h / 2 - trunkH + 8);
  ctx.lineTo(el.x - el.w * 0.3, el.y - el.h * 0.08);
  ctx.moveTo(el.x, el.y + el.h / 2 - trunkH + 4);
  ctx.lineTo(el.x + el.w * 0.32, el.y - el.h * 0.14);
  ctx.stroke();
  const rnd = vary(el.seed);
  const blobs = 9;
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * Math.PI * 2 + rnd() * 0.5;
    const bx = el.x + Math.cos(a) * el.w * 0.3;
    const by = el.y - el.h * 0.18 + Math.sin(a) * el.h * 0.2;
    const br = el.w * (0.24 + rnd() * 0.13);
    const grad = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.4, 3, bx, by, br);
    grad.addColorStop(0, shade(el.c, 52));
    grad.addColorStop(1, shade(el.c, -26));
    circ(ctx, bx, by, br);
    ctx.fillStyle = grad; ctx.fill();
  }
  // fruit / blossom dots
  for (let i = 0; i < 10; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * el.w * 0.4;
    circ(ctx, el.x + Math.cos(a) * d, el.y - el.h * 0.18 + Math.sin(a) * d * 0.72, 3.6);
    ctx.fillStyle = el.c2; ctx.fill();
  }
}

function paintPine(ctx, el) {
  shadow(ctx, el);
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(el.x - 5, el.y + el.h * 0.32, 10, el.h * 0.18);
  for (let tier = 0; tier < 4; tier++) {
    const t = tier / 4;
    const w = el.w * (1 - t * 0.62);
    const topY = el.y - el.h / 2 + el.h * 0.52 * t;
    const botY = topY + el.h * 0.34;
    const grad = ctx.createLinearGradient(el.x - w / 2, topY, el.x + w / 2, topY);
    grad.addColorStop(0, shade(el.c, 38));
    grad.addColorStop(1, shade(el.c, -34));
    poly(ctx, [[el.x - w / 2, botY], [el.x, topY], [el.x + w / 2, botY],
      [el.x + w * 0.28, botY - 7], [el.x, botY + 3], [el.x - w * 0.28, botY - 7]]);
    fillStroke(ctx, grad, 1.8);
  }
  circ(ctx, el.x, el.y - el.h / 2 - 3, 4.5);
  ctx.fillStyle = el.c2; ctx.fill();
}

function paintBush(ctx, el) {
  shadow(ctx, el, 0.22);
  const rnd = vary(el.seed);
  for (let i = 0; i < 7; i++) {
    const bx = el.x - el.w / 2 + (el.w / 6) * i + (rnd() - 0.5) * 8;
    const br = el.h * (0.34 + rnd() * 0.22);
    const by = el.y + el.h / 2 - br * 0.92;
    const grad = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.4, 3, bx, by, br);
    grad.addColorStop(0, shade(el.c, 48));
    grad.addColorStop(1, shade(el.c, -30));
    circ(ctx, bx, by, br);
    ctx.fillStyle = grad; ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    circ(ctx, el.x + (rnd() - 0.5) * el.w * 0.9, el.y + (rnd() - 0.6) * el.h * 0.6, 3.4);
    ctx.fillStyle = el.c2; ctx.fill();
  }
}

function paintFlowers(ctx, el) {
  const rnd = vary(el.seed);
  ctx.strokeStyle = shade(el.c, -24); ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  const n = 7;
  for (let i = 0; i < n; i++) {
    const fx = el.x - el.w / 2 + (el.w / (n - 1)) * i + (rnd() - 0.5) * 7;
    const fh = el.h * (0.55 + rnd() * 0.45);
    const topY = el.y + el.h / 2 - fh;
    ctx.beginPath();
    ctx.moveTo(fx, el.y + el.h / 2);
    ctx.quadraticCurveTo(fx + (rnd() - 0.5) * 12, el.y, fx, topY);
    ctx.stroke();
    // leaf
    ell(ctx, fx + 6, el.y + el.h * 0.22, 8, 3.6, -0.6);
    ctx.fillStyle = el.c; ctx.fill();
    // petals
    const petal = [el.c2, '#ff7d9c', '#ffd166', '#c9a8ff', '#ffffff'][i % 5];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      circ(ctx, fx + Math.cos(a) * 6.5, topY + Math.sin(a) * 6.5, 5.4);
      ctx.fillStyle = petal; ctx.fill();
    }
    circ(ctx, fx, topY, 4.2);
    ctx.fillStyle = '#f2a94b'; ctx.fill();
  }
}

function paintPlant(ctx, el) {
  shadow(ctx, el, 0.14);
  // pot
  poly(ctx, [
    [el.x - el.w * 0.3, el.y + el.h * 0.14], [el.x + el.w * 0.3, el.y + el.h * 0.14],
    [el.x + el.w * 0.22, el.y + el.h / 2], [el.x - el.w * 0.22, el.y + el.h / 2],
  ]);
  fillStroke(ctx, el.c2, 2.2);
  ctx.fillStyle = shade(el.c2, 34);
  ctx.fillRect(el.x - el.w * 0.34, el.y + el.h * 0.06, el.w * 0.68, el.h * 0.1);
  ctx.strokeRect(el.x - el.w * 0.34, el.y + el.h * 0.06, el.w * 0.68, el.h * 0.1);
  // leaves fanning out
  const rnd = vary(el.seed);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.34 + (rnd() - 0.5) * 0.12;
    const len = el.h * (0.42 + rnd() * 0.24);
    const tipX = el.x + Math.cos(a) * len * 0.82;
    const tipY = el.y + el.h * 0.08 + Math.sin(a) * len;
    ctx.beginPath();
    ctx.moveTo(el.x, el.y + el.h * 0.08);
    ctx.quadraticCurveTo(el.x + Math.cos(a) * len * 0.4 - Math.sin(a) * 9, el.y + el.h * 0.08 + Math.sin(a) * len * 0.55, tipX, tipY);
    ctx.quadraticCurveTo(el.x + Math.cos(a) * len * 0.4 + Math.sin(a) * 9, el.y + el.h * 0.08 + Math.sin(a) * len * 0.55, el.x, el.y + el.h * 0.08);
    const grad = ctx.createLinearGradient(el.x, el.y, tipX, tipY);
    grad.addColorStop(0, shade(el.c, -18));
    grad.addColorStop(1, shade(el.c, 46));
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = 'rgba(14,40,24,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
}

function paintFern(ctx, el) {
  const rnd = vary(el.seed);
  ctx.lineCap = 'round';
  for (let f = 0; f < 7; f++) {
    const dir = (f - 3) / 3;
    const len = el.h * (0.75 - Math.abs(dir) * 0.22);
    const tipX = el.x + dir * el.w * 0.52;
    const tipY = el.y + el.h / 2 - len;
    ctx.strokeStyle = shade(el.c, -14); ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(el.x, el.y + el.h / 2);
    ctx.quadraticCurveTo(el.x + dir * el.w * 0.2, el.y + el.h / 2 - len * 0.7, tipX, tipY);
    ctx.stroke();
    // leaflets along the frond
    ctx.strokeStyle = el.c; ctx.lineWidth = 2.2;
    for (let t = 0.16; t < 1; t += 0.11) {
      const px = el.x + dir * el.w * 0.52 * t * t + dir * el.w * 0.06 * t;
      const py = el.y + el.h / 2 - len * (2 * t - t * t) * 0.92;
      const ll = 15 * (1 - t * 0.72) * (0.85 + rnd() * 0.3);
      ctx.beginPath();
      ctx.moveTo(px, py); ctx.lineTo(px - ll, py - ll * 0.42);
      ctx.moveTo(px, py); ctx.lineTo(px + ll, py - ll * 0.42);
      ctx.stroke();
    }
  }
}

function paintOrchid(ctx, el) {
  shadow(ctx, el, 0.14);
  poly(ctx, [
    [el.x - el.w * 0.26, el.y + el.h * 0.2], [el.x + el.w * 0.26, el.y + el.h * 0.2],
    [el.x + el.w * 0.18, el.y + el.h / 2], [el.x - el.w * 0.18, el.y + el.h / 2],
  ]);
  fillStroke(ctx, '#e8e2d2', 2);
  ctx.fillStyle = el.c2;
  ctx.fillRect(el.x - el.w * 0.26, el.y + el.h * 0.3, el.w * 0.52, 5);
  // arching stem with blooms
  ctx.strokeStyle = '#2e6b3e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x, el.y + el.h * 0.22);
  ctx.quadraticCurveTo(el.x - 6, el.y - el.h * 0.3, el.x + el.w * 0.3, el.y - el.h * 0.42);
  ctx.stroke();
  const blooms = [[-0.04, -0.16, 15], [0.1, -0.32, 17], [0.28, -0.42, 14], [0.42, -0.44, 10]];
  for (const [bx, by, br] of blooms) {
    const cx = el.x + bx * el.w, cy = el.y + by * el.h;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
      ell(ctx, cx + Math.cos(a) * br * 0.62, cy + Math.sin(a) * br * 0.62, br * 0.58, br * 0.36, a);
      fillStroke(ctx, el.c, 1.4);
    }
    circ(ctx, cx, cy, br * 0.3);
    ctx.fillStyle = '#ffd166'; ctx.fill();
  }
  ell(ctx, el.x - el.w * 0.2, el.y + el.h * 0.14, el.w * 0.2, 7, -0.5);
  ctx.fillStyle = '#35794a'; ctx.fill();
  ell(ctx, el.x + el.w * 0.2, el.y + el.h * 0.14, el.w * 0.2, 7, 0.5);
  ctx.fill();
}

function paintMushroom(ctx, el) {
  shadow(ctx, el, 0.2);
  const rnd = vary(el.seed);
  const caps = [[0, 0, 1], [-0.34, 0.16, 0.62], [0.36, 0.2, 0.52]];
  for (const [ox, oy, s] of caps) {
    const cx = el.x + ox * el.w, baseY = el.y + el.h / 2;
    const capY = el.y + oy * el.h - el.h * 0.12 * s;
    ctx.fillStyle = '#f0e6d2';
    poly(ctx, [[cx - 8 * s, baseY], [cx - 5 * s, capY + 8], [cx + 5 * s, capY + 8], [cx + 8 * s, baseY]]);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, capY + 8, el.w * 0.3 * s, Math.PI, 0);
    ctx.closePath();
    const grad = ctx.createLinearGradient(cx, capY - el.w * 0.3 * s, cx, capY + 8);
    grad.addColorStop(0, shade(el.c, 44));
    grad.addColorStop(1, shade(el.c, -22));
    fillStroke(ctx, grad, 2);
    ctx.fillStyle = 'rgba(255,248,230,0.9)';
    for (let i = 0; i < 5; i++) {
      circ(ctx, cx + (rnd() - 0.5) * el.w * 0.42 * s, capY - rnd() * el.w * 0.2 * s, 3.4 * s + 1);
      ctx.fill();
    }
  }
}

function paintButterfly(ctx, el) {
  const dir = el.flip ? -1 : 1;
  for (const side of [-1, 1]) {
    ell(ctx, el.x + side * el.w * 0.27, el.y - el.h * 0.16, el.w * 0.3, el.h * 0.3, side * -0.55);
    fillStroke(ctx, el.c, 1.8);
    ell(ctx, el.x + side * el.w * 0.24, el.y + el.h * 0.22, el.w * 0.24, el.h * 0.24, side * 0.5);
    fillStroke(ctx, shade(el.c, -26), 1.8);
    circ(ctx, el.x + side * el.w * 0.3, el.y - el.h * 0.18, el.w * 0.09);
    ctx.fillStyle = el.c2; ctx.fill();
    circ(ctx, el.x + side * el.w * 0.24, el.y + el.h * 0.2, el.w * 0.06);
    ctx.fillStyle = '#fff3cf'; ctx.fill();
  }
  ell(ctx, el.x, el.y, 5, el.h * 0.42);
  ctx.fillStyle = '#2b2340'; ctx.fill();
  circ(ctx, el.x, el.y - el.h * 0.46, 6);
  ctx.fill();
  ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x, el.y - el.h * 0.48);
  ctx.quadraticCurveTo(el.x - 12, el.y - el.h * 0.78, el.x - 17 * dir, el.y - el.h * 0.82);
  ctx.moveTo(el.x, el.y - el.h * 0.48);
  ctx.quadraticCurveTo(el.x + 12, el.y - el.h * 0.78, el.x + 17 * dir, el.y - el.h * 0.82);
  ctx.stroke();
}

function paintBird(ctx, el) {
  const dir = el.flip ? -1 : 1;
  // tail feathers
  poly(ctx, [
    [el.x - 12 * dir, el.y + 4], [el.x - el.w * 0.52 * dir, el.y + el.h * 0.34],
    [el.x - el.w * 0.4 * dir, el.y + el.h * 0.42], [el.x - 6 * dir, el.y + 12],
  ]);
  fillStroke(ctx, shade(el.c, -34), 1.8);
  // body
  ell(ctx, el.x, el.y, el.w * 0.34, el.h * 0.36, dir * -0.24);
  const grad = ctx.createLinearGradient(el.x, el.y - el.h / 2, el.x, el.y + el.h / 2);
  grad.addColorStop(0, shade(el.c, 44));
  grad.addColorStop(1, shade(el.c, -20));
  fillStroke(ctx, grad, 2);
  // belly
  ell(ctx, el.x + 7 * dir, el.y + el.h * 0.16, el.w * 0.2, el.h * 0.22, dir * -0.24);
  ctx.fillStyle = el.c2; ctx.fill();
  // wing
  ell(ctx, el.x - 4 * dir, el.y - 2, el.w * 0.22, el.h * 0.2, dir * -0.5);
  fillStroke(ctx, shade(el.c, -30), 1.8);
  // head, beak, eye, crest
  circ(ctx, el.x + el.w * 0.3 * dir, el.y - el.h * 0.34, el.h * 0.27);
  fillStroke(ctx, shade(el.c, 30), 2);
  poly(ctx, [
    [el.x + el.w * 0.48 * dir, el.y - el.h * 0.38],
    [el.x + el.w * 0.72 * dir, el.y - el.h * 0.28],
    [el.x + el.w * 0.46 * dir, el.y - el.h * 0.2],
  ]);
  fillStroke(ctx, '#f2a94b', 1.6);
  circ(ctx, el.x + el.w * 0.34 * dir, el.y - el.h * 0.4, 3.4);
  ctx.fillStyle = '#16122c'; ctx.fill();
  circ(ctx, el.x + el.w * 0.36 * dir, el.y - el.h * 0.43, 1.2);
  ctx.fillStyle = '#fff'; ctx.fill();
  ctx.strokeStyle = el.c2; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x + el.w * 0.24 * dir, el.y - el.h * 0.56);
  ctx.quadraticCurveTo(el.x + el.w * 0.1 * dir, el.y - el.h * 0.82, el.x - 2 * dir, el.y - el.h * 0.8);
  ctx.stroke();
  // legs
  ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(el.x - 4, el.y + el.h * 0.34); ctx.lineTo(el.x - 4, el.y + el.h / 2);
  ctx.moveTo(el.x + 8, el.y + el.h * 0.34); ctx.lineTo(el.x + 8, el.y + el.h / 2);
  ctx.stroke();
}

function paintCat(ctx, el) {
  shadow(ctx, el, 0.18);
  const dir = el.flip ? -1 : 1;
  // tail curling around
  ctx.strokeStyle = shade(el.c, -16); ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x - el.w * 0.3 * dir, el.y + el.h * 0.36);
  ctx.quadraticCurveTo(el.x - el.w * 0.62 * dir, el.y + el.h * 0.1, el.x - el.w * 0.5 * dir, el.y - el.h * 0.28);
  ctx.stroke();
  ctx.strokeStyle = el.c2; ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(el.x - el.w * 0.53 * dir, el.y - el.h * 0.16);
  ctx.lineTo(el.x - el.w * 0.5 * dir, el.y - el.h * 0.28);
  ctx.stroke();
  // sitting body
  ell(ctx, el.x, el.y + el.h * 0.14, el.w * 0.36, el.h * 0.38);
  const grad = ctx.createLinearGradient(el.x - el.w / 2, el.y, el.x + el.w / 2, el.y);
  grad.addColorStop(0, shade(el.c, 36));
  grad.addColorStop(1, shade(el.c, -28));
  fillStroke(ctx, grad, 2);
  ell(ctx, el.x + 4 * dir, el.y + el.h * 0.22, el.w * 0.2, el.h * 0.26);
  ctx.fillStyle = 'rgba(255,248,230,0.85)'; ctx.fill();
  // front legs + paws
  ctx.fillStyle = shade(el.c, 10);
  rr(ctx, el.x - 13, el.y + el.h * 0.16, 10, el.h * 0.32, 5); ctx.fill();
  rr(ctx, el.x + 4, el.y + el.h * 0.16, 10, el.h * 0.32, 5); ctx.fill();
  // head + ears
  const hy = el.y - el.h * 0.3;
  poly(ctx, [[el.x - el.w * 0.3, hy - 8], [el.x - el.w * 0.34, hy - el.h * 0.3], [el.x - el.w * 0.06, hy - el.h * 0.18]]);
  fillStroke(ctx, el.c, 2);
  poly(ctx, [[el.x + el.w * 0.3, hy - 8], [el.x + el.w * 0.34, hy - el.h * 0.3], [el.x + el.w * 0.06, hy - el.h * 0.18]]);
  fillStroke(ctx, el.c, 2);
  circ(ctx, el.x, hy, el.w * 0.32);
  fillStroke(ctx, shade(el.c, 22), 2);
  // stripes
  ctx.strokeStyle = 'rgba(40,26,16,0.4)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const off of [-12, 0, 12]) {
    ctx.beginPath(); ctx.moveTo(el.x + off, hy - el.w * 0.3); ctx.lineTo(el.x + off, hy - el.w * 0.16); ctx.stroke();
  }
  // eyes (contented slits), nose, whiskers
  ctx.strokeStyle = '#241a30'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(el.x - el.w * 0.14, hy - 2, 5.5, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(el.x + el.w * 0.14, hy - 2, 5.5, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  poly(ctx, [[el.x - 4, hy + 6], [el.x + 4, hy + 6], [el.x, hy + 11]]);
  ctx.fillStyle = '#ff8fa3'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) for (const dy of [2, 8]) {
    ctx.beginPath();
    ctx.moveTo(el.x + s * 8, hy + dy);
    ctx.lineTo(el.x + s * el.w * 0.44, hy + dy - 3);
    ctx.stroke();
  }
  // collar + bell
  ctx.strokeStyle = el.c2; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(el.x, hy + el.w * 0.24, el.w * 0.26, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  circ(ctx, el.x, hy + el.w * 0.52, 6);
  fillStroke(ctx, '#f6d488', 1.6);
}

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

const SKIN_TONES = ['#f2c79b', '#e0a878', '#c98a5a', '#a06a42', '#7c4f30'];
const HAIR_COLOURS = ['#2b1d14', '#4a3220', '#7a4a24', '#c9a24b', '#d9d9e2', '#8a3b2e'];

function paintCharacter(ctx, el) {
  shadow(ctx, el, 0.1);
  const rnd = vary(el.seed);
  const skin = SKIN_TONES[Math.floor(rnd() * SKIN_TONES.length)];
  const hair = HAIR_COLOURS[Math.floor(rnd() * HAIR_COLOURS.length)];
  const dir = el.flip ? -1 : 1;
  const topY = el.y - el.h / 2;
  const headR = el.w * 0.3;
  const headY = topY + headR + 6;
  const shoulderY = headY + headR + 4;
  const hipY = el.y + el.h * 0.16;
  const footY = el.y + el.h / 2;
  // legs + shoes
  ctx.fillStyle = shade(el.c2, -30);
  poly(ctx, [[el.x - el.w * 0.2, hipY], [el.x - 2, hipY], [el.x - 4, footY - 7], [el.x - el.w * 0.22, footY - 7]]);
  ctx.fill();
  poly(ctx, [[el.x + 2, hipY], [el.x + el.w * 0.2, hipY], [el.x + el.w * 0.22, footY - 7], [el.x + 4, footY - 7]]);
  ctx.fill();
  ctx.fillStyle = '#2b1d14';
  ell(ctx, el.x - el.w * 0.16, footY - 4, el.w * 0.17, 6); ctx.fill();
  ell(ctx, el.x + el.w * 0.16, footY - 4, el.w * 0.17, 6); ctx.fill();
  // coat / dress body
  const grad = ctx.createLinearGradient(el.x - el.w / 2, shoulderY, el.x + el.w / 2, shoulderY);
  grad.addColorStop(0, shade(el.c, 34));
  grad.addColorStop(0.55, el.c);
  grad.addColorStop(1, shade(el.c, -36));
  poly(ctx, [
    [el.x - el.w * 0.34, shoulderY], [el.x + el.w * 0.34, shoulderY],
    [el.x + el.w * 0.44, hipY + 14], [el.x - el.w * 0.44, hipY + 14],
  ]);
  fillStroke(ctx, grad, 2.2);
  // belt + buttons
  ctx.fillStyle = shade(el.c2, 6);
  ctx.fillRect(el.x - el.w * 0.4, hipY - 4, el.w * 0.8, 9);
  ctx.fillStyle = '#f6d488';
  for (let i = 0; i < 3; i++) { circ(ctx, el.x, shoulderY + 14 + i * 15, 3); ctx.fill(); }
  // arms: one raised waving, one down (mirrored by flip)
  ctx.strokeStyle = shade(el.c, -14); ctx.lineWidth = el.w * 0.17; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x + el.w * 0.3 * dir, shoulderY + 8);
  ctx.quadraticCurveTo(el.x + el.w * 0.62 * dir, shoulderY - el.h * 0.06, el.x + el.w * 0.56 * dir, shoulderY - el.h * 0.24);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(el.x - el.w * 0.3 * dir, shoulderY + 8);
  ctx.quadraticCurveTo(el.x - el.w * 0.52 * dir, hipY - 12, el.x - el.w * 0.46 * dir, hipY + 12);
  ctx.stroke();
  circ(ctx, el.x + el.w * 0.56 * dir, shoulderY - el.h * 0.26, 7);
  ctx.fillStyle = skin; ctx.fill();
  circ(ctx, el.x - el.w * 0.46 * dir, hipY + 15, 7);
  ctx.fill();
  // scarf
  ctx.strokeStyle = el.c2; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(el.x, shoulderY - 2, el.w * 0.24, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
  poly(ctx, [
    [el.x + el.w * 0.14 * dir, shoulderY + 4], [el.x + el.w * 0.3 * dir, shoulderY + 4],
    [el.x + el.w * 0.26 * dir, shoulderY + el.h * 0.2], [el.x + el.w * 0.1 * dir, shoulderY + el.h * 0.2],
  ]);
  fillStroke(ctx, el.c2, 1.6);
  // head
  circ(ctx, el.x, headY, headR);
  fillStroke(ctx, skin, 2);
  // hair cap
  ctx.beginPath();
  ctx.arc(el.x, headY - 2, headR, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(el.x, headY - headR * 0.42, el.x - headR, headY - 2);
  ctx.closePath();
  ctx.fillStyle = hair; ctx.fill();
  // hat variants by seed
  const hat = Math.floor(rnd() * 4);
  if (hat === 0) { // flat cap
    ell(ctx, el.x, headY - headR * 0.82, headR * 1.12, headR * 0.42);
    fillStroke(ctx, el.c2, 2);
    ell(ctx, el.x + headR * 0.9 * dir, headY - headR * 0.66, headR * 0.55, 5);
    ctx.fillStyle = shade(el.c2, -24); ctx.fill();
  } else if (hat === 1) { // tall hat
    rr(ctx, el.x - headR * 0.72, headY - headR * 2.15, headR * 1.44, headR * 1.35, 5);
    fillStroke(ctx, '#2b2340', 2);
    ell(ctx, el.x, headY - headR * 0.8, headR * 1.35, headR * 0.34);
    fillStroke(ctx, '#2b2340', 2);
    ctx.fillStyle = el.c2;
    ctx.fillRect(el.x - headR * 0.72, headY - headR * 1.06, headR * 1.44, 8);
  } else if (hat === 2) { // wide sun hat
    ell(ctx, el.x, headY - headR * 0.72, headR * 1.7, headR * 0.4);
    fillStroke(ctx, '#f2d492', 2);
    ctx.beginPath(); ctx.arc(el.x, headY - headR * 0.72, headR * 0.82, Math.PI, 0); ctx.closePath();
    fillStroke(ctx, '#f6e0a8', 2);
    ctx.strokeStyle = el.c; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(el.x, headY - headR * 0.74, headR * 0.82, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  }
  // face: eyes, brows, smile, cheeks
  ctx.fillStyle = '#241a30';
  circ(ctx, el.x - headR * 0.36, headY + 2, 2.8); ctx.fill();
  circ(ctx, el.x + headR * 0.36, headY + 2, 2.8); ctx.fill();
  ctx.strokeStyle = '#241a30'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(el.x, headY + headR * 0.28, headR * 0.4, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
  ctx.fillStyle = 'rgba(255,130,150,0.5)';
  circ(ctx, el.x - headR * 0.62, headY + headR * 0.34, 5); ctx.fill();
  circ(ctx, el.x + headR * 0.62, headY + headR * 0.34, 5); ctx.fill();
}

/* ------------------------------------------------------------------ */
/* Sky                                                                 */
/* ------------------------------------------------------------------ */

function paintSun(ctx, el) {
  glow(ctx, el.x, el.y, el.w * 1.5, 'rgba(255,214,130,0.7)');
  ctx.strokeStyle = el.c2; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = el.w * 0.4, r1 = el.w * (i % 2 ? 0.52 : 0.62);
    ctx.beginPath();
    ctx.moveTo(el.x + Math.cos(a) * r0, el.y + Math.sin(a) * r0);
    ctx.lineTo(el.x + Math.cos(a) * r1, el.y + Math.sin(a) * r1);
    ctx.stroke();
  }
  const grad = ctx.createRadialGradient(el.x - 8, el.y - 8, 4, el.x, el.y, el.w * 0.4);
  grad.addColorStop(0, '#fff3cf');
  grad.addColorStop(1, el.c);
  circ(ctx, el.x, el.y, el.w * 0.38);
  fillStroke(ctx, grad, 2.2);
}

function paintMoon(ctx, el) {
  glow(ctx, el.x, el.y, el.w * 1.25, 'rgba(220,228,255,0.45)');
  const grad = ctx.createRadialGradient(el.x - el.w * 0.14, el.y - el.h * 0.16, 4, el.x, el.y, el.w * 0.52);
  grad.addColorStop(0, '#fffbe8');
  grad.addColorStop(1, el.c);
  circ(ctx, el.x, el.y, el.w / 2);
  fillStroke(ctx, grad, 2);
  ctx.fillStyle = 'rgba(170,160,130,0.4)';
  const rnd = vary(el.seed);
  for (let i = 0; i < 6; i++) {
    circ(ctx, el.x + (rnd() - 0.5) * el.w * 0.66, el.y + (rnd() - 0.5) * el.h * 0.66, 3 + rnd() * 6);
    ctx.fill();
  }
  // sleepy face
  ctx.strokeStyle = '#8a7a52'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(el.x - el.w * 0.16, el.y - 2, 5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.beginPath(); ctx.arc(el.x + el.w * 0.16, el.y - 2, 5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.beginPath(); ctx.arc(el.x, el.y + el.h * 0.16, 7, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
}

function paintStar(ctx, el) {
  const r = el.w / 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 ? r * 0.46 : r;
    const px = el.x + Math.cos(a) * rad, py = el.y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(el.x, el.y, 2, el.x, el.y, r);
  grad.addColorStop(0, '#fff7dd');
  grad.addColorStop(1, el.c);
  fillStroke(ctx, grad, 1.8);
  glow(ctx, el.x, el.y, r * 1.7, 'rgba(255,230,160,0.4)');
}

function paintSparkle(ctx, el) {
  const r = el.w / 2;
  ctx.beginPath();
  ctx.moveTo(el.x, el.y - r);
  ctx.quadraticCurveTo(el.x, el.y, el.x + r, el.y);
  ctx.quadraticCurveTo(el.x, el.y, el.x, el.y + r);
  ctx.quadraticCurveTo(el.x, el.y, el.x - r, el.y);
  ctx.quadraticCurveTo(el.x, el.y, el.x, el.y - r);
  ctx.closePath();
  ctx.fillStyle = el.c;
  ctx.fill();
  circ(ctx, el.x, el.y, r * 0.16);
  ctx.fillStyle = '#ffffff'; ctx.fill();
}

function paintCloud(ctx, el) {
  const rnd = vary(el.seed);
  const puffs = 6;
  for (let i = 0; i < puffs; i++) {
    const t = i / (puffs - 1);
    const px = el.x - el.w / 2 + el.w * t;
    const pr = el.h * (0.34 + Math.sin(t * Math.PI) * 0.3 + rnd() * 0.08);
    const py = el.y + el.h * 0.22 - pr * 0.72;
    const grad = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.4, 3, px, py, pr);
    grad.addColorStop(0, shade(el.c, 40));
    grad.addColorStop(1, shade(el.c, -26));
    circ(ctx, px, py, pr);
    ctx.fillStyle = grad; ctx.fill();
  }
  rr(ctx, el.x - el.w / 2 + 6, el.y - el.h * 0.08, el.w - 12, el.h * 0.42, el.h * 0.2);
  ctx.fillStyle = shade(el.c, -12); ctx.fill();
}

function paintPlanet(ctx, el) {
  glow(ctx, el.x, el.y, el.w * 0.95, 'rgba(183,156,255,0.4)');
  // back half of the ring
  ctx.strokeStyle = el.c2; ctx.lineWidth = el.h * 0.11;
  ctx.beginPath();
  ctx.ellipse(el.x, el.y, el.w * 0.62, el.h * 0.24, -0.32, Math.PI, Math.PI * 2);
  ctx.stroke();
  const grad = ctx.createRadialGradient(el.x - el.w * 0.16, el.y - el.h * 0.2, 4, el.x, el.y, el.w * 0.44);
  grad.addColorStop(0, shade(el.c, 58));
  grad.addColorStop(0.6, el.c);
  grad.addColorStop(1, shade(el.c, -52));
  circ(ctx, el.x, el.y, el.w * 0.4);
  fillStroke(ctx, grad, 2.2);
  // bands clipped to the disc
  ctx.save();
  circ(ctx, el.x, el.y, el.w * 0.4); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (const [by, bh] of [[-0.24, 0.13], [0.02, 0.16], [0.28, 0.1]]) {
    ctx.fillRect(el.x - el.w / 2, el.y + by * el.h, el.w, bh * el.h);
  }
  ell(ctx, el.x + el.w * 0.14, el.y + el.h * 0.1, el.w * 0.13, el.h * 0.09);
  ctx.fillStyle = 'rgba(255,120,110,0.75)'; ctx.fill();
  ctx.restore();
  // front half of the ring
  ctx.strokeStyle = shade(el.c2, 26); ctx.lineWidth = el.h * 0.11;
  ctx.beginPath();
  ctx.ellipse(el.x, el.y, el.w * 0.62, el.h * 0.24, -0.32, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(el.x, el.y, el.w * 0.62, el.h * 0.24, -0.32, 0.15, Math.PI - 0.15);
  ctx.stroke();
}

function paintComet(ctx, el) {
  const dir = el.flip ? 1 : -1;
  const tail = ctx.createLinearGradient(el.x, el.y, el.x + dir * el.w * 0.62, el.y - el.h * 0.42);
  tail.addColorStop(0, 'rgba(190,240,255,0.95)');
  tail.addColorStop(1, 'rgba(120,160,255,0)');
  poly(ctx, [
    [el.x, el.y - 9],
    [el.x + dir * el.w * 0.66, el.y - el.h * 0.52],
    [el.x + dir * el.w * 0.5, el.y - el.h * 0.1],
    [el.x, el.y + 9],
  ]);
  ctx.fillStyle = tail; ctx.fill();
  glow(ctx, el.x, el.y, 34, 'rgba(190,240,255,0.8)');
  const grad = ctx.createRadialGradient(el.x - 4, el.y - 4, 2, el.x, el.y, 15);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, el.c);
  circ(ctx, el.x, el.y, 14);
  fillStroke(ctx, grad, 1.8);
}

function paintBalloon(ctx, el) {
  const grad = ctx.createRadialGradient(el.x - el.w * 0.18, el.y - el.h * 0.24, 5, el.x, el.y - el.h * 0.14, el.w * 0.62);
  grad.addColorStop(0, shade(el.c, 62));
  grad.addColorStop(1, shade(el.c, -30));
  ell(ctx, el.x, el.y - el.h * 0.16, el.w / 2, el.h * 0.38);
  fillStroke(ctx, grad, 2.2);
  // vertical stripes
  ctx.save();
  ell(ctx, el.x, el.y - el.h * 0.16, el.w / 2, el.h * 0.38); ctx.clip();
  ctx.fillStyle = el.c2;
  for (const t of [-0.66, -0.22, 0.22, 0.66]) {
    ctx.beginPath();
    ctx.ellipse(el.x + t * el.w * 0.5, el.y - el.h * 0.16, el.w * 0.13, el.h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // ropes + basket
  ctx.strokeStyle = 'rgba(40,30,20,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(el.x - el.w * 0.3, el.y + el.h * 0.14); ctx.lineTo(el.x - 13, el.y + el.h * 0.34);
  ctx.moveTo(el.x + el.w * 0.3, el.y + el.h * 0.14); ctx.lineTo(el.x + 13, el.y + el.h * 0.34);
  ctx.stroke();
  poly(ctx, [
    [el.x - 16, el.y + el.h * 0.34], [el.x + 16, el.y + el.h * 0.34],
    [el.x + 12, el.y + el.h / 2], [el.x - 12, el.y + el.h / 2],
  ]);
  fillStroke(ctx, '#8a5a30', 2);
  ctx.strokeStyle = 'rgba(60,38,18,0.6)'; ctx.lineWidth = 1.6;
  for (let i = 1; i < 3; i++) {
    const ly = el.y + el.h * 0.34 + (el.h * 0.16 / 3) * i;
    ctx.beginPath(); ctx.moveTo(el.x - 15 + i, ly); ctx.lineTo(el.x + 15 - i, ly); ctx.stroke();
  }
}

function paintKite(ctx, el) {
  const dir = el.flip ? -1 : 1;
  const top = [el.x, el.y - el.h * 0.42];
  const right = [el.x + el.w * 0.42 * dir, el.y - el.h * 0.05];
  const bottom = [el.x, el.y + el.h * 0.34];
  const left = [el.x - el.w * 0.42 * dir, el.y - el.h * 0.05];
  poly(ctx, [top, right, [el.x, el.y - el.h * 0.05]]);
  fillStroke(ctx, el.c, 2);
  poly(ctx, [top, left, [el.x, el.y - el.h * 0.05]]);
  fillStroke(ctx, el.c2, 2);
  poly(ctx, [left, bottom, [el.x, el.y - el.h * 0.05]]);
  fillStroke(ctx, shade(el.c2, -30), 2);
  poly(ctx, [right, bottom, [el.x, el.y - el.h * 0.05]]);
  fillStroke(ctx, shade(el.c, -30), 2);
  // tail with bows
  ctx.strokeStyle = 'rgba(40,34,60,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bottom[0], bottom[1]);
  ctx.quadraticCurveTo(el.x + 26 * dir, el.y + el.h * 0.52, el.x + 8 * dir, el.y + el.h * 0.72);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const t = 0.3 + i * 0.3;
    const bx = el.x + (26 * t * (1 - t) * 2 + 8 * t * t) * dir;
    const by = el.y + el.h * (0.34 + 0.38 * t);
    poly(ctx, [[bx, by], [bx - 11, by - 6], [bx - 11, by + 6]]);
    ctx.fillStyle = el.c; ctx.fill();
    poly(ctx, [[bx, by], [bx + 11, by - 6], [bx + 11, by + 6]]);
    ctx.fillStyle = el.c2; ctx.fill();
  }
}

/* ------------------------------------------------------------------ */
/* Harbor                                                              */
/* ------------------------------------------------------------------ */

function paintBoat(ctx, el) {
  const dir = el.flip ? -1 : 1;
  const waterY = el.y + el.h * 0.34;
  // reflection / wake
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ell(ctx, el.x, waterY + 16, el.w * 0.46, 7); ctx.fill();
  ell(ctx, el.x, waterY + 27, el.w * 0.34, 5); ctx.fill();
  // hull
  const hullGrad = ctx.createLinearGradient(el.x, el.y, el.x, waterY + 14);
  hullGrad.addColorStop(0, shade(el.c, 30));
  hullGrad.addColorStop(1, shade(el.c, -42));
  poly(ctx, [
    [el.x - el.w * 0.48, el.y + el.h * 0.08],
    [el.x + el.w * 0.5, el.y + el.h * 0.08],
    [el.x + el.w * 0.36, waterY + 12],
    [el.x - el.w * 0.3, waterY + 12],
  ]);
  fillStroke(ctx, hullGrad, 2.4);
  ctx.fillStyle = el.c2;
  ctx.fillRect(el.x - el.w * 0.48, el.y + el.h * 0.08, el.w * 0.98, 9);
  // portholes
  for (let i = 0; i < 4; i++) {
    const px = el.x - el.w * 0.3 + i * el.w * 0.2;
    circ(ctx, px, el.y + el.h * 0.22, 6.5);
    fillStroke(ctx, '#ffe9b0', 1.8);
  }
  // mast + sails
  const mastTop = el.y - el.h / 2;
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(el.x, el.y + el.h * 0.1); ctx.lineTo(el.x, mastTop); ctx.stroke();
  const sailGrad = ctx.createLinearGradient(el.x, mastTop, el.x + el.w * 0.4 * dir, mastTop);
  sailGrad.addColorStop(0, '#fffaf0');
  sailGrad.addColorStop(1, '#e3d5b8');
  poly(ctx, [
    [el.x + 4 * dir, mastTop + 6],
    [el.x + 4 * dir, el.y + el.h * 0.02],
    [el.x + el.w * 0.42 * dir, el.y + el.h * 0.02],
  ]);
  fillStroke(ctx, sailGrad, 2);
  poly(ctx, [
    [el.x - 4 * dir, mastTop + 22],
    [el.x - 4 * dir, el.y + el.h * 0.02],
    [el.x - el.w * 0.3 * dir, el.y + el.h * 0.02],
  ]);
  fillStroke(ctx, shade(el.c2, 30), 2);
  // sail emblem
  circ(ctx, el.x + el.w * 0.16 * dir, el.y - el.h * 0.16, 11);
  ctx.fillStyle = el.c; ctx.fill();
  circ(ctx, el.x + el.w * 0.16 * dir, el.y - el.h * 0.16, 5.5);
  ctx.fillStyle = '#fff7dd'; ctx.fill();
  // pennant
  poly(ctx, [[el.x, mastTop], [el.x + 30 * dir, mastTop + 7], [el.x, mastTop + 14]]);
  fillStroke(ctx, el.c2, 1.6);
  // rigging
  ctx.strokeStyle = 'rgba(30,24,50,0.55)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(el.x, mastTop + 4); ctx.lineTo(el.x + el.w * 0.48, el.y + el.h * 0.08);
  ctx.moveTo(el.x, mastTop + 4); ctx.lineTo(el.x - el.w * 0.46, el.y + el.h * 0.08);
  ctx.stroke();
}

function paintLighthouse(ctx, el) {
  shadow(ctx, el, 0.1);
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  // beam
  if (el.lit) {
    const dir = el.flip ? -1 : 1;
    const beam = ctx.createLinearGradient(el.x, y + 26, el.x + dir * 190, y + 10);
    beam.addColorStop(0, 'rgba(255,238,180,0.55)');
    beam.addColorStop(1, 'rgba(255,238,180,0)');
    poly(ctx, [
      [el.x, y + 14], [el.x + dir * 195, y - 26],
      [el.x + dir * 195, y + 66], [el.x, y + 40],
    ]);
    ctx.fillStyle = beam; ctx.fill();
    glow(ctx, el.x, y + 27, 52, 'rgba(255,230,160,0.85)');
  }
  // tapered striped body
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands, t1 = (i + 1) / bands;
    const y0 = y + 52 + (el.h - 52) * t0;
    const y1 = y + 52 + (el.h - 52) * t1;
    const w0 = el.w * (0.36 + t0 * 0.16), w1 = el.w * (0.36 + t1 * 0.16);
    poly(ctx, [[el.x - w0, y0], [el.x + w0, y0], [el.x + w1, y1], [el.x - w1, y1]]);
    fillStroke(ctx, i % 2 ? '#f4ecd9' : el.c, 2);
  }
  // gallery + lamp room + cap
  ctx.fillStyle = '#2b2340';
  ctx.fillRect(el.x - el.w * 0.44, y + 42, el.w * 0.88, 10);
  rr(ctx, el.x - el.w * 0.3, y + 12, el.w * 0.6, 32, 4);
  fillStroke(ctx, el.lit ? '#ffe9b0' : '#39426e', 2.2);
  ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(el.x, y + 12); ctx.lineTo(el.x, y + 44); ctx.stroke();
  poly(ctx, [[el.x - el.w * 0.42, y + 14], [el.x, y - 18], [el.x + el.w * 0.42, y + 14]]);
  fillStroke(ctx, el.c2, 2.2);
  // door + window
  rr(ctx, el.x - 10, y + el.h - 42, 20, 42, 9);
  fillStroke(ctx, '#2b2340', 2);
  circ(ctx, el.x, y + el.h * 0.52, 8);
  fillStroke(ctx, el.lit ? '#ffe9b0' : '#2c3a63', 2);
  void x;
}

function paintCrane(ctx, el) {
  const dir = el.flip ? -1 : 1;
  const baseY = el.y + el.h / 2;
  const topY = el.y - el.h / 2;
  ctx.strokeStyle = el.c; ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(el.x, baseY); ctx.lineTo(el.x, topY + 16); ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(el.x - el.w * 0.34 * dir, topY + 30);
  ctx.lineTo(el.x + el.w * 0.58 * dir, topY + 8);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = shade(el.c, -36);
  ctx.beginPath();
  ctx.moveTo(el.x, topY); ctx.lineTo(el.x + el.w * 0.58 * dir, topY + 8);
  ctx.moveTo(el.x, topY); ctx.lineTo(el.x - el.w * 0.34 * dir, topY + 30);
  ctx.moveTo(el.x - 16, baseY); ctx.lineTo(el.x, topY + 60); ctx.lineTo(el.x + 16, baseY);
  ctx.stroke();
  // hanging crate on a cable
  const hookX = el.x + el.w * 0.44 * dir;
  ctx.strokeStyle = 'rgba(30,24,50,0.8)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(hookX, topY + 14); ctx.lineTo(hookX, el.y + 6); ctx.stroke();
  paintCrate(ctx, { ...el, x: hookX, y: el.y + 34, w: 54, h: 54, c: el.c2, c2: el.c });
  // operator cab
  rr(ctx, el.x - 17, topY + 26, 34, 30, 5);
  fillStroke(ctx, el.c2, 2.2);
  rr(ctx, el.x - 11, topY + 32, 22, 15, 3);
  ctx.fillStyle = '#bfe8ff'; ctx.fill();
  ctx.fillStyle = shade(el.c, -30);
  ctx.fillRect(el.x - 24, baseY - 9, 48, 9);
}

function paintBarrel(ctx, el) {
  shadow(ctx, el, 0.16);
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  const grad = ctx.createLinearGradient(x, y, x + el.w, y);
  grad.addColorStop(0, shade(el.c, 38));
  grad.addColorStop(0.5, el.c);
  grad.addColorStop(1, shade(el.c, -40));
  ctx.beginPath();
  ctx.moveTo(x + 4, y);
  ctx.quadraticCurveTo(x - 5, el.y, x + 4, y + el.h);
  ctx.lineTo(x + el.w - 4, y + el.h);
  ctx.quadraticCurveTo(x + el.w + 5, el.y, x + el.w - 4, y);
  ctx.closePath();
  fillStroke(ctx, grad, 2.2);
  ctx.strokeStyle = 'rgba(50,32,16,0.45)'; ctx.lineWidth = 2;
  for (const t of [0.28, 0.5, 0.72]) {
    ctx.beginPath(); ctx.moveTo(x + el.w * t, y + 3); ctx.lineTo(x + el.w * t, y + el.h - 3); ctx.stroke();
  }
  ctx.fillStyle = '#3a4266';
  for (const t of [0.14, 0.5, 0.86]) {
    ctx.fillRect(x - 1, y + el.h * t - 4, el.w + 2, 8);
  }
  ell(ctx, el.x, y + 2, el.w / 2 - 3, 7);
  fillStroke(ctx, shade(el.c, 52), 2);
}

function paintCrate(ctx, el) {
  shadow(ctx, el, 0.14);
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  const grad = ctx.createLinearGradient(x, y, x, y + el.h);
  grad.addColorStop(0, shade(el.c, 34));
  grad.addColorStop(1, shade(el.c, -28));
  rr(ctx, x, y, el.w, el.h, 4);
  fillStroke(ctx, grad, 2.4);
  ctx.strokeStyle = shade(el.c, -44); ctx.lineWidth = 5;
  ctx.strokeRect(x + 7, y + 7, el.w - 14, el.h - 14);
  ctx.beginPath();
  ctx.moveTo(x + 7, y + 7); ctx.lineTo(x + el.w - 7, y + el.h - 7);
  ctx.moveTo(x + el.w - 7, y + 7); ctx.lineTo(x + 7, y + el.h - 7);
  ctx.stroke();
  ctx.fillStyle = el.c2;
  circ(ctx, el.x, el.y, Math.min(el.w, el.h) * 0.14); ctx.fill();
}

function paintFountain(ctx, el) {
  shadow(ctx, el, 0.12);
  // basin
  ell(ctx, el.x, el.y + el.h * 0.34, el.w / 2, el.h * 0.17);
  fillStroke(ctx, shade(el.c, -18), 2.4);
  ell(ctx, el.x, el.y + el.h * 0.3, el.w * 0.42, el.h * 0.125);
  const water = ctx.createRadialGradient(el.x, el.y + el.h * 0.3, 4, el.x, el.y + el.h * 0.3, el.w * 0.42);
  water.addColorStop(0, '#bfefff');
  water.addColorStop(1, el.c2);
  ctx.fillStyle = water; ctx.fill();
  // pedestal + upper bowl
  poly(ctx, [
    [el.x - 11, el.y + el.h * 0.3], [el.x - 7, el.y - el.h * 0.08],
    [el.x + 7, el.y - el.h * 0.08], [el.x + 11, el.y + el.h * 0.3],
  ]);
  fillStroke(ctx, el.c, 2.2);
  ell(ctx, el.x, el.y - el.h * 0.12, el.w * 0.27, el.h * 0.1);
  fillStroke(ctx, shade(el.c, 16), 2.2);
  ell(ctx, el.x, el.y - el.h * 0.15, el.w * 0.21, el.h * 0.07);
  ctx.fillStyle = '#aee6ff'; ctx.fill();
  circ(ctx, el.x, el.y - el.h * 0.3, 9);
  fillStroke(ctx, el.c, 2);
  // arcs of water
  ctx.strokeStyle = 'rgba(190,235,255,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(el.x, el.y - el.h * 0.32);
    ctx.quadraticCurveTo(el.x + s * el.w * 0.24, el.y - el.h * 0.4, el.x + s * el.w * 0.24, el.y - el.h * 0.16);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(el.x + s * el.w * 0.2, el.y - el.h * 0.1);
    ctx.quadraticCurveTo(el.x + s * el.w * 0.42, el.y + el.h * 0.02, el.x + s * el.w * 0.4, el.y + el.h * 0.28);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(220,245,255,0.95)';
  const rnd = vary(el.seed);
  for (let i = 0; i < 12; i++) {
    circ(ctx, el.x + (rnd() - 0.5) * el.w * 0.7, el.y + el.h * (0.24 + rnd() * 0.1), 2.4);
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ */
/* Interior props                                                      */
/* ------------------------------------------------------------------ */

function paintEasel(ctx, el) {
  shadow(ctx, el, 0.1);
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x - el.w * 0.34, el.y + el.h / 2);
  ctx.lineTo(el.x - el.w * 0.1, el.y - el.h / 2);
  ctx.moveTo(el.x + el.w * 0.34, el.y + el.h / 2);
  ctx.lineTo(el.x + el.w * 0.1, el.y - el.h / 2);
  ctx.moveTo(el.x, el.y - el.h * 0.2);
  ctx.lineTo(el.x + el.w * 0.2, el.y + el.h / 2);
  ctx.stroke();
  paintPainting(ctx, { ...el, y: el.y - el.h * 0.14, w: el.w * 0.94, h: el.h * 0.56 });
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(el.x - el.w * 0.42, el.y + el.h * 0.16, el.w * 0.84, 8);
}

function paintPainting(ctx, el) {
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  rr(ctx, x - 6, y - 6, el.w + 12, el.h + 12, 5);
  const frame = ctx.createLinearGradient(x, y, x + el.w, y + el.h);
  frame.addColorStop(0, '#f6d488');
  frame.addColorStop(0.5, '#b97f22');
  frame.addColorStop(1, '#8a5f18');
  fillStroke(ctx, frame, 2.4);
  ctx.save();
  rr(ctx, x, y, el.w, el.h, 2); ctx.clip();
  const rnd = vary(el.seed);
  const variant = Math.floor(rnd() * 3);
  if (variant === 0) {
    // mini landscape
    const sky = ctx.createLinearGradient(x, y, x, y + el.h);
    sky.addColorStop(0, el.c);
    sky.addColorStop(1, shade(el.c, 60));
    ctx.fillStyle = sky; ctx.fillRect(x, y, el.w, el.h);
    circ(ctx, x + el.w * 0.74, y + el.h * 0.28, el.h * 0.15);
    ctx.fillStyle = '#ffd166'; ctx.fill();
    poly(ctx, [[x, y + el.h], [x + el.w * 0.36, y + el.h * 0.42], [x + el.w * 0.62, y + el.h]]);
    ctx.fillStyle = shade(el.c2, -20); ctx.fill();
    poly(ctx, [[x + el.w * 0.34, y + el.h], [x + el.w * 0.72, y + el.h * 0.36], [x + el.w, y + el.h]]);
    ctx.fillStyle = el.c2; ctx.fill();
    poly(ctx, [[x + el.w * 0.64, y + el.h * 0.48], [x + el.w * 0.72, y + el.h * 0.36], [x + el.w * 0.8, y + el.h * 0.48], [x + el.w * 0.72, y + el.h * 0.54]]);
    ctx.fillStyle = '#ffffff'; ctx.fill();
  } else if (variant === 1) {
    // portrait silhouette
    const bg = ctx.createRadialGradient(el.x, el.y, 6, el.x, el.y, el.w * 0.7);
    bg.addColorStop(0, shade(el.c, 52));
    bg.addColorStop(1, shade(el.c, -44));
    ctx.fillStyle = bg; ctx.fillRect(x, y, el.w, el.h);
    circ(ctx, el.x, y + el.h * 0.4, el.h * 0.2);
    ctx.fillStyle = '#f2c79b'; ctx.fill();
    ctx.beginPath(); ctx.arc(el.x, y + el.h * 0.36, el.h * 0.21, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = el.c2; ctx.fill();
    ell(ctx, el.x, y + el.h * 1.02, el.w * 0.34, el.h * 0.42);
    ctx.fillStyle = el.c2; ctx.fill();
    circ(ctx, el.x - el.h * 0.07, y + el.h * 0.4, 2.6);
    circ(ctx, el.x + el.h * 0.07, y + el.h * 0.4, 2.6);
    ctx.fillStyle = '#241a30'; ctx.fill();
  } else {
    // abstract swirls
    ctx.fillStyle = shade(el.c, -30); ctx.fillRect(x, y, el.w, el.h);
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = [el.c, el.c2, '#ffd166', '#ff7d9c', '#2fd4c4'][i];
      ctx.lineWidth = 6 - i * 0.7;
      ctx.beginPath();
      ctx.arc(el.x, el.y, el.h * (0.1 + i * 0.09), rnd() * 2, rnd() * 2 + 3.6);
      ctx.stroke();
    }
    circ(ctx, el.x, el.y, 6);
    ctx.fillStyle = '#fff7dd'; ctx.fill();
  }
  // varnish sheen
  const sheen = ctx.createLinearGradient(x, y, x + el.w, y + el.h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(x, y, el.w, el.h);
  ctx.restore();
}

function paintShelf(ctx, el) {
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  rr(ctx, x, y, el.w, el.h, 5);
  fillStroke(ctx, shade(el.c, -36), 2.4);
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const ry = y + (el.h / rows) * r;
    ctx.fillStyle = shade(el.c, -58);
    ctx.fillRect(x + 6, ry + 6, el.w - 12, el.h / rows - 12);
    ctx.fillStyle = el.c;
    ctx.fillRect(x + 3, ry + el.h / rows - 9, el.w - 6, 7);
  }
  ctx.fillStyle = shade(el.c, 22);
  ctx.fillRect(x - 3, y - 6, el.w + 6, 9);
}

function paintBooks(ctx, el) {
  const rnd = vary(el.seed);
  const palette = [el.c, el.c2, '#c94f4f', '#2f7f8f', '#e8b34b', '#5a4f9e', '#3f7a4a', '#d97b3f'];
  let bx = el.x - el.w / 2;
  const baseY = el.y + el.h / 2;
  let i = 0;
  while (bx < el.x + el.w / 2 - 9) {
    const bw = 11 + rnd() * 9;
    const bh = el.h * (0.78 + rnd() * 0.22);
    const lean = rnd() < 0.14 ? (rnd() - 0.5) * 0.24 : 0;
    ctx.save();
    ctx.translate(bx + bw / 2, baseY);
    ctx.rotate(lean);
    const grad = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    const col = i === 0 ? el.c : i === 1 ? el.c2 : palette[Math.floor(rnd() * palette.length)];
    grad.addColorStop(0, shade(col, 30));
    grad.addColorStop(1, shade(col, -32));
    rr(ctx, -bw / 2, -bh, bw, bh, 2);
    fillStroke(ctx, grad, 1.6);
    ctx.fillStyle = 'rgba(246,212,136,0.9)';
    ctx.fillRect(-bw / 2 + 2.5, -bh + 7, bw - 5, 3);
    ctx.fillRect(-bw / 2 + 2.5, -16, bw - 5, 3);
    ctx.restore();
    bx += bw + 2.5;
    i++;
    if (i > 22) break;
  }
  ctx.fillStyle = 'rgba(30,20,12,0.55)';
  ctx.fillRect(el.x - el.w / 2 - 3, baseY, el.w + 6, 5);
}

function paintBottles(ctx, el) {
  const rnd = vary(el.seed);
  const palette = [el.c, el.c2, '#7ee08a', '#ffb34b', '#ff7d9c', '#6fc3ff', '#c9a8ff'];
  const n = 6;
  const baseY = el.y + el.h / 2;
  for (let i = 0; i < n; i++) {
    const bx = el.x - el.w / 2 + (el.w / n) * (i + 0.5);
    const bh = el.h * (0.66 + rnd() * 0.34);
    const bw = Math.min(26, el.w / n - 6);
    const col = i === 0 ? el.c : i === 1 ? el.c2 : palette[Math.floor(rnd() * palette.length)];
    const grad = ctx.createLinearGradient(bx - bw / 2, baseY - bh, bx + bw / 2, baseY);
    grad.addColorStop(0, shade(col, 56));
    grad.addColorStop(0.5, col);
    grad.addColorStop(1, shade(col, -44));
    // body + shoulder + neck + cork
    rr(ctx, bx - bw / 2, baseY - bh * 0.72, bw, bh * 0.72, 6);
    fillStroke(ctx, grad, 1.8);
    poly(ctx, [
      [bx - bw / 2, baseY - bh * 0.7], [bx - 5, baseY - bh * 0.92],
      [bx + 5, baseY - bh * 0.92], [bx + bw / 2, baseY - bh * 0.7],
    ]);
    fillStroke(ctx, grad, 1.8);
    ctx.fillStyle = grad;
    ctx.fillRect(bx - 5, baseY - bh, 10, bh * 0.1);
    ctx.fillStyle = '#d9b078';
    ctx.fillRect(bx - 4.5, baseY - bh - 6, 9, 8);
    // label + highlight
    ctx.fillStyle = 'rgba(250,244,224,0.92)';
    rr(ctx, bx - bw * 0.32, baseY - bh * 0.52, bw * 0.64, bh * 0.3, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(bx - bw * 0.34, baseY - bh * 0.68, 4, bh * 0.58);
  }
  ctx.fillStyle = 'rgba(30,20,12,0.55)';
  ctx.fillRect(el.x - el.w / 2 - 3, baseY, el.w + 6, 5);
}

function paintTable(ctx, el) {
  shadow(ctx, el, 0.1);
  const topY = el.y - el.h * 0.28;
  ctx.fillStyle = shade(el.c, -40);
  for (const s of [-1, 1]) {
    poly(ctx, [
      [el.x + s * el.w * 0.4 - 5, topY + 10], [el.x + s * el.w * 0.4 + 5, topY + 10],
      [el.x + s * el.w * 0.44 + 5, el.y + el.h / 2], [el.x + s * el.w * 0.44 - 5, el.y + el.h / 2],
    ]);
    ctx.fill();
  }
  // tablecloth with scalloped edge
  const grad = ctx.createLinearGradient(el.x - el.w / 2, topY, el.x + el.w / 2, topY);
  grad.addColorStop(0, shade(el.c2, 40));
  grad.addColorStop(0.5, el.c2);
  grad.addColorStop(1, shade(el.c2, -34));
  ctx.beginPath();
  ctx.moveTo(el.x - el.w / 2, topY);
  ctx.lineTo(el.x + el.w / 2, topY);
  ctx.lineTo(el.x + el.w / 2, topY + el.h * 0.3);
  const scallops = 7;
  for (let i = 0; i < scallops; i++) {
    const sx = el.x + el.w / 2 - (el.w / scallops) * (i + 0.5);
    ctx.arc(sx, topY + el.h * 0.3, el.w / scallops / 2, 0, Math.PI, false);
  }
  ctx.lineTo(el.x - el.w / 2, topY);
  ctx.closePath();
  fillStroke(ctx, grad, 2.2);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(el.x - el.w / 2, topY, el.w, 5);
  // tabletop surface
  ell(ctx, el.x, topY, el.w / 2, 9);
  fillStroke(ctx, shade(el.c, 26), 2);
}

function paintChair(ctx, el) {
  shadow(ctx, el, 0.12);
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  // backrest with slats
  rr(ctx, x + 4, y, el.w - 8, el.h * 0.52, 9);
  fillStroke(ctx, el.c, 2.2);
  rr(ctx, x + 13, y + 10, el.w - 26, el.h * 0.34, 7);
  fillStroke(ctx, el.c2, 1.8);
  circ(ctx, el.x, y + el.h * 0.27, 7);
  ctx.fillStyle = '#f6d488'; ctx.fill();
  // seat cushion
  rr(ctx, x, y + el.h * 0.52, el.w, el.h * 0.16, 7);
  fillStroke(ctx, shade(el.c2, -14), 2.2);
  // legs
  ctx.fillStyle = shade(el.c, -44);
  ctx.fillRect(x + 7, y + el.h * 0.66, 8, el.h * 0.34);
  ctx.fillRect(x + el.w - 15, y + el.h * 0.66, 8, el.h * 0.34);
  ctx.fillRect(x + 7, y + el.h * 0.84, el.w - 14, 5);
}

function paintTeapot(ctx, el) {
  shadow(ctx, el, 0.16);
  const dir = el.flip ? -1 : 1;
  // spout
  ctx.strokeStyle = shade(el.c, -16); ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x + el.w * 0.3 * dir, el.y + 2);
  ctx.quadraticCurveTo(el.x + el.w * 0.52 * dir, el.y - 6, el.x + el.w * 0.54 * dir, el.y - el.h * 0.3);
  ctx.stroke();
  // handle
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(el.x - el.w * 0.36 * dir, el.y, el.h * 0.26, Math.PI * 0.6, Math.PI * 1.55, dir < 0);
  ctx.stroke();
  // body
  const grad = ctx.createRadialGradient(el.x - el.w * 0.14, el.y - el.h * 0.2, 4, el.x, el.y, el.w * 0.52);
  grad.addColorStop(0, shade(el.c, 58));
  grad.addColorStop(1, shade(el.c, -34));
  ell(ctx, el.x, el.y + el.h * 0.08, el.w * 0.38, el.h * 0.36);
  fillStroke(ctx, grad, 2.2);
  // painted band + dots
  ctx.save();
  ell(ctx, el.x, el.y + el.h * 0.08, el.w * 0.38, el.h * 0.36); ctx.clip();
  ctx.fillStyle = el.c2;
  ctx.fillRect(el.x - el.w / 2, el.y + el.h * 0.12, el.w, el.h * 0.14);
  ctx.fillStyle = '#fff7dd';
  for (let i = -2; i <= 2; i++) { circ(ctx, el.x + i * el.w * 0.15, el.y + el.h * 0.19, 3.4); ctx.fill(); }
  ctx.restore();
  // lid + knob + steam
  ell(ctx, el.x, el.y - el.h * 0.26, el.w * 0.22, el.h * 0.12);
  fillStroke(ctx, shade(el.c, 24), 2);
  circ(ctx, el.x, el.y - el.h * 0.38, 6);
  fillStroke(ctx, el.c2, 1.8);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(el.x + el.w * 0.54 * dir, el.y - el.h * 0.4);
  ctx.quadraticCurveTo(el.x + el.w * 0.62 * dir, el.y - el.h * 0.58, el.x + el.w * 0.52 * dir, el.y - el.h * 0.74);
  ctx.stroke();
}

function paintRug(ctx, el) {
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  rr(ctx, x, y, el.w, el.h, 8);
  fillStroke(ctx, el.c, 2.4);
  rr(ctx, x + 9, y + 9, el.w - 18, el.h - 18, 6);
  ctx.strokeStyle = el.c2; ctx.lineWidth = 3.4; ctx.stroke();
  rr(ctx, x + 19, y + 19, el.w - 38, el.h - 38, 5);
  ctx.strokeStyle = 'rgba(246,212,136,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  // diamond medallions
  const n = Math.max(3, Math.round(el.w / 74));
  for (let i = 0; i < n; i++) {
    const cx = x + (el.w / n) * (i + 0.5);
    const r = Math.min(el.h * 0.3, 26);
    poly(ctx, [[cx, el.y - r], [cx + r * 0.72, el.y], [cx, el.y + r], [cx - r * 0.72, el.y]]);
    fillStroke(ctx, i % 2 ? el.c2 : '#f6d488', 1.8);
    circ(ctx, cx, el.y, 4.5);
    ctx.fillStyle = '#fff7dd'; ctx.fill();
  }
  // fringe
  ctx.strokeStyle = 'rgba(246,212,136,0.8)'; ctx.lineWidth = 2;
  for (let fx = x + 6; fx < x + el.w - 4; fx += 11) {
    ctx.beginPath(); ctx.moveTo(fx, y + el.h); ctx.lineTo(fx, y + el.h + 9); ctx.stroke();
  }
}

function paintGlobe(ctx, el) {
  shadow(ctx, el, 0.12);
  // stand
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x, el.y + el.h * 0.3); ctx.lineTo(el.x, el.y + el.h / 2 - 8);
  ctx.stroke();
  ell(ctx, el.x, el.y + el.h / 2 - 5, el.w * 0.34, 8);
  fillStroke(ctx, '#8a5a30', 2);
  // meridian arc
  ctx.strokeStyle = '#b97f22'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(el.x, el.y - el.h * 0.08, el.w * 0.44, el.h * 0.42, 0.42, Math.PI * 0.72, Math.PI * 1.95);
  ctx.stroke();
  // sphere with continents
  const cy = el.y - el.h * 0.08, r = el.w * 0.4;
  const grad = ctx.createRadialGradient(el.x - r * 0.36, cy - r * 0.4, 4, el.x, cy, r);
  grad.addColorStop(0, shade(el.c, 62));
  grad.addColorStop(1, shade(el.c, -40));
  circ(ctx, el.x, cy, r);
  fillStroke(ctx, grad, 2.2);
  ctx.save();
  circ(ctx, el.x, cy, r); ctx.clip();
  ctx.fillStyle = el.c2;
  const rnd = vary(el.seed);
  for (let i = 0; i < 5; i++) {
    const bx = el.x + (rnd() - 0.5) * r * 1.5;
    const by = cy + (rnd() - 0.5) * r * 1.5;
    ell(ctx, bx, by, r * (0.2 + rnd() * 0.24), r * (0.14 + rnd() * 0.18), rnd() * 3);
    ctx.fill();
    ell(ctx, bx + r * 0.16, by + r * 0.1, r * 0.16, r * 0.12, rnd() * 3);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6;
  for (const t of [-0.55, 0, 0.55]) {
    ctx.beginPath(); ctx.ellipse(el.x, cy, r, r * Math.abs(Math.cos(t * 1.4)) * 0.98, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function paintCandle(ctx, el) {
  if (el.lit) glow(ctx, el.x, el.y - el.h * 0.34, el.w * 1.15, 'rgba(255,205,110,0.7)');
  shadow(ctx, el, 0.14);
  // holder
  ell(ctx, el.x, el.y + el.h / 2 - 5, el.w * 0.42, 8);
  fillStroke(ctx, el.c2, 2);
  ctx.fillStyle = shade(el.c2, -40);
  ctx.fillRect(el.x - 5, el.y + el.h * 0.18, 10, el.h * 0.3);
  // wax column with drips
  const grad = ctx.createLinearGradient(el.x - 13, el.y, el.x + 13, el.y);
  grad.addColorStop(0, shade(el.c, 34));
  grad.addColorStop(1, shade(el.c, -34));
  rr(ctx, el.x - 13, el.y - el.h * 0.26, 26, el.h * 0.46, 5);
  fillStroke(ctx, grad, 2);
  ctx.fillStyle = shade(el.c, 26);
  for (const [dx, dl] of [[-9, 16], [2, 24], [10, 12]]) {
    rr(ctx, el.x + dx - 3, el.y - el.h * 0.26, 6, dl, 3);
    ctx.fill();
  }
  if (el.lit) {
    // flame: outer + core
    ctx.beginPath();
    ctx.moveTo(el.x, el.y - el.h * 0.52);
    ctx.quadraticCurveTo(el.x + 10, el.y - el.h * 0.36, el.x, el.y - el.h * 0.27);
    ctx.quadraticCurveTo(el.x - 10, el.y - el.h * 0.36, el.x, el.y - el.h * 0.52);
    ctx.fillStyle = '#ffb34b'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(el.x, el.y - el.h * 0.44);
    ctx.quadraticCurveTo(el.x + 5.5, el.y - el.h * 0.35, el.x, el.y - el.h * 0.28);
    ctx.quadraticCurveTo(el.x - 5.5, el.y - el.h * 0.35, el.x, el.y - el.h * 0.44);
    ctx.fillStyle = '#fff3cf'; ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(200,200,220,0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(el.x, el.y - el.h * 0.3);
    ctx.quadraticCurveTo(el.x + 8, el.y - el.h * 0.42, el.x + 2, el.y - el.h * 0.54);
    ctx.stroke();
  }
}

function paintStatue(ctx, el) {
  shadow(ctx, el, 0.12);
  // plinth
  poly(ctx, [
    [el.x - el.w * 0.36, el.y + el.h / 2], [el.x - el.w * 0.28, el.y + el.h * 0.18],
    [el.x + el.w * 0.28, el.y + el.h * 0.18], [el.x + el.w * 0.36, el.y + el.h / 2],
  ]);
  fillStroke(ctx, shade(el.c, -36), 2.2);
  ctx.fillStyle = shade(el.c, 10);
  ctx.fillRect(el.x - el.w * 0.34, el.y + el.h * 0.12, el.w * 0.68, 10);
  // bust: shoulders, neck, head, laurel
  const grad = ctx.createLinearGradient(el.x - el.w / 2, el.y, el.x + el.w / 2, el.y);
  grad.addColorStop(0, shade(el.c, 44));
  grad.addColorStop(0.55, el.c);
  grad.addColorStop(1, shade(el.c, -40));
  poly(ctx, [
    [el.x - el.w * 0.42, el.y + el.h * 0.14],
    [el.x - el.w * 0.3, el.y - el.h * 0.14],
    [el.x - el.w * 0.13, el.y - el.h * 0.2],
    [el.x + el.w * 0.13, el.y - el.h * 0.2],
    [el.x + el.w * 0.3, el.y - el.h * 0.14],
    [el.x + el.w * 0.42, el.y + el.h * 0.14],
  ]);
  fillStroke(ctx, grad, 2.2);
  // drape folds
  ctx.strokeStyle = 'rgba(60,58,80,0.4)'; ctx.lineWidth = 2.4;
  for (const t of [-0.24, -0.08, 0.1, 0.26]) {
    ctx.beginPath();
    ctx.moveTo(el.x + t * el.w, el.y - el.h * 0.12);
    ctx.quadraticCurveTo(el.x + t * el.w * 1.2, el.y, el.x + t * el.w * 1.35, el.y + el.h * 0.13);
    ctx.stroke();
  }
  circ(ctx, el.x, el.y - el.h * 0.34, el.w * 0.24);
  fillStroke(ctx, grad, 2.2);
  // hair waves + laurel wreath
  ctx.strokeStyle = shade(el.c, -30); ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(el.x, el.y - el.h * 0.36, el.w * (0.13 + i * 0.045), Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  ctx.fillStyle = el.c2;
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.08 + i * 0.14);
    const lx = el.x + Math.cos(a) * el.w * 0.27;
    const ly = el.y - el.h * 0.34 + Math.sin(a) * el.w * 0.27;
    ell(ctx, lx, ly, 7, 3.4, a + 0.7);
    ctx.fill();
  }
  // calm stone face
  ctx.strokeStyle = 'rgba(60,58,80,0.65)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(el.x - el.w * 0.09, el.y - el.h * 0.35, 4, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.beginPath(); ctx.arc(el.x + el.w * 0.09, el.y - el.h * 0.35, 4, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.beginPath(); ctx.arc(el.x, el.y - el.h * 0.26, 6, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
}

/* ------------------------------------------------------------------ */
/* Theatre                                                             */
/* ------------------------------------------------------------------ */

function paintCurtain(ctx, el) {
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  const folds = 6;
  for (let i = 0; i < folds; i++) {
    const fx = x + (el.w / folds) * i;
    const grad = ctx.createLinearGradient(fx, y, fx + el.w / folds, y);
    grad.addColorStop(0, shade(el.c, -46));
    grad.addColorStop(0.45, shade(el.c, 34));
    grad.addColorStop(1, shade(el.c, -46));
    ctx.beginPath();
    ctx.moveTo(fx, y);
    ctx.lineTo(fx + el.w / folds, y);
    ctx.quadraticCurveTo(fx + el.w / folds - 4, y + el.h * 0.6, fx + el.w / folds - 9, y + el.h);
    ctx.quadraticCurveTo(fx + el.w / folds / 2, y + el.h - 13, fx + 9, y + el.h);
    ctx.quadraticCurveTo(fx + 4, y + el.h * 0.6, fx, y);
    ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
  }
  // gold trim + tieback
  ctx.strokeStyle = '#f6d488'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + el.h - 4);
  for (let i = 0; i < folds; i++) {
    const fx = x + (el.w / folds) * i;
    ctx.quadraticCurveTo(fx + el.w / folds / 2, y + el.h - 17, fx + el.w / folds - 4, y + el.h - 4);
  }
  ctx.stroke();
  const tieY = y + el.h * 0.58;
  ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x + 2, tieY);
  ctx.quadraticCurveTo(el.x, tieY + 20, x + el.w - 2, tieY);
  ctx.stroke();
  circ(ctx, el.x, tieY + 16, 8);
  fillStroke(ctx, '#f6d488', 2);
  // valance shadow at the top
  const topGrad = ctx.createLinearGradient(x, y, x, y + 44);
  topGrad.addColorStop(0, 'rgba(0,0,0,0.5)');
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(x, y, el.w, 44);
}

function paintChandelier(ctx, el) {
  ctx.strokeStyle = '#3a2c14'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(el.x, el.y - el.h / 2 - 34); ctx.lineTo(el.x, el.y - el.h * 0.18); ctx.stroke();
  if (el.lit) glow(ctx, el.x, el.y, el.w * 0.85, 'rgba(255,214,130,0.55)');
  // central stem + finial
  ctx.strokeStyle = shade(el.c, -64); ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(el.x, el.y - el.h * 0.2); ctx.lineTo(el.x, el.y + el.h * 0.34); ctx.stroke();
  circ(ctx, el.x, el.y + el.h * 0.42, 9);
  fillStroke(ctx, el.c, 2);
  // two tiers of arms with candles
  const tiers = [
    { y: el.y + el.h * 0.16, reach: el.w * 0.48, arms: 5 },
    { y: el.y - el.h * 0.1, reach: el.w * 0.32, arms: 4 },
  ];
  for (const tier of tiers) {
    for (let i = 0; i < tier.arms; i++) {
      const t = tier.arms === 1 ? 0 : (i / (tier.arms - 1)) * 2 - 1;
      const ax = el.x + t * tier.reach;
      const ay = tier.y - Math.abs(t) * el.h * 0.06;
      ctx.strokeStyle = shade(el.c, -64); ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(el.x, tier.y + el.h * 0.14);
      ctx.quadraticCurveTo(el.x + t * tier.reach * 0.55, tier.y + el.h * 0.2, ax, ay + 12);
      ctx.stroke();
      // candle
      ctx.fillStyle = '#fff8e6';
      ctx.fillRect(ax - 4.5, ay - 16, 9, 26);
      ctx.strokeStyle = 'rgba(120,90,40,0.6)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(ax - 4.5, ay - 16, 9, 26);
      if (el.lit) {
        ctx.beginPath();
        ctx.moveTo(ax, ay - 32);
        ctx.quadraticCurveTo(ax + 6, ay - 22, ax, ay - 16);
        ctx.quadraticCurveTo(ax - 6, ay - 22, ax, ay - 32);
        ctx.fillStyle = '#ffb34b'; ctx.fill();
        circ(ctx, ax, ay - 21, 2.6);
        ctx.fillStyle = '#fff3cf'; ctx.fill();
      }
      // crystal drop
      poly(ctx, [[ax, ay + 16], [ax + 5, ay + 26], [ax, ay + 36], [ax - 5, ay + 26]]);
      ctx.fillStyle = 'rgba(210,235,255,0.9)'; ctx.fill();
    }
  }
}

function paintSeat(ctx, el) {
  shadow(ctx, el, 0.14);
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  // backrest
  rr(ctx, x + 5, y, el.w - 10, el.h * 0.62, 13);
  const grad = ctx.createLinearGradient(x, y, x + el.w, y);
  grad.addColorStop(0, shade(el.c, 36));
  grad.addColorStop(0.5, el.c);
  grad.addColorStop(1, shade(el.c, -38));
  fillStroke(ctx, grad, 2.4);
  rr(ctx, x + 15, y + 11, el.w - 30, el.h * 0.44, 10);
  ctx.strokeStyle = 'rgba(246,212,136,0.75)'; ctx.lineWidth = 2.4; ctx.stroke();
  // button tufting
  ctx.fillStyle = shade(el.c, -44);
  for (const [tx, ty] of [[-0.2, 0.2], [0, 0.28], [0.2, 0.2], [-0.1, 0.42], [0.1, 0.42]]) {
    circ(ctx, el.x + tx * el.w, y + ty * el.h, 3.4); ctx.fill();
  }
  // armrests + cushion
  for (const s of [-1, 1]) {
    rr(ctx, el.x + s * el.w * 0.44 - 9, y + el.h * 0.44, 18, el.h * 0.3, 8);
    fillStroke(ctx, shade(el.c, -22), 2.2);
  }
  rr(ctx, x + 9, y + el.h * 0.6, el.w - 18, el.h * 0.2, 9);
  fillStroke(ctx, shade(el.c, 16), 2.4);
  ctx.fillStyle = '#2b1d14';
  ctx.fillRect(x + 14, y + el.h * 0.8, 9, el.h * 0.2);
  ctx.fillRect(x + el.w - 23, y + el.h * 0.8, 9, el.h * 0.2);
  // seat number plate
  circ(ctx, el.x, y + el.h * 0.7, 10);
  fillStroke(ctx, '#f6d488', 1.8);
  ctx.fillStyle = '#4a3410';
  ctx.font = `900 12px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(el.text || '7', el.x, y + el.h * 0.7 + 0.5);
}

function paintMask(ctx, el) {
  shadow(ctx, el, 0.14);
  const happy = !el.flip;
  const grad = ctx.createRadialGradient(el.x - el.w * 0.16, el.y - el.h * 0.22, 5, el.x, el.y, el.w * 0.58);
  grad.addColorStop(0, shade(el.c, 52));
  grad.addColorStop(1, shade(el.c, -34));
  ctx.beginPath();
  ctx.moveTo(el.x - el.w * 0.42, el.y - el.h * 0.34);
  ctx.quadraticCurveTo(el.x, el.y - el.h * 0.58, el.x + el.w * 0.42, el.y - el.h * 0.34);
  ctx.quadraticCurveTo(el.x + el.w * 0.46, el.y + el.h * 0.2, el.x, el.y + el.h * 0.5);
  ctx.quadraticCurveTo(el.x - el.w * 0.46, el.y + el.h * 0.2, el.x - el.w * 0.42, el.y - el.h * 0.34);
  ctx.closePath();
  fillStroke(ctx, grad, 2.4);
  // brow ridge + eye holes
  ctx.fillStyle = '#241a30';
  ell(ctx, el.x - el.w * 0.19, el.y - el.h * 0.1, el.w * 0.11, el.h * 0.07, happy ? 0.24 : -0.3);
  ctx.fill();
  ell(ctx, el.x + el.w * 0.19, el.y - el.h * 0.1, el.w * 0.11, el.h * 0.07, happy ? -0.24 : 0.3);
  ctx.fill();
  // nose
  ctx.strokeStyle = shade(el.c, -52); ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x, el.y - el.h * 0.04);
  ctx.lineTo(el.x - 4, el.y + el.h * 0.14);
  ctx.lineTo(el.x + 5, el.y + el.h * 0.16);
  ctx.stroke();
  // mouth: grin or wail
  ctx.beginPath();
  if (happy) ctx.arc(el.x, el.y + el.h * 0.14, el.w * 0.24, Math.PI * 0.12, Math.PI * 0.88);
  else ctx.arc(el.x, el.y + el.h * 0.44, el.w * 0.2, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = '#5a2430'; ctx.lineWidth = 5; ctx.stroke();
  // cheek paint + forehead jewel
  ctx.fillStyle = 'rgba(255,110,130,0.55)';
  circ(ctx, el.x - el.w * 0.3, el.y + el.h * 0.1, 8); ctx.fill();
  circ(ctx, el.x + el.w * 0.3, el.y + el.h * 0.1, 8); ctx.fill();
  poly(ctx, [[el.x, el.y - el.h * 0.44], [el.x + 8, el.y - el.h * 0.32], [el.x, el.y - el.h * 0.2], [el.x - 8, el.y - el.h * 0.32]]);
  fillStroke(ctx, el.c2, 1.8);
}

/* ------------------------------------------------------------------ */
/* Observatory                                                         */
/* ------------------------------------------------------------------ */

function paintTelescope(ctx, el) {
  shadow(ctx, el, 0.1);
  const dir = el.flip ? -1 : 1;
  const pivotX = el.x, pivotY = el.y + el.h * 0.08;
  // tripod
  ctx.strokeStyle = '#4a3a26'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY); ctx.lineTo(pivotX - el.w * 0.36, el.y + el.h / 2);
  ctx.moveTo(pivotX, pivotY); ctx.lineTo(pivotX + el.w * 0.36, el.y + el.h / 2);
  ctx.moveTo(pivotX, pivotY); ctx.lineTo(pivotX + el.w * 0.06 * dir, el.y + el.h / 2);
  ctx.stroke();
  // tube angled skyward
  const ang = dir * -0.72;
  const len = el.h * 0.78;
  const tipX = pivotX + Math.sin(-ang) * len * dir * 0.92;
  const tipY = pivotY - Math.cos(ang) * len * 0.82;
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(dir * 0.72);
  const tubeGrad = ctx.createLinearGradient(0, -15, 0, 15);
  tubeGrad.addColorStop(0, shade(el.c, 52));
  tubeGrad.addColorStop(0.5, el.c);
  tubeGrad.addColorStop(1, shade(el.c, -44));
  rr(ctx, -len * 0.3, -15, len, 30, 13);
  fillStroke(ctx, tubeGrad, 2.4);
  ctx.fillStyle = el.c2;
  for (const t of [-0.18, 0.22, 0.58]) ctx.fillRect(len * t, -16, 9, 32);
  // objective lens
  ell(ctx, len * 0.7, 0, 8, 15);
  fillStroke(ctx, '#bfe8ff', 2.2);
  ell(ctx, len * 0.7, 0, 4, 9);
  ctx.fillStyle = '#eaf7ff'; ctx.fill();
  // eyepiece
  ctx.fillStyle = '#2b2340';
  ctx.fillRect(-len * 0.3 - 16, -6, 18, 12);
  // finder scope
  rr(ctx, len * 0.08, -27, len * 0.34, 10, 5);
  fillStroke(ctx, shade(el.c, -20), 1.8);
  ctx.restore();
  circ(ctx, pivotX, pivotY, 11);
  fillStroke(ctx, '#b97f22', 2.2);
  void tipX; void tipY;
}

function paintGear(ctx, el) {
  const teeth = 9;
  const rOut = el.w / 2, rIn = el.w * 0.38;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2 + (el.flip ? 0.35 : 0);
    const step = (Math.PI * 2) / teeth;
    const pts = [
      [a, rIn], [a + step * 0.22, rIn], [a + step * 0.34, rOut],
      [a + step * 0.62, rOut], [a + step * 0.74, rIn],
    ];
    for (const [ang, rad] of pts) {
      const px = el.x + Math.cos(ang) * rad, py = el.y + Math.sin(ang) * rad;
      if (i === 0 && ang === a) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(el.x - rOut * 0.3, el.y - rOut * 0.3, 4, el.x, el.y, rOut);
  grad.addColorStop(0, shade(el.c, 48));
  grad.addColorStop(1, shade(el.c, -40));
  fillStroke(ctx, grad, 2.4);
  circ(ctx, el.x, el.y, rIn * 0.52);
  fillStroke(ctx, shade(el.c, -52), 2.2);
  circ(ctx, el.x, el.y, rIn * 0.24);
  fillStroke(ctx, el.c2, 2);
  // spokes
  ctx.strokeStyle = shade(el.c, -30); ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(el.x + Math.cos(a) * rIn * 0.3, el.y + Math.sin(a) * rIn * 0.3);
    ctx.lineTo(el.x + Math.cos(a) * rIn * 0.86, el.y + Math.sin(a) * rIn * 0.86);
    ctx.stroke();
  }
}

function paintUmbrella(ctx, el) {
  shadow(ctx, el, 0.1);
  const dir = el.flip ? -1 : 1;
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(el.x, el.y - el.h * 0.3);
  ctx.lineTo(el.x, el.y + el.h * 0.36);
  ctx.arc(el.x - 11 * dir, el.y + el.h * 0.36, 11, 0, Math.PI, dir < 0);
  ctx.stroke();
  // canopy segments
  const cy = el.y - el.h * 0.24;
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI + (i / segs) * Math.PI;
    const a1 = Math.PI + ((i + 1) / segs) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(el.x, cy);
    ctx.ellipse(el.x, cy, el.w / 2, el.h * 0.4, 0, a0, a1);
    ctx.closePath();
    fillStroke(ctx, i % 2 ? el.c : el.c2, 1.8);
  }
  // scalloped rim + tip
  ctx.fillStyle = shade(el.c, -24);
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI + (i / segs) * Math.PI;
    circ(ctx, el.x + Math.cos(a) * el.w / 2, cy + Math.sin(a) * el.h * 0.4, 4.4);
    ctx.fill();
  }
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(el.x, cy - el.h * 0.4); ctx.lineTo(el.x, cy - el.h * 0.52); ctx.stroke();
  circ(ctx, el.x, cy - el.h * 0.55, 5);
  fillStroke(ctx, '#f6d488', 1.6);
}

/* ------------------------------------------------------------------ */
/* Signs and clocks (text mutations live here)                         */
/* ------------------------------------------------------------------ */

function paintSign(ctx, el) {
  shadow(ctx, el, 0.1);
  // posts
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(el.x - el.w * 0.36, el.y + el.h * 0.2, 8, el.h * 0.34);
  ctx.fillRect(el.x + el.w * 0.36 - 8, el.y + el.h * 0.2, 8, el.h * 0.34);
  const x = el.x - el.w / 2, y = el.y - el.h / 2;
  const grad = ctx.createLinearGradient(x, y, x, y + el.h * 0.72);
  grad.addColorStop(0, shade(el.c, 36));
  grad.addColorStop(1, shade(el.c, -30));
  rr(ctx, x, y, el.w, el.h * 0.72, 9);
  fillStroke(ctx, grad, 2.6);
  rr(ctx, x + 7, y + 7, el.w - 14, el.h * 0.72 - 14, 6);
  ctx.strokeStyle = el.c2; ctx.lineWidth = 2.6; ctx.stroke();
  // corner studs
  ctx.fillStyle = '#f6d488';
  for (const [sx, sy] of [[x + 13, y + 13], [x + el.w - 13, y + 13], [x + 13, y + el.h * 0.72 - 13], [x + el.w - 13, y + el.h * 0.72 - 13]]) {
    circ(ctx, sx, sy, 3.4); ctx.fill();
  }
  const text = el.text || 'OPEN';
  const size = Math.min(el.h * 0.4, (el.w - 26) / Math.max(3.4, text.length * 0.62));
  ctx.font = `900 ${size}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(20,14,40,0.45)';
  ctx.fillText(text, el.x, y + el.h * 0.38 + 2);
  ctx.fillStyle = '#fff7dd';
  ctx.fillText(text, el.x, y + el.h * 0.38);
}

function paintClock(ctx, el) {
  shadow(ctx, el, 0.12);
  const r = el.w / 2;
  circ(ctx, el.x, el.y, r);
  const rim = ctx.createRadialGradient(el.x - r * 0.3, el.y - r * 0.3, 4, el.x, el.y, r);
  rim.addColorStop(0, shade(el.c, 52));
  rim.addColorStop(1, shade(el.c, -40));
  fillStroke(ctx, rim, 2.6);
  circ(ctx, el.x, el.y, r * 0.84);
  fillStroke(ctx, '#fff8e6', 2);
  // hour ticks + numerals at quarters
  ctx.fillStyle = '#2b2340';
  ctx.font = `900 ${r * 0.3}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    if (i % 3 === 0) {
      ctx.fillText(String(i === 0 ? 12 : i), el.x + Math.cos(a) * r * 0.64, el.y + Math.sin(a) * r * 0.64);
    } else {
      circ(ctx, el.x + Math.cos(a) * r * 0.7, el.y + Math.sin(a) * r * 0.7, 2.8);
      ctx.fill();
    }
  }
  // hands from the element's time text, e.g. "7:05"
  const [hh, mm] = (el.text || '7:05').split(':').map(Number);
  const hourA = (((hh % 12) + mm / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  const minA = (mm / 60) * Math.PI * 2 - Math.PI / 2;
  ctx.strokeStyle = '#2b2340'; ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(el.x, el.y);
  ctx.lineTo(el.x + Math.cos(hourA) * r * 0.44, el.y + Math.sin(hourA) * r * 0.44); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(el.x, el.y);
  ctx.lineTo(el.x + Math.cos(minA) * r * 0.66, el.y + Math.sin(minA) * r * 0.66); ctx.stroke();
  circ(ctx, el.x, el.y, 5.5);
  fillStroke(ctx, el.c2, 1.8);
  // pendulum hint below wall clocks
  if (el.h > el.w * 1.15) {
    ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(el.x, el.y + r * 0.8); ctx.lineTo(el.x + (el.flip ? -14 : 14), el.y + el.h / 2 - 14); ctx.stroke();
    circ(ctx, el.x + (el.flip ? -14 : 14), el.y + el.h / 2 - 10, 10);
    fillStroke(ctx, '#f6d488', 2);
  }
}

function paintRock(ctx, el) {
  shadow(ctx, el, 0.2);
  const rnd = vary(el.seed);
  const pts = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rad = 0.72 + rnd() * 0.3;
    pts.push([el.x + Math.cos(a) * el.w * 0.5 * rad, el.y + Math.sin(a) * el.h * 0.5 * rad]);
  }
  poly(ctx, pts);
  const grad = ctx.createLinearGradient(el.x, el.y - el.h / 2, el.x, el.y + el.h / 2);
  grad.addColorStop(0, shade(el.c, 42));
  grad.addColorStop(1, shade(el.c, -38));
  fillStroke(ctx, grad, 2.4);
  ctx.strokeStyle = 'rgba(30,30,50,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(el.x - el.w * 0.3, el.y + el.h * 0.1);
  ctx.lineTo(el.x - el.w * 0.05, el.y - el.h * 0.24);
  ctx.lineTo(el.x + el.w * 0.26, el.y + el.h * 0.04);
  ctx.stroke();
  ctx.fillStyle = el.c2;
  ell(ctx, el.x - el.w * 0.14, el.y - el.h * 0.3, el.w * 0.2, el.h * 0.12, -0.3);
  ctx.fill();
}

/* ------------------------------------------------------------------ */
/* Dispatch                                                            */
/* ------------------------------------------------------------------ */

const PAINTERS = {
  building: paintBuilding,
  house: paintHouse,
  tower: paintTower,
  arch: paintArch,
  window: paintWindow,
  lamp: paintLamp,
  lantern: paintLantern,
  bunting: paintBunting,
  flag: paintFlag,
  tree: paintTree,
  pine: paintPine,
  bush: paintBush,
  flowers: paintFlowers,
  plant: paintPlant,
  fern: paintFern,
  orchid: paintOrchid,
  mushroom: paintMushroom,
  butterfly: paintButterfly,
  bird: paintBird,
  cat: paintCat,
  character: paintCharacter,
  sun: paintSun,
  moon: paintMoon,
  star: paintStar,
  sparkle: paintSparkle,
  cloud: paintCloud,
  planet: paintPlanet,
  comet: paintComet,
  balloon: paintBalloon,
  kite: paintKite,
  boat: paintBoat,
  lighthouse: paintLighthouse,
  crane: paintCrane,
  barrel: paintBarrel,
  crate: paintCrate,
  fountain: paintFountain,
  easel: paintEasel,
  painting: paintPainting,
  shelf: paintShelf,
  books: paintBooks,
  bottles: paintBottles,
  table: paintTable,
  chair: paintChair,
  teapot: paintTeapot,
  rug: paintRug,
  globe: paintGlobe,
  candle: paintCandle,
  statue: paintStatue,
  curtain: paintCurtain,
  chandelier: paintChandelier,
  seat: paintSeat,
  mask: paintMask,
  telescope: paintTelescope,
  gear: paintGear,
  umbrella: paintUmbrella,
  sign: paintSign,
  clock: paintClock,
  rock: paintRock,
};

/** Kinds whose silhouette reads clearly when mirrored (flip mutation). */
export const FLIPPABLE = new Set([
  'boat', 'character', 'bird', 'cat', 'flag', 'bunting', 'mask',
  'telescope', 'kite', 'teapot', 'umbrella', 'butterfly', 'lighthouse', 'gear',
]);

/** Kinds with a meaningful lit/unlit state (window-light mutation). */
export const LIGHTABLE = new Set(['window', 'lamp', 'lantern', 'candle', 'chandelier', 'lighthouse']);

/** Kinds carrying readable text or numbers (sign mutation). */
export const TEXTUAL = new Set(['sign', 'clock']);

/** Draw one element. Unknown kinds draw a loud placeholder (never in play). */
export function paintElement(ctx, el) {
  const painter = PAINTERS[el.kind];
  if (painter) painter(ctx, el);
  else {
    ctx.fillStyle = '#ff00aa';
    ctx.fillRect(el.x - 12, el.y - 12, 24, 24);
  }
}
