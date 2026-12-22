// Kart Dash: a tiny endless runner. Jump the cones, survive 15 levels.
// Plain canvas, no images, and it only animates while someone is playing.
(() => {
  const canvas = document.getElementById('kart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const hud = document.getElementById('kart-hud');
  const msg = document.getElementById('kart-msg');
  const H = 220, GROUND = 178, MAX_LEVEL = 15, PER_LEVEL = 100;
  let W = 600, dpr = 1;

  const store = {
    get() { try { return +localStorage.getItem('kartBest') || 0; } catch { return 0; } },
    set(v) { try { localStorage.setItem('kartBest', v); } catch {} }
  };

  let state, raf = null, last = 0, best = store.get();

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth || 600;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state) draw();
  }

  function reset() {
    state = { y: 0, vy: 0, obs: [], score: 0, level: 1, t: 0, next: 60, dead: false, won: false, running: false, dash: 0 };
  }

  const speed = () => 5 + (state.level - 1) * 0.55;

  function jump() {
    if (state.dead || state.won) { reset(); start(); return; }
    if (!state.running) { start(); }
    if (state.y === 0) state.vy = 11.5;
  }

  function start() {
    state.running = true; msg.hidden = true;
    last = performance.now();
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function stop() { if (raf) cancelAnimationFrame(raf); raf = null; }

  function spawn() {
    const lv = state.level;
    const kinds = ['cone', 'cone', 'tyres'];
    if (lv >= 6) kinds.push('double');
    if (lv >= 10) kinds.push('tyres', 'double');
    const k = kinds[Math.floor(Math.random() * kinds.length)];
    const o = k === 'cone' ? { k, w: 22, h: 30 } : k === 'tyres' ? { k, w: 30, h: 40 } : { k, w: 52, h: 30 };
    o.x = W + 20;
    state.obs.push(o);
    const gap = Math.max(48, 110 - lv * 4) + Math.random() * 60;
    state.next = gap;
  }

  function loop(now) {
    const dt = Math.min(2, (now - last) / 16.67); last = now;
    const s = state;
    // physics
    s.vy -= 0.62 * dt; s.y = Math.max(0, s.y + s.vy * dt); if (s.y === 0) s.vy = 0;
    s.t += dt; s.dash = (s.dash + speed() * dt) % 40;
    s.next -= dt; if (s.next <= 0) spawn();
    for (const o of s.obs) o.x -= speed() * dt;
    s.obs = s.obs.filter(o => o.x + o.w > -10);
    s.score += 0.25 * dt * (1 + s.level * 0.08);
    s.level = Math.min(MAX_LEVEL, 1 + Math.floor(s.score / PER_LEVEL));
    // collision (kart box)
    const kx = 46, kw = 46, ky = GROUND - s.y, kh = 24;
    for (const o of s.obs) {
      if (o.x < kx + kw - 6 && o.x + o.w > kx + 6 && ky > GROUND - o.h + 4) { s.dead = true; }
    }
    if (s.score >= MAX_LEVEL * PER_LEVEL) s.won = true;
    draw();
    if (s.dead || s.won) {
      const sc = Math.floor(s.score);
      if (sc > best) { best = sc; store.set(best); }
      msg.textContent = s.won ? `All 15 levels cleared! Score ${sc}. Tap to race again.` : `Crashed on level ${s.level}. Score ${sc}. Tap or press space to retry.`;
      msg.hidden = false; raf = null; return;
    }
    raf = requestAnimationFrame(loop);
  }

  // ---------- drawing ----------
  function drawDriver(x, y) {
    // kart body
    ctx.fillStyle = '#FF5A2A';
    ctx.beginPath(); ctx.roundRect(x, y - 18, 46, 14, 5); ctx.fill();
    ctx.fillStyle = '#111'; ctx.fillRect(x + 38, y - 24, 4, 8);            // steering column
    ctx.fillStyle = '#F7E27A'; ctx.fillRect(x - 2, y - 14, 5, 6);          // rear light
    // wheels
    ctx.fillStyle = '#111';
    for (const wx of [x + 9, x + 37]) { ctx.beginPath(); ctx.arc(wx, y - 3, 6, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#888';
    for (const wx of [x + 9, x + 37]) { ctx.beginPath(); ctx.arc(wx, y - 3, 2, 0, Math.PI * 2); ctx.fill(); }
    // body: green & black jersey
    ctx.fillStyle = '#1F7A3A'; ctx.beginPath(); ctx.roundRect(x + 14, y - 38, 18, 22, 5); ctx.fill();
    ctx.fillStyle = '#111'; ctx.fillRect(x + 14, y - 38, 18, 6);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 8px sans-serif'; ctx.fillText('57', x + 17, y - 23);
    // arm to wheel
    ctx.strokeStyle = '#A46C45'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 28, y - 30); ctx.lineTo(x + 39, y - 25); ctx.stroke();
    // head
    ctx.fillStyle = '#A46C45'; ctx.beginPath(); ctx.arc(x + 24, y - 47, 9, 0, Math.PI * 2); ctx.fill();
    // curly hair
    ctx.fillStyle = '#1A1410';
    for (const [hx, hy, r] of [[-7,-52,4],[-3,-56,4.5],[2,-57,4.5],[7,-54,4],[9,-49,3],[-8,-47,3]]) {
      ctx.beginPath(); ctx.arc(x + 24 + hx, y + hy, r, 0, Math.PI * 2); ctx.fill();
    }
    // face: eye + big grin
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + 28, y - 48, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x + 27, y - 44, 3.2, 0.1, Math.PI - 0.4); ctx.stroke();
  }

  function drawObstacle(o) {
    const base = GROUND;
    if (o.k === 'tyres') {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(o.x + 15, base - 6 - i * 13, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#444'; ctx.beginPath(); ctx.ellipse(o.x + 15, base - 6 - i * 13, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    const cone = (cx) => {
      ctx.fillStyle = '#FF5A2A';
      ctx.beginPath(); ctx.moveTo(cx, base - 30); ctx.lineTo(cx + 11, base - 3); ctx.lineTo(cx - 11, base - 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - 6, base - 17, 12, 4);
      ctx.fillStyle = '#111'; ctx.fillRect(cx - 13, base - 4, 26, 4);
    };
    if (o.k === 'cone') cone(o.x + 11); else { cone(o.x + 11); cone(o.x + 39); }
  }

  function draw() {
    const s = state;
    ctx.clearRect(0, 0, W, H);
    // sky + sun
    ctx.fillStyle = '#F4EFE4'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#F7E27A'; ctx.beginPath(); ctx.arc(W - 60, 48, 22, 0, Math.PI * 2); ctx.fill();
    // track
    ctx.fillStyle = '#2E2E2E'; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#fff';
    for (let x = -s.dash; x < W; x += 40) ctx.fillRect(x, GROUND + 18, 20, 4);
    // kerb
    for (let x = -s.dash, i = 0; x < W; x += 20, i++) { ctx.fillStyle = i % 2 ? '#fff' : '#FF5A2A'; ctx.fillRect(x, GROUND, 20, 5); }
    for (const o of s.obs) drawObstacle(o);
    drawDriver(46, GROUND - s.y);
    hud.textContent = `LEVEL ${s.level}/${MAX_LEVEL} · SCORE ${Math.floor(s.score)} · BEST ${best}`;
  }

  // ---------- input ----------
  canvas.addEventListener('pointerdown', e => { e.preventDefault(); jump(); });
  msg.addEventListener('click', jump);
  const wrap = document.getElementById('kart-wrap');
  wrap.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); jump(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state.running && !state.dead) { stop(); state.running = false; msg.textContent = 'Paused. Tap to keep racing.'; msg.hidden = false; } });

  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
  }
  window.addEventListener('resize', size);
  reset(); size(); draw();
})();
