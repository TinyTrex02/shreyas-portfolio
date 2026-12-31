// A small walkable brick museum in plain WebGL2: no libraries, no build step.
// The hall is one baked mesh, reflections are the same mesh drawn flipped, the mirror at the end leads back to the start,
// and nothing is drawn while nothing moves.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const metaOf = g => [g.kind || 'Game', g.how, g.note].filter(Boolean).join(' · ');

const picturesOf = g => [[g.img, g.line], ...(g.shots || []).map(([n, text]) => [g.img.replace('.webp', `-${n}.webp`), text])];
function thumbs(g, box, choose) { // a row of small pictures; choose(i) runs on click
  box.replaceChildren(...picturesOf(g).map(([src, text], i) => { const b = el('button', { type: 'button', ariaLabel: i ? text : `${g.title}, main picture`, ariaPressed: String(!i) }, el('img', { src, alt: '', width: 768, height: 480, loading: 'lazy' })); b.onclick = () => choose(i); return b; }));
}
const press = (box, k) => [...box.children].forEach((b, i) => { b.ariaPressed = String(i === k); });

/* ---------- plain list: the fallback, and the LIST button ---------- */
for (const g of GAMES) {
  const acts = el('div', { className: 'acts' });
  if (g.play) acts.append(el('a', { className: 'chip go', href: g.play, target: '_blank', rel: 'noopener', textContent: 'PLAY IT', ariaLabel: `Play ${g.title}` }));
  if (g.code) acts.append(el('a', { className: 'chip', href: g.code, target: '_blank', rel: 'noopener', textContent: 'SEE THE CODE', ariaLabel: `See the code for ${g.title}` }));
  const big = el('img', { loading: 'lazy', width: 768, height: 480, alt: g.alt, src: g.img }), row = el('div', { className: 'shots' }), text = el('p', { textContent: g.line });
  thumbs(g, row, i => { const [src, t] = picturesOf(g)[i]; big.src = src; big.alt = i ? t : g.alt; text.textContent = t; press(row, i); });
  $('items').append(el('li', { className: 'item' }, big, row, el('h2', { textContent: g.title }), el('span', { className: 'meta', textContent: metaOf(g) }), text, acts));
}

const canvas = $('view');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
if (!gl) return; // the list is already on the page

const still = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)').matches;
const { sin, cos, abs, min, max, hypot, PI, atan2, tan, sign, floor, exp } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const wrap = a => atan2(sin(a), cos(a));

/* ---------- layout ---------- */
const HW = 6, H = 6.6, BAY = 8, PW = 4.4, PH = 2.75, PY = 3.0;   // half width, height, bay length, picture size and centre
const hung = { left: 0, right: 0 }; // each piece takes the emptier wall unless it asks for one
const slots = GAMES.map(g => { const w = g.wall || (hung.right < hung.left ? 'right' : 'left'); return [w === 'right' ? 1 : -1, hung[w]++]; });
const ROWS = max(hung.left, hung.right), ZS = 9, rowZ = r => -6 - BAY * r, ZE = rowZ(ROWS - 1) - 9;
const LOOP = ZS - ZE, START = 2.4;                               // through the mirror, the same hall begins again
const MIRROR = { w: 2.3, y0: 0, y1: 4.7 };
const stops = GAMES.map((g, i) => { // slide: 1 means the picture is at rest
  const s = slots[i][0], z = rowZ(slots[i][1]);
  // o/u/v: the picture's corner and edges. spot: where the visitor stands. n: out of the wall.
  return { g, s, z, n: [-s, 0], c: [s * (HW - .16), PY, z], o: [s * (HW - .16), PY - PH / 2, z - s * PW / 2], u: [0, 0, s * PW], v: [0, PH, 0],
    spot: [s * 3.1, z + 3.0], face: atan2(s * 2.9, 1.9), near: [s * 3.9, z], slide: 1, k: 0 };
});
stops.push({ end: true, g: { title: 'Walk into the mirror', line: 'It brings you out at the start, and the hall goes round again. Everything else I’ve made is on my GitHub.', code: GITHUB, accent: '#2B50E0', kind: 'Endless loop' },
  c: [0, 2.5, ZE], n: [0, 1], o: [-MIRROR.w, MIRROR.y0, ZE + .02], u: [MIRROR.w * 2, 0, 0], v: [0, MIRROR.y1 - MIRROR.y0, 0], spot: [0, ZE + 3.4], face: 0, near: [0, ZE + 3] });

/* ---------- mesh building ---------- */
const PLASTIC = 1, WALL = 2, FLOOR = 3, CRYSTAL = 4, GLOW = 5;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const INK = '#1B1D22', WHITE = '#F7FAFF', PLATE = '#E4EAF3', ORANGE = '#FF5A2A', BLUE = '#2B50E0', YELLOW = '#F7D154';

class Mesh {
  constructor() { this.p = []; this.a = []; this.i = []; this.xf = null; this.n = 0; }
  vert(p, n, c, m) {
    if (this.xf) { p = this.xf(p, 1); n = this.xf(n, 0); }
    this.p.push(...p); this.a.push(...n.map(v => Math.round(v * 127)), 0, ...c, m); return this.n++;
  }
  face(pts, c, m = PLASTIC, n) {
    if (!n) { const [a, b, d] = pts, u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]);
      n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = hypot(...n); n = n.map(v => v / l); }
    const k = pts.map(p => this.vert(p, n, c, m));
    for (let j = 2; j < k.length; j++) this.i.push(k[0], k[j - 1], k[j]);
  }
  // x and z are the centre, y is the bottom
  box(x, y, z, w, h, d, col, m = PLASTIC) {
    const c = rgb(col), a = x - w / 2, b = x + w / 2, e = y + h, f = z - d / 2, g = z + d / 2;
    this.face([[a, y, g], [b, y, g], [b, e, g], [a, e, g]], c, m); this.face([[b, y, f], [a, y, f], [a, e, f], [b, e, f]], c, m);
    this.face([[b, y, g], [b, y, f], [b, e, f], [b, e, g]], c, m); this.face([[a, y, f], [a, y, g], [a, e, g], [a, e, f]], c, m);
    this.face([[a, e, g], [b, e, g], [b, e, f], [a, e, f]], c, m); if (y > .001) this.face([[a, y, f], [b, y, f], [b, y, g], [a, y, g]], c, m);
  }
  // cylinder along y, or along z when `flat`
  cyl(x, y, z, r, h, col, seg = 8, flat = false) {
    const c = rgb(col), P = (t, k) => flat ? [x + r * cos(t), y + r * sin(t), z + k] : [x + r * sin(t), y + k, z + r * cos(t)];
    const N = t => flat ? [cos(t), sin(t), 0] : [sin(t), 0, cos(t)], top = [];
    for (let j = 0; j < seg; j++) {
      const t = j / seg * 2 * PI, u = (j + 1) / seg * 2 * PI;
      const k = [this.vert(P(t, 0), N(t), c, PLASTIC), this.vert(P(u, 0), N(u), c, PLASTIC), this.vert(P(u, h), N(u), c, PLASTIC), this.vert(P(t, h), N(t), c, PLASTIC)];
      this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); top.push(P(t, h));
    }
    this.face(top, c, PLASTIC, flat ? [0, 0, 1] : [0, 1, 0]);
  }
  // six-sided crystal leaning towards (lx, lz)
  shard(x, y, z, r, h, lx, lz, col) {
    const c = rgb(col), ring = k => [...Array(6)].map((_, j) => { const t = j / 6 * 2 * PI; return [x + lx * k + r * sin(t), y + h * k, z + lz * k + r * cos(t)]; });
    const lo = ring(.14), hi = ring(.68), a = [x, y, z], b = [x + lx, y + h, z + lz];
    for (let j = 0; j < 6; j++) { const k = (j + 1) % 6;
      this.face([a, lo[k], lo[j]], c, CRYSTAL); this.face([lo[j], lo[k], hi[k], hi[j]], c, CRYSTAL); this.face([hi[j], hi[k], b], c, CRYSTAL); }
  }
  upload() {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const put = (type, data) => { gl.bindBuffer(type, gl.createBuffer()); gl.bufferData(type, data, gl.STATIC_DRAW); };
    put(gl.ARRAY_BUFFER, new Float32Array(this.p)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    put(gl.ARRAY_BUFFER, new Uint8Array(Int8Array.from(this.a, v => v > 127 ? v - 256 : v).buffer));
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 8, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 8, 4);
    put(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.i)); gl.bindVertexArray(null);
    return { vao, count: this.i.length };
  }
}

/* ---------- brick sculptures: [x, y, z, w, h, d, colour, studs?], y is the bottom, +z faces the room ---------- */
const MODELS = {
  bike: [[0,0,0,1.6,1.6,.7,INK],[0,.4,0,.8,.8,.8,'#9AA3B2'],[5,0,0,1.6,1.6,.7,INK],[5,.4,0,.8,.8,.8,'#9AA3B2'],[2.5,.8,0,3.4,.9,.8,'#9AA3B2'],[2.8,1.7,0,1.9,.8,1,'#F08FB0',1],[1,1.7,0,2,.5,.9,INK],[4.4,1.6,0,.4,1.5,.4,'#9AA3B2'],[4.2,2.9,0,.4,.3,2,INK],[4.9,2.1,0,.5,.6,.6,YELLOW]].map(b => [b[0] - 2.5, ...b.slice(1)]),
  dragon: [[0,0,0,2.2,.4,1.4,'#8C94A3',1],[0,.4,0,.4,1,.4,'#C3CAD6'],[0,1.4,0,2.6,.9,1,'#5B4BC4'],[-1.8,1.6,0,1.1,.5,.6,'#5B4BC4'],[-2.6,1.8,0,.7,.3,.4,'#8E80EA'],[1.5,1.9,0,.6,1.2,.6,'#5B4BC4'],[2.1,2.8,0,1.3,.7,.8,'#5B4BC4'],[2.95,2.8,0,.5,.4,.6,'#8E80EA'],[2.2,3.1,.41,.25,.2,.06,YELLOW],[1.6,3.5,.25,.5,.35,.2,'#F1E6CF'],[1.6,3.5,-.25,.5,.35,.2,'#F1E6CF'],[0,2.2,1.1,1.7,.2,1.4,'#8E80EA'],[-.2,2.5,2.2,1.3,.2,1.1,'#B9AEFF'],[0,2.2,-1.1,1.7,.2,1.4,'#8E80EA'],[-.2,2.5,-2.2,1.3,.2,1.1,'#B9AEFF'],[.2,2.3,0,.5,.8,.5,ORANGE],[.2,3.1,0,.4,.4,.4,YELLOW]],
  king: [[0,0,0,2.6,.4,1.6,'#8C94A3',1],[-.4,.4,0,.5,1,.5,INK],[.4,.4,0,.5,1,.5,INK],[0,1.3,0,1.4,1.5,.8,'#9AA3B2'],[0,1.4,.03,1.44,.25,.82,YELLOW],[-1,2.3,0,.7,.55,.9,'#6F7887'],[1,2.3,0,.7,.55,.9,'#6F7887'],[-1,1.4,0,.4,.9,.5,INK],[1.1,2.3,.6,.4,.45,1,INK],[1.1,1.9,1.2,.25,3,.25,'#D8324A'],[1.1,2.7,1.2,.8,.2,.35,YELLOW],[0,.5,-.6,2,2.35,.25,'#A3142A'],[0,2.8,0,.9,.85,.8,'#F6DDB5'],[-.2,3.2,.4,.14,.16,.06,INK],[.2,3.2,.4,.14,.16,.06,INK],[0,2.2,-.55,1.05,1.5,.4,'#FFFFFF'],[0,3.65,0,1.05,.25,.95,YELLOW],[-.4,3.9,.3,.22,.35,.22,YELLOW],[0,3.9,.3,.22,.5,.22,YELLOW],[.4,3.9,.3,.22,.35,.22,YELLOW],[-.4,3.9,-.3,.22,.35,.22,YELLOW],[.4,3.9,-.3,.22,.35,.22,YELLOW],[-1.5,2.3,-.85,1,1.3,.15,'#D8324A'],[1.5,2.3,-.85,1,1.3,.15,'#D8324A'],[-2.3,2.9,-.85,.7,1.4,.15,'#A3142A'],[2.3,2.9,-.85,.7,1.4,.15,'#A3142A']],
  lightbike: [[0,0,0,5.6,.2,1.8,INK],[-1,.2,0,1.5,1.5,.6,'#2A2D35'],[-1,.6,0,.7,.7,.7,'#F2A02C'],[1.7,.2,0,1.5,1.5,.6,'#2A2D35'],[1.7,.6,0,.7,.7,.7,'#F2A02C'],[.35,.9,0,2.6,.7,.8,INK],[.35,1.25,0,2.7,.15,.86,'#F2A02C'],[.2,1.6,0,1.3,.6,.6,'#2A2D35'],[.9,2,0,.6,.6,.6,INK],[1.21,2.2,0,.06,.2,.5,'#F2A02C'],[-2.3,.2,0,1,1.9,.2,'#FFC766']],
  paddle: [[0,0,0,2.4,.4,1.4,BLUE,1],[0,.4,0,.6,1.7,.5,'#C98F55'],[0,2.1,0,1.8,.5,.5,'#E0362C'],[0,2.6,0,2.8,1.8,.5,'#E0362C'],[0,4.4,0,1.8,.5,.5,'#E0362C'],[1.9,.4,.9,.7,.7,.7,'#FFFFFF']],
  torii: [[-1.5,0,0,.6,3.6,.6,'#D8322A'],[1.5,0,0,.6,3.6,.6,'#D8322A'],[0,2.5,0,4,.4,.5,'#D8322A'],[0,3.6,0,4.8,.5,.8,'#D8322A'],[0,4.1,0,5.4,.35,1,INK,1],[0,2.9,0,.5,.7,.4,YELLOW],[-1.5,0,0,1,.4,1,INK],[1.5,0,0,1,.4,1,INK]],
  crane: [[0,0,0,2,.3,1.4,'#4C86F0',1],[0,.3,0,.3,.9,.3,'#B9C6DA'],[0,1.2,0,1.6,.7,.8,'#FFFFFF'],[1,1.7,0,.5,1.5,.4,'#FFFFFF'],[1.5,3,0,1,.4,.4,'#E0362C'],[-1.1,1.6,0,.8,.4,.5,'#FFFFFF'],[-1.7,1.9,0,.6,.4,.4,'#E0362C'],[-.1,1.9,1,1,.3,1.2,'#FFFFFF'],[-.1,2.2,1.9,.8,.3,.9,'#E0362C'],[-.1,1.9,-1,1,.3,1.2,'#FFFFFF'],[-.1,2.2,-1.9,.8,.3,.9,'#E0362C']],
  car: [[0,.5,0,4.6,.9,2.2,ORANGE],[-.3,1.4,0,2.4,.9,1.9,'#BFE0F5'],[-.3,2.3,0,2.4,.25,1.9,ORANGE,1],[-1.4,0,0,1,1,2.5,INK],[1.4,0,0,1,1,2.5,INK],[2.3,.8,.6,.2,.4,.5,YELLOW],[2.3,.8,-.6,.2,.4,.5,YELLOW]],
  hand: [[-.6,0,0,2,1,1.6,'#E0362C',1],[-.6,1,0,1.7,1.9,1.3,'#F6DDB5'],[1.1,2.2,0,2.2,.6,.6,'#F6DDB5'],[-.8,2.9,0,.6,1.4,.6,'#F6DDB5'],[.5,1.6,0,.7,.5,1.1,'#EACB9B'],[.5,1.05,0,.6,.5,1.1,'#EACB9B']],
  cat: [[0,0,0,1.8,1.7,1.4,'#F59A3C'],[0,.2,.7,1,1.1,.15,'#FFF3DF'],[0,1.7,0,2.6,1.9,1.9,'#F59A3C'],[-.9,3.6,0,.7,.6,.6,'#F59A3C'],[.9,3.6,0,.7,.6,.6,'#F59A3C'],[-.6,2.6,.95,.3,.45,.1,INK],[.6,2.6,.95,.3,.45,.1,INK],[0,2.2,.95,.4,.25,.15,'#FF7FA3'],[1.2,.2,-.6,.5,2,.5,'#D9791F'],[-1.2,1.1,.2,.5,1.4,.5,'#F59A3C']],
  hammer: [[0,0,0,4.6,.5,2.6,'#6B432A'],[-.3,.5,0,.6,2.9,.6,'#A86B3C'],[-.2,3.2,0,2.6,1,1.1,'#8E97A6'],[1.4,3.05,0,.6,1.3,1.4,'#6F7887'],[1.5,.5,.6,.35,.9,.35,'#C3CAD6'],[1.5,1.4,.6,.6,.15,.6,'#C3CAD6']],
  neon: [[0,0,0,2.2,.3,1.4,'#9AA3B2',1],[0,.3,0,.6,.5,.4,'#9AA3B2'],[0,.8,0,4.6,3.1,.4,INK],[0,3.65,.22,4.6,.25,.2,'#FF3DB8'],[0,.8,.22,4.6,.25,.2,'#22D3EE'],[-2.18,1.05,.22,.25,2.6,.2,'#C13BE8'],[2.18,1.05,.22,.25,2.6,.2,YELLOW],[-1.3,1.3,.22,.4,.8,.2,'#FF3DB8'],[-.65,1.3,.22,.4,1.7,.2,ORANGE],[0,1.3,.22,.4,1.1,.2,YELLOW],[.65,1.3,.22,.4,2,.2,'#5DE07A'],[1.3,1.3,.22,.4,1.4,.2,'#22D3EE']],
  mic: [[0,0,0,2.6,.4,1.8,'#1F7A3D',1],[0,.4,0,.4,1.3,.4,'#9AA3B2'],[0,1.7,0,1.9,.3,.7,INK],[-.95,1.7,0,.25,1.5,.6,INK],[.95,1.7,0,.25,1.5,.6,INK],[0,2,0,1.3,1,1.2,'#4FD675'],[0,3,0,1.5,.25,1.4,INK],[0,3.25,0,1.4,1.3,1.3,'#C3CAD6',1],[0,3.6,.62,1.42,.14,.1,'#8E97A6'],[0,4,.62,1.42,.14,.1,'#8E97A6']],
  note: [[0,0,0,2.4,.4,1.2,'#C3CAD6',1],[0,.4,0,2.8,3.6,.5,'#F2C230'],[0,3.5,.27,2.8,.5,.1,INK],[-.2,2.8,.27,1.8,.22,.1,INK],[-.2,2.2,.27,1.8,.22,.1,INK],[-.5,1.6,.27,1.2,.22,.1,INK],[1.8,.4,.5,.6,.6,.6,ORANGE]],
};
const stack = a => [[0,0,0,2.4,.9,1.6,a],[.3,.9,0,1.8,.9,1.6,'#FFFFFF'],[-.1,1.8,0,1.6,.9,1.2,a,1]];

/* ---------- the hall ---------- */
function buildHall() {
  const m = new Mesh(), w = rgb(WHITE);
  // side walls, back wall, and an end wall with a hole where the mirror goes
  m.face([[-HW, 0, ZS], [-HW, 0, ZE], [-HW, H, ZE], [-HW, H, ZS]], w, WALL); m.face([[HW, 0, ZE], [HW, 0, ZS], [HW, H, ZS], [HW, H, ZE]], w, WALL);
  m.face([[HW, 0, ZS], [-HW, 0, ZS], [-HW, H, ZS], [HW, H, ZS]], w, WALL);
  const M = MIRROR, end = (a, b, c, d) => m.face([[a, b, ZE], [c, b, ZE], [c, d, ZE], [a, d, ZE]], w, WALL);
  end(-HW, 0, -M.w, H); end(M.w, 0, HW, H); end(-M.w, M.y1, M.w, H);
  // ceiling with a glowing skylight down the middle
  m.face([[-HW, H, ZE], [HW, H, ZE], [HW, H, ZS], [-HW, H, ZS]], w);
  m.face([[-2.4, H - .02, ZE], [2.4, H - .02, ZE], [2.4, H - .02, ZS], [-2.4, H - .02, ZS]], [255, 255, 255], GLOW);
  for (const s of [-1, 1]) { m.box(s * 2.5, H - .35, (ZS + ZE) / 2, .22, .35, ZS - ZE, WHITE); m.box(s * (HW - .06), 0, (ZS + ZE) / 2, .12, .34, ZS - ZE, '#DCE4EF'); }
  // columns and beams between the bays, with crystals hanging off each beam
  const tints = ['#DDEBFF', '#EADFFF', '#D8F5F2', '#FFE6EF'];
  for (let r = 0; r <= ROWS; r++) {
    const z = rowZ(r) + BAY / 2;
    if (z - .4 > ZE) {
      m.box(0, H - .5, z, HW * 2, .5, .45, WHITE);
      for (const s of [-1, 1]) { m.box(s * (HW - .22), 0, z, .44, H - .5, .7, WHITE, WALL); m.box(s * (HW - .3), 0, z, .6, .5, .95, '#EDF2F9'); m.box(s * (HW - .3), H - .95, z, .6, .45, .95, '#EDF2F9'); }
      if (r) for (let k = 0; k < 5; k++) { const x = (k - 2) * .62, l = .75 + .55 * (1 - abs(k - 2) / 2), y = H - .75 - l; m.box(x, y + l - .05, z, .03, .3, .03, '#C9D5E6'); m.shard(x, y, z, .15, l, 0, 0, tints[(k + r) % 4]); }
    }
  }
  // studded plates along both walls, tinted by whichever piece hangs above
  for (const s of [-1, 1]) m.box(s * 4.7, 0, (ZS + ZE) / 2, 2.6, .05, ZS - ZE, PLATE);
  for (let z = ZS - .5; z > ZE + .3; z -= .65) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const near = stops.find(t => t.s === s && abs(t.z - z) < 1.7);
    m.cyl(s * (3.72 + k * .65), .05, z, .19, .09, near ? near.g.accent : '#EFF4FB');
  }
  // frames and plinths
  for (const t of stops) if (!t.end) {
    const { s, z, g } = t, x = s * (HW - .1), y0 = PY - PH / 2, y1 = PY + PH / 2, e = .2;
    m.box(x, y0 - e, z, .2, e, PW + e * 2, '#F2F7FF', CRYSTAL); m.box(x, y1, z, .2, e, PW + e * 2, '#F2F7FF', CRYSTAL);
    for (const q of [-1, 1]) { m.box(x, y0, z + q * (PW + e) / 2, .2, PH, e, '#F2F7FF', CRYSTAL);
      for (const y of [y0 - .3, y1 - .1]) m.box(s * (HW - .16), y, z + q * (PW / 2 + .1), .32, .4, .4, g.accent); }
    const px = s * 4.95, pz = z - 3.05;
    m.box(px, .05, pz, 1.15, .12, 1.15, '#EDF2F9'); m.box(px, .17, pz, .95, .78, .95, WHITE); m.box(px, .95, pz, 1.1, .1, 1.1, g.accent);
    const G = .2; m.xf = (p, pos) => s < 0 ? [p[2] * (pos ? G : 1) + (pos ? px : 0), p[1] * (pos ? G : 1) + (pos ? 1.05 : 0), -p[0] * (pos ? G : 1) + (pos ? pz : 0)]
      : [-p[2] * (pos ? G : 1) + (pos ? px : 0), p[1] * (pos ? G : 1) + (pos ? 1.05 : 0), p[0] * (pos ? G : 1) + (pos ? pz : 0)];
    for (const [bx, by, bz, bw, bh, bd, bc, studs] of MODELS[g.model] || stack(g.accent)) {
      m.box(bx, by, bz, bw, bh, bd, bc);
      if (studs) { const nx = max(1, floor(bw / .8)), nz = max(1, floor(bd / .8)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) m.cyl(bx + (i - (nx - 1) / 2) * .8, by + bh, bz + (j - (nz - 1) / 2) * .8, .24, .16, bc); }
    }
    m.xf = null;
  }
  // mirror frame
  for (const s of [-1, 1]) { m.box(s * (M.w + .15), 0, ZE + .15, .3, M.y1 + .3, .3, '#F2F7FF', CRYSTAL); for (const y of [0, M.y1 - .1]) m.box(s * (M.w + .15), y, ZE + .22, .5, .45, .44, s < 0 ? ORANGE : BLUE); }
  m.box(0, M.y1, ZE + .15, M.w * 2, .3, .3, '#F2F7FF', CRYSTAL);
  // crystals growing in the corners, and in any empty bay
  const cluster = (x, z, k) => [[0, 0, .34, 2.3, .15, .1], [.5, .2, .24, 1.5, .4, .1], [-.45, .25, .22, 1.3, -.4, .2], [.1, .55, .2, 1, .05, .4], [-.2, -.45, .22, 1.6, -.2, -.3]]
    .forEach(([a, b, r, h, lx, lz], j) => m.shard(x + a * k, -.1, z + b * k, r * k, h * k, lx * k, lz * k, tints[j % 4]));
  cluster(-4.6, ZE + 1.3, 1.15); cluster(4.6, ZE + 1.3, 1.15); solids.push([-4.6, ZE + 1.3, 1.3], [4.6, ZE + 1.3, 1.3]);
  for (const [s, n] of [[-1, hung.left], [1, hung.right]]) for (let r = n; r < ROWS; r++) { const z = rowZ(r); cluster(s * 4.9, z, 1.5); solids.push([s * 4.9, z, 1.5]); }
  // SIDE QUESTS, in bricks, hanging over the entrance: one line, or two on a tall screen
  const F = { S: '1111110000111110000111111', I: '1111100100001000010011111', D: '1111010001100011000111110', E: '1111110000111101000011111', Q: '0111010001100010111000011', U: '1000110001100011000101110', T: '1111100100001000010000100' };
  const u = .13, hues = [ORANGE, BLUE, INK, YELLOW], tall = innerHeight > innerWidth, base = tall ? 4.8 : 5.35, cells = n => n * 6 - 1;
  const words = tall ? [['SIDE', -cells(4) / 2, 7], ['QUESTS', -cells(6) / 2, 0]] : [['SIDE', -31, 0], ['QUESTS', -4, 0]]; // word, left edge, how far up
  let c = 0; for (const [word, left, up] of words) for (const ch of word) { const hue = hues[c++ % 4], at = left + (c - 1 - (word === 'SIDE' ? 0 : 4)) * 6;
    [...F[ch]].forEach((on, k) => { if (on === '1') { const x = (at + k % 5 + .5) * u, y = base + (up - floor(k / 5)) * u; m.box(x, y, -3, u, u, .22, hue); m.cyl(x, y + u / 2, -2.89, u * .3, .04, hue, 6, true); } }); }
  const top = base + (tall ? 8 : 1) * u, side = tall ? 1.24 : 3.5;
  for (const x of [-side, side]) m.box(x, top, -3, .03, H - top, .03, '#C9D5E6');
  return m.upload();
}

const solids = stops.filter(t => !t.end).map(t => [t.s * 4.95, t.z - 3.05, 1.05]);

/* ---------- the visitor: five parts, each modelled around its own joint ---------- */
function buildVisitor() {
  const part = f => { const m = new Mesh(); f(m); return m.upload(); };
  const leg = m => { m.box(0, -.56, 0, .27, .56, .3, '#23262E'); m.box(0, -.565, -.05, .29, .14, .42, '#FFFFFF'); };
  const arm = m => { m.box(0, -.46, 0, .17, .5, .22, ORANGE); m.box(0, -.6, 0, .15, .14, .18, YELLOW); };
  return { body: part(m => {
      m.box(0, .56, 0, .58, .1, .3, '#23262E'); m.box(0, .66, 0, .62, .58, .34, ORANGE); m.box(0, .72, .25, .42, .44, .18, BLUE); m.box(0, .8, .36, .26, .16, .06, YELLOW);
      m.cyl(0, 1.24, 0, .13, .06, YELLOW, 10); m.cyl(0, 1.3, 0, .25, .38, YELLOW, 14);
      m.cyl(0, 1.58, .02, .275, .16, INK, 14); m.box(0, 1.42, .16, .48, .2, .2, INK); m.cyl(0, 1.74, .02, .12, .07, INK, 10);
      for (const s of [-1, 1]) m.box(s * .09, 1.47, -.24, .05, .08, .03, INK); m.box(0, 1.37, -.24, .13, .03, .03, INK);
    }), leg: part(leg), arm: part(arm) };
}

/* ---------- shaders ---------- */
const program = (vs, fs) => {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); gl.attachShader(p, o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); }
  gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
};
const FOG = `const vec3 AIR=vec3(.945,.962,.984); vec3 fog(vec3 c,float d){return mix(AIR,c,exp(-d*d/3600.));}
// the opening in the mirror: rim() is below zero inside it. I is the mirror's z and the radius: above zero keeps the inside, below zero the outside
uniform vec2 I;
float rim(vec2 p,float r){ p.y=abs(p.y)-2.2; float a=atan(p.y,p.x); return length(p)*(1.+.035*sin(a*5.+r*3.)+.02*sin(a*8.-r*5.))-r; }
void cut(vec3 E,vec3 P){ if(I.y==0.) return; float e=rim(mix(E,P,(I.x-E.z)/(P.z-E.z)).xy,abs(I.y)); if(I.y>0.?e>0.:e<0.) discard; }\n`;

function makeSolid() { return program(`
layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec4 c;
uniform mat4 VP,W; out vec3 P,N; flat out vec3 C; flat out int m;
void main(){ vec4 w=W*vec4(a,1.); P=w.xyz; N=mat3(W)*n; C=c.rgb/255.; m=int(c.a+.5); gl_Position=VP*w; }`, FOG + `
in vec3 P,N; flat in vec3 C; flat in int m; uniform vec3 E; uniform float A; out vec4 o;
float seam(float x){ float w=fwidth(x)+.001; float d=abs(fract(x-.5)-.5); return (1.-smoothstep(0.,w*1.5,d-.004))*clamp(.16/w,0.,1.); }
void main(){
  vec3 n=normalize(N), V=normalize(E-P), c=C; float d=length(E-P), a=1.; cut(E,P);
  if(m==5){ o=vec4(fog(c,d*.6),1.); return; }
  if(m==2){ float u=(abs(n.x)>.5?P.z:P.x)/1.6, v=P.y/.55, r=floor(v); c*=1.-.09*max(seam(v),seam(u+.5*mod(r,2.))); }
  float l=.875+.09*n.y+.12*max(dot(n,normalize(vec3(.35,.8,.45))),0.)+.05*abs(n.x);
  float wall=min(${HW.toFixed(1)}-abs(P.x),${H.toFixed(1)}-P.y);
  if(abs(n.y)<.5) l*=mix(.84,1.,smoothstep(0.,1.6,P.y))*mix(.93,1.,smoothstep(0.,1.2,${H.toFixed(1)}-P.y));
  else l*=mix(.86,1.,smoothstep(0.,1.5,wall));
  c*=l;
  if(m==4){ float f=dot(n,V); vec3 rain=.5+.5*cos(6.283*(f*.8+P.y*.12+vec3(0.,.33,.67))); c=mix(c,rain,.2)+.3*pow(1.-abs(f),2.); }
  if(m==3){ c*=1.-.07*max(seam(P.x/1.6+.5),seam(P.z/1.6)); a=mix(.66,.93,clamp(V.y*1.5,0.,1.)); }
  else { float s=pow(max(dot(reflect(-V,n),normalize(vec3(.2,.85,.35))),0.),36.); c+=s*(m==4?.5:.22); }
  o=vec4(fog(c,d),A*a);
}`); }

// pictures, signs, soft shadows and mirror glass are all single quads
function makeQuad() { return program(`
uniform mat4 VP; uniform vec3 O,U,V; uniform vec4 R; out vec2 q,t; out vec3 P;
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1); t=R.xy+q*R.zw; P=O+U*q.x+V*q.y; gl_Position=VP*vec4(P,1.); }`, FOG + `
in vec2 q,t; in vec3 P; uniform sampler2D T,S; uniform float X; uniform int M; uniform vec4 K; uniform vec3 E; out vec4 o;
void main(){ float d=length(E-P); cut(E,P);
  if(M==1){ float r=length(q-.5)*2.; o=vec4(K.rgb,K.a*pow(max(1.-r,0.),1.6)*exp(-d*d/3600.)); return; }
  if(M==2){ vec4 c=texture(T,t); o=vec4(fog(c.rgb,d),c.a); return; }
  float x=t.x+X, way=X<0.?-1.:1., over=step(.5,abs(x-.5));
  vec3 was=texture(T,vec2(x,t.y)).rgb, now=texture(S,vec2(x-way,t.y)).rgb, pic=X==0.?was:mix(was,now,over);
  if(X!=0.) pic+=.5*smoothstep(.02,.0,min(abs(x),abs(x-1.)));
  vec3 c=M==3?K.rgb:mix(K.rgb,pic,K.a);
  float g=q.x+q.y*.45, s=dot(E-P,vec3(.09,0.,.09)); g=fract(g*.6+s);
  float sheen=.13*smoothstep(.0,.04,g)*smoothstep(.2,.16,g)+.07*smoothstep(.23,.25,g)*smoothstep(.31,.29,g);
  vec2 b=min(q,1.-q)*vec2(1.6,1.); sheen+=.22*(1.-smoothstep(.0,.014,min(b.x,b.y)));
  if(M==3){ o=vec4(K.rgb,K.a+sheen*.8); if(X>0.){ // X is the size of the opening: clear inside, a bright rainbow edge
      float e=rim(P.xy,X), glow=exp(-abs(e)*9.); vec3 rain=.6+.4*cos(6.283*(atan(P.y-2.2,P.x)*.32+X*.3+vec3(0.,.33,.67)));
      o=vec4(mix(K.rgb,mix(rain,vec3(1.),smoothstep(.5,1.,glow)),glow),max(e<0.?0.:o.a,glow)); } return; }
  o=vec4(fog(c+sheen,d),1.); }`); }

/* ---------- 4x4 matrices, column-major ---------- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const flipY = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], flipZ = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 2 * ZE, 1];
const turn = (x, y, z, h) => [cos(h), 0, sin(h), 0, 0, 1, 0, 0, -sin(h), 0, cos(h), 0, x, y, z, 1];
const swing = (x, y, a) => [1, 0, 0, 0, 0, cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, x, y, 0, 1];

/* ---------- state ---------- */
const me = { x: 0, z: START, h: 0, walk: 0, amp: 0 };
const cam = { yaw: 0, pitch: .2, p: [0, 5.2, 8.4], t: [0, 2.6, -8] };
const keys = new Set();
let near = -1, focus = false, path = [], aim = null, look = 0, raf = 0, last = 0, stuck = 0, scale = 1, slow = 0, hall = false, moved = 0, thru = null;
let G, view = { f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0], k: 1, a: 1 };
const wake = () => { if (!raf && hall) { last = performance.now(); raf = requestAnimationFrame(frame); } };

/* ---------- walking ---------- */
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
function enter(then = -1) { thru = { then }; at = then; path = []; aim = null; focus = false; stuck = 0; wake(); } // into the mirror, then on to a stop if one is given
const opening = () => { const k = clamp((3.2 - hypot(max(abs(me.x) - 1.5, 0), max(me.z - ZE, 0))) / 1.8, 0, 1); return 3.7 * k * k * (3 - 2 * k); }; // radius, 3.7 covers the whole mirror
function goTo(i) {
  if (thru) { thru.then = i; return; }
  const t = stops[i], [x, z] = t.spot, dz = z - me.z, lane = clamp(me.x, -1.2, 1.2);
  path = abs(dz) > 3.5 ? [[lane, me.z + sign(dz) * min(2, abs(dz) / 3)], [clamp(x, -1.2, 1.2), z - sign(dz) * 1.6], [x, z]] : [[x, z]];
  aim = i; focus = false; look = 0; stuck = 0; wake();
}
function step(dt) {
  const f = keys.has('f') - keys.has('b'), s = keys.has('r') - keys.has('l');
  let go = 0, want = me.h;
  if (thru) { // the mirror does the walking until you are out the other side
    look *= exp(-6 * dt); cam.yaw = wrap(cam.yaw) * exp(-5 * dt); moved += dt;
    want = abs(me.x) > 1.6 && me.z > ZE && me.z < ZE + 2 ? -sign(me.x) * PI / 2 : atan2(-me.x, 1.5);
    if (me.z > (thru.out ? START : START - LOOP)) go = 5.2; else want = 0;
  } else if (f || s) {
    path = []; aim = null; focus = false; look *= exp(-4 * dt); moved += dt;
    cam.yaw += s * 1.6 * dt * (f < 0 ? -1 : 1); want = cam.yaw + atan2(s, f); go = 4.3;
  } else if (path.length) {
    const [x, z] = path[0], dx = x - me.x, dz = z - me.z, d = hypot(dx, dz); moved += dt;
    if (d < .15 || stuck > .6) { path.shift(); stuck = 0; if (!path.length && aim !== null) { focus = !stops[aim].end; } }
    else { want = atan2(dx, -dz); go = min(aim === null ? 4.3 : 6.2, d / dt); }
    cam.yaw += wrap(want - cam.yaw) * (1 - exp(-(path.length ? 2.2 : 0) * dt));
  } else if (aim !== null) { want = stops[aim].face; if (stops[aim].end) cam.yaw += wrap(-.34 - cam.yaw) * (1 - exp(-4 * dt)); }
  me.h += wrap(want - me.h) * (1 - exp(-12 * dt));
  const ox = me.x, oz = me.z;
  if (go) { me.x += sin(want) * go * dt; me.z -= cos(want) * go * dt; }
  for (const [x, z, r] of solids) { const dx = me.x - x, dz = me.z - z, d = hypot(dx, dz); if (d < r && d > .001) { me.x = x + dx / d * r; me.z = z + dz / d * r; } }
  me.x = clamp(me.x, -5.1, 5.1); if (!thru) { if (me.z < ZE + 1.1 && abs(me.x) < 1.7 && go && cos(want) > .3) enter(); else me.z = clamp(me.z, ZE + .9, ZS - 1.2); }
  const real = hypot(me.x - ox, me.z - oz); if (path.length) stuck = real < go * dt * .2 ? stuck + dt : 0;
  me.walk += real * 3.4; me.amp += ((go ? .75 : 0) - me.amp) * (1 - exp(-12 * dt));

  let best = -1, bd = 3.3;
  stops.forEach((t, i) => { const d = hypot(me.x - t.near[0], me.z - t.near[1]); if (d < bd) { bd = d; best = i; } });
  if (aim !== null) best = path.length ? -1 : aim;
  if (thru) best = -1;
  near = best;
  if (near < 0) focus = false;
  if (moved > 3 || near >= 0) $('hint').classList.add('gone');
  return go;
}

/* ---------- camera ---------- */
const fov = () => view.a < .8 ? 1.2 : .95;
function camera(dt) {
  let p, t;
  if (focus) {
    const s = stops[near], k = tan(fov() / 2), d = clamp(max(PH * .5 * 1.85 / k, PW * .5 * 1.12 / (k * view.a)), 3.4, 10), drop = view.a < .8 ? 1.25 : .56, side = innerHeight <= 480 ? sign(s.u[2]) * 1.5 : 0; // short screens: picture right, plaque left
    p = [s.c[0] + s.n[0] * d, s.c[1] - drop + .25, s.c[2] - side]; t = [s.c[0], s.c[1] - drop, s.c[2] - side];
  } else {
    const y = cam.yaw + look, d = view.a < .8 ? 5.4 : 4.7, q = cam.pitch;
    t = [me.x + sin(y) * 1.4, 1.9, me.z - cos(y) * 1.4];
    p = [clamp(me.x - sin(y) * d * cos(q), -HW + .9, HW - .9), 1.75 + d * sin(q), clamp(me.z + cos(y) * d * cos(q), ZE + .5, ZS - .4)];
    if (thru) p = [clamp(p[0], -1.5, 1.5), min(p[1], 3.8), min(me.z + cos(y) * d * cos(q), thru.out ? ZS - .2 : 1e3)]; // fit through the frame
  }
  const e = still.matches ? 1 : 1 - exp(-(focus ? 4 : 6.5) * dt); let move = 0;
  for (let i = 0; i < 3; i++) { const a = (p[i] - cam.p[i]) * e, b = (t[i] - cam.t[i]) * e; cam.p[i] += a; cam.t[i] += b; move = max(move, abs(p[i] - cam.p[i]), abs(t[i] - cam.t[i])); }
  if (thru && !thru.out && cam.p[2] < ZE - .2) { me.z += LOOP; cam.p[2] += LOOP; cam.t[2] += LOOP; thru.out = true; } // same view, one hall back
  if (thru && thru.out && me.z <= START + .01) { const { then } = thru; thru = null; at = -1; if (then >= 0) goTo(then); }
  return move;
}

/* ---------- drawing ---------- */
function solidPass(VP, eye, flip, withFloor, iris = [0, 0], alone = false) {
  const { solid, quad } = G; gl.frontFace(flip ? gl.CW : gl.CCW);
  gl.useProgram(solid.p); gl.uniformMatrix4fv(solid.u.VP, false, VP); gl.uniform3fv(solid.u.E, eye); gl.uniform1f(solid.u.A, 1); gl.uniform2fv(solid.u.I, iris);
  const draw = (mesh, w) => { gl.uniformMatrix4fv(solid.u.W, false, w); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0); };
  if (withFloor) { gl.enable(gl.BLEND); draw(G.floor, ident); gl.disable(gl.BLEND); }
  draw(G.hall, ident);
  if (!alone) {
  const a = sin(me.walk) * me.amp, bob = abs(cos(me.walk)) * me.amp * .06, B = turn(me.x, (abs(me.x) > 3.3 ? .1 : 0) + bob, me.z, me.h), V = G.visitor;
  draw(V.body, B); draw(V.leg, mul(B, swing(-.15, .57, a))); draw(V.leg, mul(B, swing(.15, .57, -a))); draw(V.arm, mul(B, swing(-.4, 1.18, -a))); draw(V.arm, mul(B, swing(.4, 1.18, a)));
  }
  gl.useProgram(quad.p); gl.bindVertexArray(G.empty); gl.uniformMatrix4fv(quad.u.VP, false, VP); gl.uniform3fv(quad.u.E, eye); gl.uniform2fv(quad.u.I, iris);
  const q = (mode, o, u, v, k, tex, r = [0, 0, 1, 1]) => { gl.uniform1i(quad.u.M, mode); gl.uniform3fv(quad.u.O, o); gl.uniform3fv(quad.u.U, u); gl.uniform3fv(quad.u.V, v); gl.uniform4fv(quad.u.K, k); gl.uniform4fv(quad.u.R, r); gl.bindTexture(gl.TEXTURE_2D, tex || G.blank); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  stops.forEach(t => { if (t.end) return;
    const e = t.slide < 1 ? t.slide * t.slide * (3 - 2 * t.slide) : 0; gl.uniform1f(quad.u.X, e * t.dir || 0);
    if (e) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.to); gl.activeTexture(gl.TEXTURE0); }
    q(0, t.o, t.u, t.v, [...rgb(t.g.accent).map(v => v / 255), t.tex ? 1 : 0], t.tex); });
  gl.uniform1f(quad.u.X, 0);
  gl.enable(gl.BLEND); gl.depthMask(false);
  stops.forEach((t, i) => {
    const r = [0, 1 - (i + 1) / stops.length, 1, 1 / stops.length];
    if (t.end) return q(2, [-2.4, MIRROR.y1 + .5, ZE + .03], [4.8, 0, 0], [0, .6, 0], [0, 0, 0, 0], G.signs, r);
    const x = t.s * (HW - .02), c = rgb(t.g.accent).map(v => v / 255);
    q(1, [x, PY - 2.9, t.z - t.s * 4.2], [0, 0, t.s * 8.4], [0, 5.8, 0], [...c, .3]);          // colour spilling on to the wall
    q(2, [x, 1, t.z - t.s * 2.2], [0, 0, t.s * 4.4], [0, .55, 0], [0, 0, 0, 0], G.signs, r);  // name under the picture
  });
  if (!flip || withFloor) {
    const sh = (x, z, r, a) => q(1, [x - r, abs(x) > 3.3 ? .15 : .012, z + r], [r * 2, 0, 0], [0, 0, -r * 2], [.16, .2, .3, a]);
    if (!alone) sh(me.x, me.z, .75, .6); for (const [x, z] of solids) sh(x, z, 1.25, .4);
  }
  if (!flip) { gl.uniform1f(quad.u.X, alone ? 0 : opening()); q(3, stops.at(-1).o, stops.at(-1).u, stops.at(-1).v, [.86, .92, 1, .1]); }
  gl.depthMask(true); gl.disable(gl.BLEND);
}
function draw() {
  const k = 1 / tan(fov() / 2), [px, py, pz] = cam.p, n = .15, f = 160;
  let fw = cam.t.map((v, i) => v - cam.p[i]), l = hypot(...fw); fw = fw.map(v => v / l);
  let r = [-fw[2], 0, fw[0]]; l = hypot(...r); r = r.map(v => v / l);
  const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]], dot = v => -(v[0] * px + v[1] * py + v[2] * pz);
  Object.assign(view, { f: fw, r, u, k });
  const P = [k / view.a, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0];
  const VP = mul(P, [r[0], u[0], -fw[0], 0, r[1], u[1], -fw[1], 0, r[2], u[2], -fw[2], 0, dot(r), dot(u), -dot(fw), 1]);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const R = fw[2] < .4 ? opening() : 0, full = R > 3.69, iris = [ZS, full ? 0 : R], on = mul(VP, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -LOOP, 1]);
  if (pz - ZE < 34 && fw[2] < .4 && !full) solidPass(mul(VP, flipZ), [px, py, 2 * ZE - pz], true, true, [ZE, -R]); // the room in the end mirror
  if (R) solidPass(mul(on, flipY), [px, -py, pz + LOOP], true, false, iris, true);                                 // the next hall, in its floor
  solidPass(mul(VP, flipY), [px, -py, pz], true, false);                                                           // the room in the floor
  if (R) solidPass(on, [px, py, pz + LOOP], false, true, iris, true);                                              // the next hall
  solidPass(VP, cam.p, false, true);
}

/* ---------- textures ---------- */
function texture(src) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const af = gl.getExtension('EXT_texture_filter_anisotropic'); if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return t;
}
function signs() {
  const w = 512, h = 64, c = el('canvas', { width: w, height: h * stops.length }), x = c.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'middle';
  stops.forEach((t, i) => { x.fillStyle = t.end ? '#2B50E0' : INK; let s = 40; const txt = t.end ? 'walk in' : t.g.title.toUpperCase();
    do x.font = t.end ? `${s}px "Permanent Marker"` : `${s}px "Archivo Black"`; while (x.measureText(txt).width > w - 20 && s-- > 12); x.fillText(txt, w / 2, i * h + h / 2); });
  if (G.signs) gl.deleteTexture(G.signs); G.signs = texture(c);
}
function pictures() { // fetched as you get near them, not all at once
  for (const t of stops) if (!t.end && !t.asked && abs(t.z - cam.p[2]) < 36) { t.asked = true; const im = new Image(); im.onload = () => { t.tex = texture(im); wake(); }; im.src = t.g.img; }
}

/* ---------- closer look: the other pictures slide through the same frame ---------- */
function shot(t, k, dir) {
  const all = picturesOf(t.g), n = all.length; k = (k + n) % n; if (t.end || !t.tex || k === (t.k || 0) || t.slide < 1) return;
  const from = t.k || 0; t.dir = dir || sign(k - from); t.k = k; t.main ||= t.tex;
  const begin = tex => { if (t.k !== k) { if (tex !== t.main) gl.deleteTexture(tex); return; } t.to = tex; t.slide = still.matches ? .999 : .001; wake(); };
  if (!k) return begin(t.main);
  const im = new Image(); im.onload = () => begin(texture(im)); im.onerror = () => { if (t.k === k) { t.k = from; wake(); } }; im.src = all[k][0]; wake();
}
function slides(dt) {
  let busy = false;
  for (const t of stops) {
    if (t.slide < 1) { t.slide += dt / .4; busy = true; if (t.slide >= 1) { if (t.tex !== t.main) gl.deleteTexture(t.tex); t.tex = t.to; t.to = null; } }
    else if (t.k && !(focus && stops[near] === t)) { shot(t, 0, -1); busy = true; }   // put the first picture back when you walk off
  }
  return busy;
}
const flick = d => shot(stops[near], (stops[near].k || 0) + d, d);
function arrows() { // keep the two buttons on the edges of the frame
  const on = focus && !!stops[near].g.shots; for (const [id, q] of [['shotPrev', 0], ['shotNext', 1]]) {
    const b = $(id); b.hidden = !on; if (!on) continue;
    const t = stops[near], d = [0, 1, 2].map(i => t.o[i] + t.u[i] * q + t.v[i] * .5 - cam.p[i]), dot = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2], w = dot(view.f);
    const x = (dot(view.r) * view.k / view.a / w + 1) / 2 * innerWidth, y = (1 - dot(view.u) * view.k / w) / 2 * innerHeight;
    b.style.transform = `translate(${clamp(x - 24, 8, innerWidth - 56)}px,${clamp(y - 24, 70, innerHeight - 120)}px)`;
  }
}

/* ---------- frame loop: runs only while something is changing ---------- */
function frame(now) {
  raf = 0; const gap = now - last, dt = clamp(gap / 1000, .001, .05); last = now;
  const go = step(dt), move = camera(dt), busy = slides(dt); pictures(); draw(); plaque(); arrows();
  slow = gap > 26 && gap < 200 ? slow + 1 : max(0, slow - 1); if (slow > 30 && scale > .5) { scale *= .8; slow = 0; resize(); }
  if (go || busy || thru || path.length || move > .002 || me.amp > .01 || (aim !== null && (abs(wrap(stops[aim].face - me.h)) > .01 || (stops[aim].end && abs(wrap(-.34 - cam.yaw)) > .01)))) raf = requestAnimationFrame(frame);
}
function resize() {
  const w = innerWidth, h = innerHeight, d = min(devicePixelRatio || 1, 2) * scale;
  canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); view.a = w / h; gl.viewport(0, 0, canvas.width, canvas.height); wake();
}

/* ---------- plaque and tour ---------- */
let shown = null;
function plaque() {
  const k = near < 0 ? 0 : stops[near].k || 0, key = near + '|' + focus + '|' + k; if (key === shown) return; const fresh = !shown || shown.split('|')[0] !== String(near); shown = key;
  $('plaque').hidden = near < 0; $('count').textContent = `${near < 0 ? '–' : near + 1} / ${stops.length}`;
  if (near < 0) return;
  const { g, end } = stops[near]; $('pLook').textContent = end ? 'WALK IN' : focus ? 'STEP BACK' : 'LOOK CLOSER';
  $('plaque').classList.toggle('zoom', focus); $('shots').hidden = !(focus && g.shots); $('pLine').textContent = focus && k ? picturesOf(g)[k][1] : g.line;
  if (focus && g.shots) { if ($('shots').dataset.of !== g.title) { $('shots').dataset.of = g.title; thumbs(g, $('shots'), i => shot(stops[near], i)); } press($('shots'), k); }
  if (!fresh) return;
  $('plaque').style.setProperty('--accent', g.accent); $('pMeta').textContent = metaOf(g); $('pTitle').textContent = g.title;
  $('pPlay').hidden = !g.play; if (g.play) $('pPlay').href = g.play; $('pCode').hidden = !g.code; if (g.code) $('pCode').href = g.code; $('pCode').textContent = end ? 'OPEN MY GITHUB' : 'SEE THE CODE';
}
const toggleFocus = () => { if (near >= 0 && stops[near].end) enter(); else if (near >= 0) { focus = !focus; look = 0; wake(); } };
let at = -1;
const tour = d => { const from = aim ?? near; if (from >= 0) at = from; if (d > 0 && from === stops.length - 1) return enter(0); at = at < 0 ? (d > 0 ? 0 : stops.length - 1) : (at + d + stops.length) % stops.length; goTo(at); };

/* ---------- input ---------- */
function pick(ex, ey) { // what is under the pointer: a stop index, or a point on the floor
  const nx = ex / innerWidth * 2 - 1, ny = 1 - ey / innerHeight * 2, d = [0, 1, 2].map(i => view.f[i] + view.r[i] * nx * view.a / view.k + view.u[i] * ny / view.k), p = cam.p;
  let hit = -1, best = 1e9;
  stops.forEach((t, i) => { const ax = t.end ? 2 : 0; if (d[ax] * (t.end ? 1 : -t.n[0]) * (t.end ? -1 : 1) <= 0) return;
    const k = (t.o[ax] - p[ax]) / d[ax], y = p[1] + d[1] * k, w = p[t.end ? 0 : 2] + d[t.end ? 0 : 2] * k, half = t.end ? MIRROR.w : PW / 2;
    if (k > 0 && k < best && abs(w - t.c[t.end ? 0 : 2]) < half && y > t.o[1] - .6 && y < t.o[1] + t.v[1]) { best = k; hit = i; } });
  if (hit >= 0) return { stop: hit };
  if (d[1] < -.02) { const k = -p[1] / d[1], x = p[0] + d[0] * k, z = p[2] + d[2] * k; if (abs(x) < HW && z > ZE && z < ZS) return { floor: [clamp(x, -5, 5), z] }; }
  return null;
}
let grab = null;
canvas.addEventListener('pointerdown', e => { if (e.button) return; grab = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, drag: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (!grab) { const h = e.pointerType === 'mouse' && pick(e.clientX, e.clientY); canvas.classList.toggle('over', !!h && h.stop !== undefined); return; }
  if (!grab.drag && hypot(e.clientX - grab.x, e.clientY - grab.y) < 7) return;
  grab.drag = true; if (focus) return; // a sideways swipe changes the picture
  look = clamp(look - (e.clientX - grab.px) * .005, -PI, PI); cam.pitch = clamp(cam.pitch + (e.clientY - grab.py) * .003, .02, .6); grab.px = e.clientX; grab.py = e.clientY; wake();
});
canvas.addEventListener('pointerup', e => {
  const g = grab; grab = null; if (!g) return;
  if (g.drag && focus) { const dx = e.clientX - g.x; if (abs(dx) > 40) flick(dx < 0 ? 1 : -1); return; }
  if (g.drag) { cam.yaw += look; look = 0; return; }
  const h = pick(e.clientX, e.clientY); if (!h || thru) return;
  if (h.stop !== undefined) { if (h.stop === near && !path.length) { if (focus && stops[near].g.shots) flick(1); else toggleFocus(); } else goTo(h.stop); }
  else if (focus) toggleFocus(); else { path = [h.floor]; aim = null; stuck = 0; wake(); }
});
canvas.addEventListener('pointercancel', () => { grab = null; });
addEventListener('keydown', e => {
  if (!hall || e.metaKey || e.ctrlKey || e.altKey) return;
  if (focus && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { e.preventDefault(); flick(e.code === 'ArrowLeft' ? -1 : 1); return; }
  const k = KEYS[e.code]; if (k) { e.preventDefault(); keys.add(k); wake(); return; }
  if (e.code === 'Escape' && focus) toggleFocus();
  if ((e.code === 'Enter' || e.code === 'KeyE') && !e.target.closest('a,button')) { e.preventDefault(); toggleFocus(); }
});
addEventListener('keyup', e => keys.delete(KEYS[e.code]));
addEventListener('blur', () => keys.clear());
addEventListener('resize', resize);
$('prev').onclick = () => tour(-1); $('next').onclick = () => tour(1); $('pLook').onclick = toggleFocus; $('shotPrev').onclick = () => flick(-1); $('shotNext').onclick = () => flick(1);

/* ---------- switching between the hall and the list ---------- */
function show(on) {
  hall = on; $('museum').hidden = !on; $('list').hidden = on; document.body.classList.toggle('hall', on); $('toggle').textContent = on ? 'LIST' : 'WALK AROUND';
  keys.clear(); if (on) { scrollTo(0, 0); if (!G) start(); resize(); } else { cancelAnimationFrame(raf); raf = 0; }
}
$('toggle').onclick = () => { const on = !hall; history.replaceState(null, '', on ? location.pathname : '#list'); show(on); };
canvas.addEventListener('webglcontextlost', () => { show(false); $('toggle').hidden = true; });

function start() {
  const floorMesh = new Mesh(); floorMesh.face([[-HW, 0, ZS], [HW, 0, ZS], [HW, 0, ZE], [-HW, 0, ZE]], rgb('#F3F7FD'), FLOOR);
  G = { solid: makeSolid(), quad: makeQuad(), hall: buildHall(), floor: floorMesh.upload(), visitor: buildVisitor(), empty: gl.createVertexArray(), blank: gl.createTexture() };
  gl.bindTexture(gl.TEXTURE_2D, G.blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(.945, .962, .984, 1);
  gl.useProgram(G.quad.p); gl.uniform1i(G.quad.u.S, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.blank); gl.activeTexture(gl.TEXTURE0);
  signs(); Promise.all(['40px "Archivo Black"', '40px "Permanent Marker"'].map(f => document.fonts.load(f))).then(() => { signs(); wake(); }, () => {});
  $('hint').textContent = touch ? 'Tap the floor to walk. Drag to look around. Tap a picture to go to it.' : 'Walk with W A S D or the arrow keys. Drag to look around. Click a picture to go to it.';
}
$('toggle').hidden = false;
show(location.hash !== '#list');
})();
