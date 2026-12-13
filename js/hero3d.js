// Landing-page 3D scene: a WhatsApp phone sends documents that fly into client folders,
// while a floating dashboard counts them. three.js from CDN (see importmap in index.html).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { renderDoc } from './docs.js';

const GREEN = '#0f6b4a';

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { tex: t, cv, ctx };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function wrap(ctx, text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

const SCRIPT = [
  { d: 'in', t: 'Namaste Sharma ji 🙏 November GST ke liye: sales bills, purchase bills, bank statement' },
  { d: 'out', doc: 'sales-nov.pdf', fly: 0 },
  { d: 'in', t: '✅ Sales bills mil gaye. Abhi baaki: purchase bills, bank statement' },
  { d: 'in', t: '🔔 Yaad dila rahe hain: purchase bills abhi baaki hain' },
  { d: 'out', doc: 'purchase.jpg', fly: 1 },
  { d: 'out', doc: 'bank-nov.pdf', fly: 2 },
  { d: 'in', t: '✅ Saare documents aa gaye, shukriya!' },
  { d: 'in', t: 'GSTR-3B file ho gaya ✅  Fees ₹1,500', pay: true },
];

export function startHero(container) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { container.classList.add('no-webgl'); return { dispose() {} }; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0.4, 12);

  scene.add(new THREE.HemisphereLight('#e9fff4', '#0b3d2b', 1.1));
  const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(4, 6, 8); scene.add(key);
  const rim = new THREE.DirectionalLight('#7cf0b8', 1.4); rim.position.set(-6, 2, -4); scene.add(rim);

  const world = new THREE.Group(); scene.add(world);

  // ---- phone ----
  const phone = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.3, 4.6, 0.24, 6, 0.28),
    new THREE.MeshPhysicalMaterial({ color: '#111614', metalness: 0.6, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 }));
  phone.add(body);
  const SW = 512, SH = 1050;
  const screen = canvasTex(SW, SH, () => {});
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 4.27), new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false }));
  screenMesh.position.z = 0.125; phone.add(screenMesh);
  world.add(phone);

  let shown = 0;
  function drawScreen(count, pulse = 0) {
    const { ctx } = screen;
    ctx.fillStyle = '#efe7dc'; ctx.fillRect(0, 0, SW, SH);
    ctx.fillStyle = '#075e54'; ctx.fillRect(0, 0, SW, 120);
    ctx.fillStyle = '#9be7bf'; ctx.beginPath(); ctx.arc(60, 72, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#075e54'; ctx.font = '800 24px Helvetica, Arial'; ctx.textAlign = 'center'; ctx.fillText('CA', 60, 81);
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '700 30px Helvetica, Arial'; ctx.fillText('Mehta & Associates', 106, 66);
    ctx.font = '22px Helvetica, Arial'; ctx.fillStyle = '#cde9e1'; ctx.fillText('Business account', 106, 96);
    // bubbles from the bottom up
    const items = SCRIPT.slice(0, count);
    let y = SH - 30;
    ctx.font = '25px Helvetica, Arial';
    for (let i = items.length - 1; i >= 0 && y > 140; i--) {
      const m = items[i];
      const maxW = 340;
      let lines = m.doc ? [m.doc] : wrap(ctx, m.t, maxW - 36);
      const h = (m.doc ? 72 : lines.length * 32 + 26) + (m.pay ? 52 : 0);
      const w = m.doc ? 300 : Math.min(maxW, Math.max(...lines.map(l => ctx.measureText(l).width)) + 36);
      const x = m.d === 'out' ? SW - w - 20 : 20;
      y -= h + 14;
      ctx.fillStyle = m.d === 'out' ? '#d9fdd3' : '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,.12)'; ctx.shadowOffsetY = 2; ctx.shadowBlur = 3;
      roundRect(ctx, x, y, w, h, 16); ctx.fill(); ctx.shadowColor = 'transparent';
      if (m.doc) {
        ctx.fillStyle = m.doc.endsWith('pdf') ? '#e24c3b' : '#5b8def'; roundRect(ctx, x + 16, y + 14, 34, 44, 5); ctx.fill();
        ctx.fillStyle = '#1b1b1b'; ctx.font = '600 25px Helvetica, Arial'; ctx.fillText(m.doc, x + 64, y + 45); ctx.font = '25px Helvetica, Arial';
      } else {
        ctx.fillStyle = '#1b1b1b';
        lines.forEach((l, k) => ctx.fillText(l, x + 18, y + 38 + k * 32));
        if (m.pay) {
          ctx.strokeStyle = '#e3e3e3'; ctx.beginPath(); ctx.moveTo(x + 10, y + h - 50); ctx.lineTo(x + w - 10, y + h - 50); ctx.stroke();
          ctx.fillStyle = '#0b74c4'; ctx.font = '700 25px Helvetica, Arial'; ctx.textAlign = 'center';
          ctx.fillText('UPI se pay karein', x + w / 2, y + h - 16); ctx.textAlign = 'left'; ctx.font = '25px Helvetica, Arial';
        }
      }
      if (i === items.length - 1 && pulse > 0) {
        ctx.strokeStyle = `rgba(37,211,102,${pulse})`; ctx.lineWidth = 4; roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 18); ctx.stroke(); ctx.lineWidth = 1;
      }
    }
    screen.tex.needsUpdate = true;
  }
  drawScreen(1);

  // ---- folders ----
  const folderColors = ['#2fbf71', '#f2a93b', '#5b8def'];
  const folderNames = ['Sales bills', 'Purchase bills', 'Bank statement'];
  const folders = folderNames.map((name, i) => {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: folderColors[i], roughness: 0.55, metalness: 0.05 });
    const back = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.95, 0.06, 3, 0.04), mat); back.position.y = 0.48; g.add(back);
    const tab = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.2, 0.06, 3, 0.04), mat); tab.position.set(-0.32, 1.0, 0); g.add(tab);
    const front = new THREE.Group(); front.position.z = 0.09;
    const fm = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.78, 0.05, 3, 0.04),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(folderColors[i]).offsetHSL(0, 0, 0.08), roughness: 0.5 }));
    fm.position.y = 0.39; front.add(fm);
    const label = canvasTex(256, 96, (ctx, w, h) => {
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; roundRect(ctx, 6, 10, w - 12, h - 20, 14); ctx.fill();
      ctx.fillStyle = '#13231c'; ctx.font = '700 30px Helvetica, Arial'; ctx.textAlign = 'center'; ctx.fillText(name, w / 2, 60);
    });
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.36), new THREE.MeshBasicMaterial({ map: label.tex, transparent: true, toneMapped: false }));
    lm.position.set(0, 0.4, 0.03); front.add(lm);
    front.rotation.x = 0.3; g.add(front);
    g.userData = { bump: 0, count: 0 };
    world.add(g);
    return g;
  });

  // ---- floating dashboard ----
  const dash = canvasTex(640, 400, () => {});
  const counts = { done: 0, pending: 3 };
  function drawDash(highlight = 0) {
    const { ctx } = dash; const w = 640, h = 400;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.96)'; roundRect(ctx, 0, 0, w, h, 28); ctx.fill();
    ctx.fillStyle = '#f2f4f3'; roundRect(ctx, 0, 0, w, 58, 28); ctx.fill(); ctx.fillRect(0, 30, w, 28);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(30 + i * 24, 29, 8, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#5b6b63'; ctx.font = '600 20px Helvetica, Arial'; ctx.fillText('Pending documents · Nov 2026', 116, 36);
    const tiles = [['Aa gaye', counts.done, '#e8f5ee', GREEN], ['Baaki', counts.pending, '#fff4e0', '#8a5a10'], ['Call karna hai', 0, '#fdecea', '#a23a36']];
    tiles.forEach(([l, v, bg, fg], i) => {
      const x = 24 + i * 200; ctx.fillStyle = bg; roundRect(ctx, x, 82, 184, 120, 18); ctx.fill();
      if (i === 0 && highlight > 0) { ctx.strokeStyle = `rgba(15,107,74,${highlight})`; ctx.lineWidth = 5; roundRect(ctx, x, 82, 184, 120, 18); ctx.stroke(); }
      ctx.fillStyle = fg; ctx.font = '800 56px Helvetica, Arial'; ctx.fillText(String(v), x + 18, 150); ctx.font = '600 20px Helvetica, Arial'; ctx.fillText(l, x + 18, 184);
    });
    const rows = [['Sharma Traders', counts.pending ? 'Reminder chal raha' : 'Filing ke liye ready', counts.pending ? '#fff4e0' : '#e8f5ee', counts.pending ? '#8a5a10' : GREEN], ['R.K. Textiles', 'Filing ke liye ready', '#e8f5ee', GREEN], ['Gupta Hardware', 'Call karna hai', '#fdecea', '#a23a36']];
    rows.forEach(([n, st, bg, fg], i) => {
      const y = 236 + i * 52; ctx.fillStyle = '#13231c'; ctx.font = '700 22px Helvetica, Arial'; ctx.fillText(n, 28, y + 30);
      ctx.font = '700 18px Helvetica, Arial'; const tw = ctx.measureText(st).width + 30;
      ctx.fillStyle = bg; roundRect(ctx, w - 28 - tw, y + 8, tw, 32, 16); ctx.fill(); ctx.fillStyle = fg; ctx.fillText(st, w - 13 - tw, y + 30);
      ctx.strokeStyle = '#eef1ef'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(24, y + 50); ctx.lineTo(w - 24, y + 50); ctx.stroke();
    });
    dash.tex.needsUpdate = true;
  }
  drawDash();
  const dashMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.25), new THREE.MeshBasicMaterial({ map: dash.tex, transparent: true, toneMapped: false }));
  const dashGroup = new THREE.Group(); dashGroup.add(dashMesh);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 2.55), new THREE.MeshBasicMaterial({ color: '#7cf0b8', transparent: true, opacity: 0.12 }));
  glow.position.z = -0.02; dashGroup.add(glow);
  world.add(dashGroup);

  // ---- documents ----
  const docTypes = [
    { type: 'invoice', client: 'Sharma Traders', item: 'Sales bills', seed: 11 },
    { type: 'purchase', client: 'Sharma Traders', item: 'Purchase bills', seed: 23 },
    { type: 'bank', client: 'Sharma Traders', item: 'Bank statement', seed: 37 },
  ];
  const docTex = docTypes.map(d => { const t = new THREE.CanvasTexture(renderDoc(d, 256)); t.colorSpace = THREE.SRGBColorSpace; return t; });
  const docGeo = new THREE.PlaneGeometry(0.72, 0.96);
  const flying = [];
  function launch(i) {
    const m = new THREE.Mesh(docGeo, new THREE.MeshStandardMaterial({ map: docTex[i], roughness: 0.8, side: THREE.DoubleSide }));
    world.add(m);
    flying.push({ m, i, t: 0, dur: 1.7 });
  }

  // ---- check sprite ----
  const check = canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#25d366'; ctx.beginPath(); ctx.arc(64, 64, 58, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(36, 66); ctx.lineTo(56, 86); ctx.lineTo(94, 46); ctx.stroke();
  });
  const pops = [];
  function pop(pos) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: check.tex, transparent: true, depthTest: false }));
    s.position.copy(pos); s.scale.setScalar(0.01); world.add(s); pops.push({ s, t: 0 });
  }

  // ---- particles ----
  const N = 260, pg = new THREE.BufferGeometry(), pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 18; pos[i * 3 + 1] = (Math.random() - 0.5) * 10; pos[i * 3 + 2] = -2 - Math.random() * 6; }
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#9be7bf', size: 0.05, transparent: true, opacity: 0.7 }));
  scene.add(points);

  // ---- layout ----
  let wide = true;
  function layout() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    wide = w / h > 0.95;
    if (wide) {
      phone.position.set(-2.3, 0, 0); phone.rotation.set(0, 0.38, 0); phone.scale.setScalar(1);
      folders.forEach((f, i) => { f.position.set(-0.15 + i * 1.45, -2.45, 0.7 - i * 0.2); f.rotation.set(0, -0.22, 0); f.scale.setScalar(1); });
      dashGroup.position.set(1.7, 1.15, -0.8); dashGroup.rotation.set(0, -0.3, 0); dashGroup.visible = true; dashGroup.scale.setScalar(1);
      camera.position.set(0.2, 0.1, 12.5);
    } else {
      phone.position.set(0, 0.95, 0); phone.rotation.set(0, 0.2, 0); phone.scale.setScalar(0.9);
      folders.forEach((f, i) => { f.position.set(-1.4 + i * 1.4, -2.75, 0.5); f.rotation.set(0, 0, 0); f.scale.setScalar(0.85); });
      dashGroup.visible = false;
      camera.position.set(0, -0.3, 11.2);
    }
    camera.lookAt(wide ? 0.2 : 0, wide ? -0.1 : -0.4, 0);
  }
  layout();
  const ro = new ResizeObserver(layout); ro.observe(container);

  // ---- interaction ----
  const mouse = { x: 0, y: 0 };
  const onMove = e => { const r = container.getBoundingClientRect(); mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1; };
  window.addEventListener('pointermove', onMove);
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }, { threshold: 0.01 });
  io.observe(container);

  // ---- timeline ----
  let step = 1, stepT = 0, pulse = 0, dashPulse = 0;
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3(), start = new THREE.Vector3(), end = new THREE.Vector3(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3();
  let raf = 0, alive = true;

  function bez(t, a, b, c, d, out) {
    const u = 1 - t;
    return out.set(
      u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
      u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
      u * u * u * a.z + 3 * u * u * t * b.z + 3 * u * t * t * c.z + t * t * t * d.z);
  }

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), el = clock.elapsedTime;
    // script
    stepT += dt;
    if (stepT > 1.45) {
      stepT = 0;
      if (step >= SCRIPT.length + 2) {
        step = 1; counts.done = 0; counts.pending = 3; folders.forEach(f => (f.userData.count = 0)); drawDash();
      } else if (step < SCRIPT.length) {
        const m = SCRIPT[step];
        step++; pulse = 1;
        if (m.fly != null) launch(m.fly);
      } else step++;
    }
    if (pulse > 0) pulse = Math.max(0, pulse - dt * 1.4);
    drawScreen(Math.min(step, SCRIPT.length), pulse);

    // flying docs
    for (let k = flying.length - 1; k >= 0; k--) {
      const f = flying[k]; f.t += dt / f.dur;
      const t = Math.min(1, f.t), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      screenMesh.getWorldPosition(start); world.worldToLocal(start); start.z += 0.3;
      const tgt = folders[f.i]; tgt.getWorldPosition(end); world.worldToLocal(end); end.y += 0.75;
      c1.set(start.x + 1.2, start.y + 2.2, start.z + 1.5);
      c2.set(end.x - 0.4, end.y + 2.4, end.z + 0.8);
      bez(e, start, c1, c2, end, tmp);
      f.m.position.copy(tmp);
      f.m.rotation.set(-0.3 + e * 0.2, (1 - e) * 0.9, Math.sin(e * Math.PI) * 0.6);
      f.m.scale.setScalar((wide ? 1 : 0.8) * (1 - e * 0.35));
      if (t >= 1) {
        world.remove(f.m); f.m.material.dispose(); flying.splice(k, 1);
        tgt.userData.bump = 1; tgt.userData.count++;
        counts.done = Math.min(3, counts.done + 1); counts.pending = 3 - counts.done; dashPulse = 1; drawDash(1);
        tmp.copy(end); tmp.y += 0.55; pop(tmp);
      }
    }
    if (dashPulse > 0) { dashPulse = Math.max(0, dashPulse - dt * 1.2); if (dashPulse > 0) drawDash(dashPulse); }

    folders.forEach((f, i) => {
      const b = f.userData.bump; if (b > 0) f.userData.bump = Math.max(0, b - dt * 2.5);
      f.position.y += Math.sin(el * 1.3 + i) * 0.0009;
      const sc = (wide ? 1 : 0.85) * (1 + Math.sin(b * Math.PI) * 0.12);
      f.scale.setScalar(sc);
    });
    for (let k = pops.length - 1; k >= 0; k--) {
      const p = pops[k]; p.t += dt;
      const s = p.t < 0.25 ? p.t / 0.25 * 0.55 : 0.55;
      p.s.scale.setScalar(s); p.s.position.y += dt * 0.5; p.s.material.opacity = Math.max(0, 1 - Math.max(0, p.t - 0.6) / 0.6);
      if (p.t > 1.2) { world.remove(p.s); p.s.material.dispose(); pops.splice(k, 1); }
    }

    phone.position.y += Math.sin(el * 0.9) * 0.0015;
    dashGroup.position.y += Math.sin(el * 0.7 + 1) * 0.001;
    world.rotation.y += ((mouse.x * 0.12) - world.rotation.y) * 0.05;
    world.rotation.x += ((mouse.y * 0.05) - world.rotation.x) * 0.05;
    points.rotation.y = el * 0.02;
    renderer.render(scene, camera);
  }

  function loop() {
    if (!alive || !visible) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function tick() {
      if (!alive || !visible) return;
      frame(); raf = requestAnimationFrame(tick);
    });
  }
  if (reduce) { step = SCRIPT.length; counts.done = 3; counts.pending = 0; drawScreen(SCRIPT.length); drawDash(); renderer.render(scene, camera); }
  else loop();

  return {
    dispose() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener('pointermove', onMove);
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
