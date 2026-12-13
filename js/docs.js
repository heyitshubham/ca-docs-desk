// Draws realistic-looking sample documents on canvas and measures photo sharpness.

function rng(seed) { let x = (seed * 9301 + 49297) % 233280 || 1; return () => (x = (x * 9301 + 49297) % 233280) / 233280; }

const TITLES = {
  invoice: 'TAX INVOICE', purchase: 'PURCHASE INVOICE', bank: 'ACCOUNT STATEMENT',
  form16: 'FORM NO. 16', proof: 'PREMIUM RECEIPT (80C)', note: 'CREDIT NOTE', ack: 'ACKNOWLEDGEMENT',
};

function drawSharp(ctx, W, H, s) {
  const r = rng(s.seed || 7);
  const paper = s.type === 'ack' ? '#ffffff' : '#fbfaf6';
  ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
  const ink = '#1d2a33', soft = '#7b8790', line = '#d9dee2';
  const accent = { invoice: '#1f6feb', purchase: '#8250df', bank: '#0f6b4a', form16: '#b35900', proof: '#c2185b', note: '#5a6b7a', ack: '#0f6b4a' }[s.type] || '#1f6feb';
  ctx.fillStyle = accent; ctx.fillRect(0, 0, W, 10);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink; ctx.font = `700 ${W * 0.05}px Helvetica, Arial, sans-serif`;
  ctx.fillText(TITLES[s.type] || 'DOCUMENT', W * 0.07, H * 0.085);
  ctx.font = `${W * 0.028}px Helvetica, Arial, sans-serif`; ctx.fillStyle = soft;
  if (s.type === 'ack') {
    ctx.fillText('Goods and Services Tax · Return filed', W * 0.07, H * 0.12);
  } else {
    ctx.fillText(`No. ${Math.floor(1000 + r() * 8999)}/26-27   Date: ${Math.floor(1 + r() * 28)}-11-2026`, W * 0.07, H * 0.12);
  }
  ctx.fillStyle = ink; ctx.font = `600 ${W * 0.034}px Helvetica, Arial, sans-serif`;
  ctx.fillText(s.client || 'Client', W * 0.07, H * 0.17);
  ctx.font = `${W * 0.026}px Helvetica, Arial, sans-serif`; ctx.fillStyle = soft;
  ctx.fillText(`GSTIN 24AB${Math.floor(r() * 9e6)}Z${Math.floor(r() * 9)}`, W * 0.07, H * 0.2);

  if (s.type === 'ack') {
    ctx.strokeStyle = accent; ctx.lineWidth = W * 0.012;
    ctx.beginPath(); ctx.arc(W * 0.5, H * 0.42, W * 0.14, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W * 0.43, H * 0.42); ctx.lineTo(W * 0.48, H * 0.46); ctx.lineTo(W * 0.58, H * 0.38); ctx.stroke();
    ctx.fillStyle = ink; ctx.font = `700 ${W * 0.045}px Helvetica, Arial, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(`${s.item} filed successfully`, W * 0.5, H * 0.6);
    ctx.font = `${W * 0.03}px Helvetica, Arial, sans-serif`; ctx.fillStyle = soft;
    ctx.fillText(`ARN AA24${Math.floor(r() * 9e9)}`, W * 0.5, H * 0.65);
    ctx.fillText('Tax period: November 2026', W * 0.5, H * 0.69);
    ctx.textAlign = 'left';
    return;
  }
  // table
  const top = H * 0.25, rowH = H * 0.055, cols = [0.07, 0.5, 0.66, 0.8];
  ctx.fillStyle = '#eef1f3'; ctx.fillRect(W * 0.05, top, W * 0.9, rowH);
  ctx.fillStyle = ink; ctx.font = `600 ${W * 0.026}px Helvetica, Arial, sans-serif`;
  const heads = s.type === 'bank' ? ['Particulars', 'Debit', 'Credit', 'Balance'] : ['Description', 'Qty', 'Rate', 'Amount'];
  heads.forEach((h, i) => ctx.fillText(h, W * cols[i], top + rowH * 0.66));
  ctx.font = `${W * 0.026}px Helvetica, Arial, sans-serif`;
  const items = s.type === 'bank'
    ? ['UPI/Sharma/rcv', 'NEFT GST payment', 'Cash deposit', 'UPI/supplier', 'Bank charges', 'IMPS/receipt', 'Cheque 1123', 'Interest']
    : ['Steel rod 12mm', 'Cement OPC 53', 'PVC pipe 1in', 'Paint 20L', 'Tiles 2x2', 'Wire 1.5mm', 'Hinges set', 'Screws box'];
  let total = 0;
  for (let i = 0; i < 9; i++) {
    const y = top + rowH * (i + 1);
    ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(W * 0.05, y + rowH); ctx.lineTo(W * 0.95, y + rowH); ctx.stroke();
    ctx.fillStyle = ink;
    const amt = Math.floor(800 + r() * 24000); total += amt;
    ctx.fillText(items[i % items.length], W * cols[0], y + rowH * 0.66);
    ctx.fillText(String(Math.floor(1 + r() * 40)), W * cols[1], y + rowH * 0.66);
    ctx.fillText(String(Math.floor(50 + r() * 900)), W * cols[2], y + rowH * 0.66);
    ctx.fillText(amt.toLocaleString('en-IN'), W * cols[3], y + rowH * 0.66);
  }
  const ty = top + rowH * 10.8;
  ctx.font = `700 ${W * 0.032}px Helvetica, Arial, sans-serif`;
  ctx.fillText('Total', W * cols[2], ty);
  ctx.fillText('₹' + total.toLocaleString('en-IN'), W * cols[3] - W * 0.03, ty);
  ctx.font = `${W * 0.024}px Helvetica, Arial, sans-serif`; ctx.fillStyle = soft;
  ctx.fillText('CGST 9%  ·  SGST 9%  ·  E. & O.E.', W * 0.07, ty + rowH * 1.2);
  ctx.strokeStyle = accent; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W * 0.78, H * 0.9, W * 0.07, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
}

// Renders a sample doc into a canvas of width w (portrait 3:4).
export function renderDoc(s, w = 300) {
  const W = w, H = Math.round(w * 4 / 3);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  if (!s.blurry) { drawSharp(ctx, W, H, s); return cv; }
  // Simulate a shaky phone photo: render small, scale up, tilt, uneven light.
  const big = document.createElement('canvas'); big.width = W; big.height = H;
  drawSharp(big.getContext('2d'), W, H, s);
  const k = 7, sm = document.createElement('canvas'); sm.width = Math.max(8, W / k | 0); sm.height = Math.max(8, H / k | 0);
  const sctx = sm.getContext('2d'); sctx.imageSmoothingEnabled = true; sctx.drawImage(big, 0, 0, sm.width, sm.height);
  ctx.fillStyle = '#6d6455'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.05); ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sm, -W * 0.47, -H * 0.47, W * 0.94, H * 0.94); ctx.restore();
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,240,200,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  return cv;
}

const thumbCache = new Map();
export function docThumb(s, w = 200) {
  const key = JSON.stringify(s) + w;
  if (!thumbCache.has(key)) thumbCache.set(key, renderDoc(s, w).toDataURL('image/jpeg', 0.82));
  return thumbCache.get(key);
}

// Sharpness = variance of the Laplacian on a 320px-wide grayscale copy. Low = blurry.
export function blurScore(src) {
  const w = 320, h = Math.max(1, Math.round(w * (src.height / src.width)));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  let sum = 0, sq = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const l = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i];
    sum += l; sq += l * l; n++;
  }
  const m = sum / n;
  return sq / n - m * m;
}

const scoreCache = new Map();
export function sampleScore(s) {
  const key = JSON.stringify(s);
  if (!scoreCache.has(key)) scoreCache.set(key, blurScore(renderDoc(s, 480)));
  return scoreCache.get(key);
}

// Reads a user-picked File: returns { kind, thumb, blur } (PDFs skip the photo check).
export async function readUpload(file) {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return { kind: 'pdf', thumb: null, blur: 999 };
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const blur = blurScore(img);
    const tw = 240, th = Math.round(tw * img.height / img.width);
    const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
    cv.getContext('2d').drawImage(img, 0, 0, tw, th);
    return { kind: 'image', thumb: cv.toDataURL('image/jpeg', 0.72), blur };
  } finally { URL.revokeObjectURL(url); }
}
