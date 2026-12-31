// Lee las tizadas de Audaces (.amk): medidas, moldes, talles y el lugar de cada pieza, para dibujar la misma imagen del programa.
function leerAmk(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf), len = u8.length, U = o => v.getUint16(o, true), D = o => v.getFloat64(o, true), txt = (o, n) => String.fromCharCode(...u8.subarray(o, o + n));
  if (len < 200 || txt(0, 8) !== 'AUDENC32') throw new Error('No es una tizada de Audaces.');
  // Medidas: están justo antes de la miniatura JPG
  let W = 0, L = 0, area = 0, jpg = 0;
  for (let i = 146; i < len - 10 && !jpg; i++) if (u8[i] === 255 && u8[i + 1] === 216 && u8[i + 2] === 255 && txt(i + 6, 4) === 'JFIF') { const o = i - 146, a = D(o), l = D(o + 110), s = D(o + 118); if (a > 5 && a < 400 && l > 5 && l < 6000 && s > 0 && s <= a * l * 1.001) { W = a; L = l; area = s; jpg = i; } }
  if (!jpg) throw new Error('No encontré las medidas en este archivo.');
  const fin = jpg - 146, sano = x => x === 0 || Math.abs(x) > 1e-9 && Math.abs(x) < 1e5;
  const pts = (o, n) => { const a = []; for (let i = 0; i < n; i++) { const x = D(o + 16 * i), y = D(o + 16 * i + 8); if (!sano(x) || !sano(y)) return null; a.push([x, y]); } return a; };
  const seg = o => { // recta o curva
    if (o + 40 > fin || u8[o + 1] || u8[o + 2] || u8[o + 3]) return null;
    if (u8[o] === 4) { const p = pts(o + 4, 2); return p && (p[0][0] || p[0][1] || p[1][0] || p[1][1]) ? { z: o + 36, p } : null; }
    if (u8[o] !== 64 || U(o + 4) > 5) return null; const g = U(o + 6), n = U(o + 16), k = U(o + 18); if (g < 1 || g > 5 || n <= g || n > 400 || k < 2 || k > 400) return null;
    const m = n - g - 1, z = o + 20 + 16 * n + 8 * (m + k); if (z > fin) return null; const p = pts(o + 20, n); return p && { z, p, g, nudos: Array.from({ length: m }, (_, i) => D(o + 20 + 16 * n + 8 * i)) }; };
  // Moldes: nombre seguido de la ruta del archivo .ads
  const mods = [];
  for (let i = 60; i < fin - 8; i++) { const n = U(i); if (n < 2 || n > 120 || i + 4 + n > fin) continue; const r = U(i + 2 + n); if (r < 5 || r > 260 || i + 4 + n + r > fin) continue;
    const ruta = txt(i + 4 + n, r); if (!/^([A-Za-z]:|\\\\).*\.\w{3}$/.test(ruta)) continue; const nom = txt(i + 2, n); if (/^[ -~\xa0-\xff]+$/.test(nom)) { mods.push({ o: i, nombre: nom.trim(), ruta, piezas: [] }); i += 3 + n + r; } }
  if (!mods.length) mods.push({ o: 0, nombre: '', ruta: '', piezas: [] });
  for (let o = mods[0].o; o < fin;) { let s = seg(o); if (!s) { o++; continue; }
    const ini = o, segs = []; while (s) { segs.push(s); o = s.z; s = seg(o); }
    const nt = U(ini - 4), n = U(ini - 2); if (n < 2 || nt < 1 || nt > 30 || segs.length < n) continue;
    let k = segs[n - 1].z; const tal = []; if (k + 20 * nt + 2 + n * (2 + 16 * nt) > fin || U(k + 20 * nt) !== n) continue;
    for (let i = 0; i < nt; i++, k += 20) tal.push({ c: [u8[k], u8[k + 1], u8[k + 2]], t: txt(k + 9, 11).split('\0')[0] });
    k += 2; const G = []; let bien = true;
    for (let i = 0; i < n; i++, k += 2 + 16 * nt) { const f = Array.from({ length: nt }, (_, j) => [D(k + 2 + 16 * j), D(k + 10 + 16 * j)]); if (f.some(q => !(Math.abs(q[0]) < 500 && Math.abs(q[1]) < 500))) { bien = false; break; } G.push(f); }
    if (!bien) continue; mods.filter(m => m.o < ini).pop().piezas.push({ segs: segs.slice(0, n), tal, G }); o = k; }
  // Lista de piezas puestas en la mesa
  const t = jpg + v.getUint32(jpg - 4, true), np = U(t), N = U(t + 2), P = Array.from({ length: np }, (_, i) => ({ m: U(t + 6 + 4 * i) - 1, p: U(t + 8 + 4 * i) - 1 })), b0 = t + 8 + 4 * np;
  const puestas = b0 + 36 * N <= len ? Array.from({ length: N }, (_, i) => { const o = b0 + 36 * i, x = P[U(o) - 1] || {}; return { ...x, k: U(o + 2) - 1, x: D(o + 4), y: D(o + 12), a: D(o + 20), esp: U(o + 30) }; }) : [];
  const completa = puestas.length > 0 && puestas.every(q => mods[q.m]?.piezas[q.p]?.tal[q.k]);
  // Cuántas veces va cada talle: la pieza que menos se repite va una vez por prenda
  const moldes = mods.map((m, i) => { const C = new Map(), E = new Map(); puestas.filter(q => q.m === i).forEach(q => { const c = C.get(q.p) || {}; c[q.k] = (c[q.k] || 0) + 1; C.set(q.p, c); if (q.esp) E.set(q.p + '/' + q.k, (E.get(q.p + '/' + q.k) || 0) + 1); });
    for (const [p, c] of C) if (Object.keys(c).every(k => (E.get(p + '/' + k) || 0) * 2 === c[k])) for (const k in c) c[k] /= 2; // mitad derecha y mitad izquierda: es un par
    const suma = c => Object.values(c).reduce((a, x) => a + x, 0), c = [...C.values()].sort((a, b) => Object.keys(b).length - Object.keys(a).length || suma(a) - suma(b))[0] || {}, ref = m.piezas[0]?.tal || [];
    return { nombre: m.nombre, ruta: m.ruta, usado: C.size > 0, talles: Object.keys(c).map(k => ({ t: (ref[k]?.t || '').toUpperCase().replace(/^X(X+)L$/, (_, x) => x.length + 1 + 'XL'), n: c[k] })).filter(x => x.t) }; }).filter(m => m.usado);
  // El dibujo tiene que entrar justo en la mesa y sumar la misma área que dice el archivo; si no, no se usa
  let dib = null; if (completa) { dib = contornosAmk(mods, puestas); let sum = 0, x = 0, bien = true;
    for (const { z } of dib) { let a = 0; z.forEach((p, i) => { const q = z[(i + 1) % z.length]; a += p[0] * q[1] - q[0] * p[1]; if (!(p[0] > -1 && p[1] > -1 && p[0] < L + 1 && p[1] < W + 1)) bien = false; x = Math.max(x, p[0]); }); sum += Math.abs(a) / 2; }
    if (!bien || Math.abs(x - L) > 1 || Math.abs(sum / area - 1) > 0.01) dib = null; }
  return { largo: L / 100, ancho: W / 100, aprov: area / (L * W) * 100, area, moldes, piezas: N, perimetro: D(jpg - 146 + 126), dibujo: dib };
}
function contornosAmk(mods, puestas) {
  const curva = ({ p: c, g, nudos }) => { const kn = [...Array(g + 1).fill(0), ...nudos, ...Array(g + 1).fill(1)], br = [...new Set(kn)].sort((a, b) => a - b), out = [];
    for (let b = 1; b < br.length; b++) for (let i = 0; i < 8; i++) { const t = br[b - 1] + (br[b] - br[b - 1]) * i / 8; let j = g; while (j < c.length - 1 && kn[j + 1] <= t) j++;
      const d = Array.from({ length: g + 1 }, (_, q) => c[j - g + q]); for (let r = 1; r <= g; r++) for (let q = g; q >= r; q--) { const w = kn[q + 1 + j - r] - kn[q + j - g], al = w ? (t - kn[q + j - g]) / w : 0; d[q] = [(1 - al) * d[q - 1][0] + al * d[q][0], (1 - al) * d[q - 1][1] + al * d[q][1]]; } out.push(d[g]); } return out; };
  const cache = new Map(), forma = (q) => { const id = [q.m, q.p, q.k].join(); if (cache.has(id)) return cache.get(id); const pz = mods[q.m].piezas[q.p], n = pz.segs.length, z = [];
    pz.segs.forEach((s, i) => { const a = s.p[0], b = s.p[s.p.length - 1], da = pz.G[i][q.k], db = pz.G[(i + 1) % n][q.k], A = [a[0] + da[0], a[1] + da[1]], B = [b[0] + db[0], b[1] + db[1]]; if (!s.g) return z.push(A);
      const vx = b[0] - a[0], vy = b[1] - a[1], wx = B[0] - A[0], wy = B[1] - A[1], h = vx * vx + vy * vy, mr = h > 1e-12 ? (wx * vx + wy * vy) / h : 1, mi = h > 1e-12 ? (wy * vx - wx * vy) / h : 0;
      for (const [x, y] of curva(s)) { const X = x - a[0], Y = y - a[1]; z.push([A[0] + X * mr - Y * mi, A[1] + X * mi + Y * mr]); } });
    const xs = z.map(e => e[0]), ys = z.map(e => e[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, r = z.map(([x, y]) => [x - cx, y - cy]); cache.set(id, r); return r; };
  return puestas.map(q => { const co = Math.cos(q.a * Math.PI / 180), si = Math.sin(q.a * Math.PI / 180); return { c: mods[q.m].piezas[q.p].tal[q.k].c, z: forma(q).map(([x, y]) => { if (q.esp) y = -y; return [q.x + x * co - y * si, q.y + x * si + y * co]; }) }; });
}
function dibujarAmk(a) { // misma imagen que el programa: los datos arriba y las piezas con el color de cada talle
  const w = 2000, e = (w - 12) / (a.largo * 100), alto = Math.round(a.ancho * 100 * e), cab = 58, cv = document.createElement('canvas'), x = cv.getContext('2d'), n = (v, d) => String(+v.toFixed(d)); cv.width = w; cv.height = cab + alto + 12;
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, cv.height); x.fillStyle = '#ece9d8'; x.fillRect(0, 0, w, 46); x.fillStyle = '#000'; x.font = '18px Tahoma, Arial, sans-serif';
  [[14, 'Aprovechamiento: ' + n(a.aprov, 2) + '%', 'Piezas: ' + a.piezas], [280, 'Longitud: ' + n(a.largo * 100, 2) + ' cm', 'Ancho: ' + n(a.ancho * 100, 2) + ' cm'], [560, 'Area: ' + n(a.area / 1e4, 2) + ' m²', 'Perímetro: ' + n(a.perimetro, 2) + ' cm']].forEach(([q, b, c]) => { x.fillText(b, q, 19); x.fillText(c, q, 39); });
  x.lineWidth = 1.2; for (const { c, z } of a.dibujo) { x.beginPath(); z.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](6 + u * e, cab + alto - v * e)); x.closePath(); x.fillStyle = `rgb(${c})`; x.fill(); x.strokeStyle = '#000'; x.stroke(); }
  x.strokeStyle = '#00e000'; x.lineWidth = 3; x.strokeRect(5, cab - 1, w - 10, alto + 2); return { src: cv.toDataURL('image/jpeg', 0.9), w, h: cv.height };
}
if (typeof module !== 'undefined') module.exports = { leerAmk };
