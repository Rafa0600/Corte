// Dibuja la hoja del remito una sola vez y la saca en dos formatos: SVG (vista previa) y PDF A4.
const HOJA = { w: 1302, h: 921 };
const nf = (x, d = 0) => (Math.sign(x) * Math.floor(Math.abs(x) * 10 ** d + 0.5 + 1e-9) / 10 ** d || 0).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
const nx = (x, d) => (x || 0).toLocaleString('es-AR', { maximumFractionDigits: d }); // sin ceros de relleno
const plata = x => '$ ' + nf(x);
const sinCodigo = m => { const i = (m || '').indexOf(' - '); return i < 0 ? (m || '') : m.slice(i + 3); };
const codigo = m => { const i = (m || '').indexOf(' - '); return i < 0 ? (m || '') : m.slice(0, i); };
const fechaLocal = f => { const [a, m, d] = f.split('-').map(Number); return new Date(a, m - 1, d); };

// Devuelve una lista de hojas; casi siempre es una sola
function dibujar(r, c, foto) {
  let ops = [];
  const R = (x, y, x2, y2, fill, stroke = '#000', lw = 1.6) => ops.push({ k: 'r', x, y, w: x2 - x, h: y2 - y, fill, stroke, lw });
  const L = (x, y, x2, y2, lw = 1.6, c = '#000') => ops.push({ k: 'l', x, y, x2, y2, lw, c });
  const SUAVE = '#b8b8b8', CLARO = '#f5f5f5', MARCA = '#e2e2e2'; // renglones, columnas de carga y resultados importantes
  const T = (x, y, s, o = {}) => { // y = centro del renglón; achica la letra si no entra en o.w
    s = String(s ?? ''); if (!s) return;
    let size = o.s || 16; const est = s.length * size * (o.b ? 0.56 : 0.52);
    if (o.w && est > o.w) size = Math.max(8, size * o.w / est);
    ops.push({ k: 't', x, y: y + size * 0.35, s, size, a: o.a || 'c', b: !!o.b, i: !!o.i, c: o.c || '#000' });
  };
  const mid = (a, b) => (a + b) / 2;
  R(27, 19, 1274, 863, null, '#ff3b30', 2.4);
  if (foto) { const e = Math.min(869 / foto.w, 210 / foto.h), w = foto.w * e, h = foto.h * e; ops.push({ k: 'i', x: 40, y: 30 + (210 - h) / 2, w, h, src: foto.src }); }

  // Collareta, número y datos de la tizada
  R(935, 42, 1096, 108, null, '#000', 2.4); L(935, 87, 1096, 87);
  const hayColla = r.collaMts > 0;
  [['Ancho Colla. CM', hayColla ? nx(r.collaAncho, 2) : ''], ['Mts X Prenda', hayColla ? nx(r.collaMts, 2) : ''], ['Ambos', hayColla && r.collaAmbos ? 'Si' : '']]
    .forEach(([a, b], i) => { T(939, 53 + i * 22.5, a, { a: 'l', b: 1, s: 14.5 }); T(1076, 53 + i * 22.5, b, { b: 1, s: 16 }); });
  R(1136, 42, 1256, 88, null, '#000', 2.6); T(1196, 65, r.numero, { b: 1, s: 40, w: 110 });
  const f = fechaLocal(r.fecha);
  const datos = [[f.toLocaleDateString('es-AR', { weekday: 'long' }), f.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })],
    ['Tela', r.tela], ['Aprovechamiento', r.aprov ? nx(r.aprov, 1) + '%' : ''], ['Largo', r.largo ? nx(r.largo, 2) : ''], ['Ancho', r.ancho ? nx(r.ancho, 2) : '']];
  R(935, 110, 1256, 221, null, '#000', 2.6); L(1136, 110, 1136, 221);
  datos.forEach(([a, b], i) => { const y = 110 + i * 22.2; if (i) L(935, y, 1256, y); T(1035, y + 11.5, a, { b: 1 }); T(1196, y + 11.5, b, { b: 1, w: 112 }); });
  T(1107, 238, '- Mikra -', { b: 1, s: 22, c: '#ff1a0a' });

  // Tablas: colores a la izquierda y los moldes en dos columnas. Si no entran, se arman bandas arriba y abajo.
  const v = (x, d = 0) => x ? nf(x, d) : '', nc = c.filas.length;
  const tabla = (xs, y, h, n, cab, filas, tot, gris = []) => {
    const a = xs[0], z = xs[xs.length - 1], yt = y + h * (n + 1), fs = Math.min(17.5, h * 0.8), w = i => xs[i + 1] - xs[i] - 6, m = i => mid(xs[i], xs[i + 1]);
    gris.forEach(i => R(xs[i], y + h, xs[i + 1], yt, CLARO, null));
    R(a, y, z, y + h, '#000'); if (tot) R(a, yt, z, yt + h, '#404040');
    for (let i = 2; i <= n; i++) L(a, y + h * i, z, y + h * i, 1, SUAVE);
    xs.slice(1, -1).forEach(x => L(x, y + h, x, yt, 1, SUAVE));
    R(a, y, z, yt + (tot ? h : 0), null, '#000', 2);
    cab.forEach((s, i) => T(m(i), y + h / 2, s, { b: 1, s: Math.min(16, fs), c: '#fff', w: w(i) }));
    filas.forEach((ff, j) => ff.forEach((s, i) => T(m(i), y + h * (j + 1.5), s, { s: fs, w: w(i), b: cab[i] === 'Tot. X Color' })));
    if (tot) tot.forEach((s, i) => T(m(i), yt + h / 2, s, { b: 1, s: Math.min(18, fs + 0.5), c: '#fff', w: w(i) }));
  };
  const colores = (y, h, n) => tabla([52, 114, 176, 233, 375, 438, 519], y, h, n, [r.unidad, 'Rollos', 'Capas', 'Color', 'Mts', 'Colla.'],
    c.filas.map(q => [q.kg ? nx(q.kg, 2) : '', q.rollos ? nx(q.rollos, 1) : '', v(q.capas), q.color, v(q.mts), v(q.colla, 1)]),
    [nf(c.kg), nx(c.rollos, 1), nf(c.capas), c.colores + (c.colores === 1 ? ' color' : ' colores'), nf(c.mts), nf(c.colla)], [0, 1, 2, 3, 5]);
  const repiteColores = (y, h, n) => tabla([319, 376, 519], y, h, n, ['Capas', 'Color'], c.filas.map(q => [v(q.capas), q.color]), null, [0, 1]);
  const COL = [[544, 585, 625, 665, 705, 745, 785, 825, 904], [935, 976, 1016, 1056, 1096, 1136, 1176, 1255], [935, 970, 1005, 1040, 1075, 1110, 1145, 1180, 1255]];
  const bloque = (lado, b, yt, y, h, n) => { // yt: centro del título; y: encabezado
    const xs = COL[lado && b && b.talles.length > 6 ? 2 : lado], k = xs.length - 2, rel = a => Array.from({ length: k }, (_, i) => a[i] ?? '');
    R(xs[0], yt - 11.5, xs[xs.length - 1], yt + 11.5); if (b) T(mid(xs[0], xs[xs.length - 1]), yt + 0.5, b.titulo, { w: lado ? 310 : 350, b: 1 });
    const q = c.filas.map(f => b ? [...rel(b.ind.map(i => v(f.q[b.m][i]))), b.fin ? v(f.p[b.m]) : ''] : []);
    if (b) b.talles.forEach((t, i) => { if (t.n > 1) T(mid(xs[i], xs[i + 1]), y - 9, '×' + nx(t.n, 1), { b: 1, s: 16 }); });
    tabla(xs, y, h, n, b ? [...rel(b.talles.map(t => t.t)), b.fin ? 'Tot. X Color' : 'sigue'] : [], q, b ? [...rel(b.ind.map(i => nf(c.moldes[b.m].tot[i]))), b.fin ? nf(c.moldes[b.m].cant) : ''] : ['']);
  };
  const bloques = r.moldes.flatMap((m, i) => { // hasta 7 talles por bloque; si hay más, se reparten parejo
    const partes = Math.max(1, Math.ceil(m.talles.length / 7)), tam = Math.ceil(m.talles.length / partes) || 1;
    return Array.from({ length: partes }, (_, k) => { const ind = m.talles.map((_, j) => j).slice(k * tam, (k + 1) * tam);
      return { m: i, ind, talles: ind.map(j => m.talles[j]), fin: k === partes - 1, titulo: m.nombre + (partes > 1 ? ` (${k + 1} de ${partes})` : '') }; }); });
  const bandas = []; for (let i = 0; i < bloques.length; i += 2) bandas.push(bloques.slice(i, i + 2));
  const ENTRE = 48, MINIMO = 14; // alto entre bandas; renglón más chico que se lee bien
  const alto = (disp, B) => (disp - ENTRE * (B - 1)) / B; // alto de cada banda
  const cuantas = (disp, max) => { let B = max; while (B > 1 && alto(disp, B) / (nc + 2) < MINIMO) B--; return B; };
  const ponerBandas = (lista, y0, disp, primera) => { const A = alto(disp, lista.length), n = Math.max(nc, Math.floor(A / 22) - 2), h = Math.min(22, A / (n + 2));
    lista.forEach((bs, k) => { const y = y0 + k * (A + ENTRE), yt = primera && !k ? 265.5 : y - 32; if (primera && !k) colores(y, h, n); else repiteColores(y, h, n);
      bloque(0, bs[0], yt, y, h, n); if (bs[1] || primera && lista.length === 1) bloque(1, bs[1], yt, y, h, n); }); };
  R(51, 254, 519, 277); T(285, 266, 'Tela y colores', { b: 1 });
  let sigue = 1; ponerBandas(bandas.slice(0, 1), 299, 330, true); // dos moldes por hoja, siempre del mismo tamaño; los demás siguen en otra

  // Resumen de la izquierda
  const varios = r.moldes.length > 2, corto = s => codigo(s).slice(0, 12), mts = r.unidad === 'MTS', izq = [
    [660, 'Total Mts (Utilizados)', nf(c.usados), 'b'],
    [685, mts ? (c.kgAMts < 0 ? 'Faltan Mts' : 'Sobran Mts') : 'KG a Mts', nf(c.kgAMts, 2), 'b'],
    [708, `Consumo X Prenda X ${r.unidad} (${nx(c.consumoMts, 2)}Mts)`, nf(c.consumo, 2)],
    [733, `Prendas X Rollo (${nx(c.kgRollo, 1)}${r.unidad})-(Capas: ${nx(c.capasRollo, 1)})`, nf(c.prendasRollo)],
    ...[0, 1].map(i => [782 + 24 * i, !varios && r.moldes[i] ? 'Cant. Prendas - ' + sinCodigo(r.moldes[i].nombre) : '', !varios && r.moldes[i] ? nf(c.moldes[i].cant) : '', 'i']),
    [830, varios ? `Cant. total, ${r.moldes.length} moldes` : 'Cant. ' + r.moldes.map(m => '#' + codigo(m.nombre)).join(' + '), nf(c.cant), 'b']];
  if (varios) r.moldes.forEach((m, i) => T(55 + (i % 3) * 156, i < 3 ? 782 : 806, `#${corto(m.nombre)}: ${nf(c.moldes[i].cant)}`, { a: 'l', s: 17, i: 1, w: 150 }));
  R(51, 818, 519, 844, MARCA, null);
  [672, 696, 720, 745, 770, 794].forEach(y => { L(51, y, 519, y, 0.8, '#d5d5d5'); L(544, y, 904, y, 0.8, '#d5d5d5'); });
  izq.forEach(([y, a, b, e], i) => { const o = { s: i === 6 ? 20 : 18, b: e === 'b', i: e === 'i' }; T(55, y, a, { ...o, a: 'l', w: 325 }); T(447, y, b, o); });
  T(55, 758, 'Inversion Total', { a: 'l', i: 1, s: 18, c: '#c9d1dc' }); T(366, 758, plata(c.inversion), { a: 'r', i: 1, s: 18, c: '#c9d1dc' });

  // Costos
  const u = !c.dif ? '' : varios ? ' #' + corto(r.moldes[0].nombre) : ' 1';
  [[660, 'Precio X ' + r.unidad, r.precio], [685, 'Total Tela', c.tela], [708, 'X Prenda' + u, c.xPrenda], [733, 'Corte', r.cortador],
    [758, 'Gastos Gral Corte', r.gastos], [782, '$ Corte X Unidad', c.corteU], [806, r.otros ? r.otrosNombre || 'Otros' : '', r.otros]]
    .forEach(([y, a, b]) => { if (!a) return; T(548, y, a, { a: 'l', i: 1, s: 17, w: 165 }); T(720, y, '$', { i: 1, s: 17 }); T(895, y, nf(b || 0), { a: 'r', i: 1, s: 17 }); });
  R(544, 818, 904, 844, MARCA, null);
  T(548, 831, 'X Prenda + Corte' + u, { a: 'l', b: 1, s: 18, w: 168 }); T(720, 831, '$', { b: 1, s: 20 }); T(895, 831, nf(c.conCorte), { a: 'r', b: 1, s: 20 });

  // Taller
  let y1 = 745;
  if (varios) { // un renglón por molde
    const xs = c.dif ? [935, 983, 1035, 1093, 1143, 1205, 1255] : [935, 990, 1062, 1118, 1196, 1255], h = Math.min(24.5, 140 / (r.moldes.length + 1));
    const cab = ['Molde', ...(c.dif ? ['+ Corte'] : []), 'Taller', 'X Unidad', 'Total', 'Final X U'], $ = x => x ? plata(x) : '';
    y1 = 647 + h * (r.moldes.length + 1); R(935, 647, 1255, 647 + h, MARCA, null); R(xs[xs.length - 2], 647 + h, 1255, y1, MARCA, null);
    const ren = [cab, ...r.moldes.map((m, i) => { const k = c.moldes[i]; return ['#' + corto(m.nombre), ...(c.dif ? [$(k.conCorte)] : []), m.tallerNombre, $(m.taller), $(k.tallerTot), $(k.final)]; })];
    ren.forEach((f, j) => { if (j) L(935, 647 + h * j, 1255, 647 + h * j, 1, SUAVE); f.forEach((s, i) => T(mid(xs[i], xs[i + 1]), 647 + h * (j + 0.5), s, { s: 14, w: xs[i + 1] - xs[i] - 5, b: !j || !i || i === f.length - 1 })); });
    xs.slice(1, -1).forEach(x => L(x, 647, x, y1, 1, SUAVE)); R(935, 647, 1255, y1, null, '#000', 2);
  } else {
    const [a, b = {}] = r.moldes, [ca, cb = {}] = c.moldes, $ = x => x ? plata(x) : '';
    R(935, 720.5, 1255, 745, MARCA, null); R(935, 647, 1255, 745, null, '#000', 2); L(1096, 647, 1096, 745, 1, SUAVE); L(1176, 647, 1176, 745, 1, SUAVE);
    [['Taller', a.tallerNombre, b.tallerNombre], ['Precio X Unidad', $(a.taller), $(b.taller)], ['Precio Total', $(ca.tallerTot), $(cb.tallerTot)], ['Precio Final X U', $(ca.final), $(cb.final)]].forEach(([t, p, q], i) => {
      const y = 647 + i * 24.5; if (i) L(935, y, 1255, y, 1, SUAVE); T(939, y + 12.5, t, { a: 'l', b: 1, i: 1, s: 17 }); T(1136, y + 12.5, p, { w: 74, s: 17, b: i === 3 }); T(1216, y + 12.5, q, { w: 74, s: 17, b: i === 3 }); });
  }
  const dos = c.dif && !varios, ys = [770, 795, 818, 844].filter(y => y > y1 + 14);
  ys.forEach(y => L(935, y, 1255, y, 1.2, '#808080')); T(935, ys[0] - 11, 'Otros:', { a: 'l', s: 15 });
  partir(r.notas || '', 42).slice(0, dos ? 2 : ys.length).forEach((s, i) => T(i ? 938 : 985, ys[i] - 11, s, { a: 'l', s: 15, w: i ? 312 : 266 }));
  if (dos) { T(938, 808, 'X Prenda 2', { a: 'l', i: 1 }); T(1250, 808, plata(c.moldes[1].xPrenda), { a: 'r', i: 1 }); T(938, 832, 'X Prenda + Corte 2', { a: 'l', b: 1 }); T(1250, 832, plata(c.moldes[1].conCorte), { a: 'r', b: 1 }); }

  // Lo que no entró va en otra hoja
  const hojas = [ops];
  while (sigue < bandas.length) {
    ops = []; hojas.push(ops); R(27, 19, 1274, 863, null, '#ff3b30', 2.4);
    T(55, 56, 'Talles por molde (sigue)', { a: 'l', b: 1, s: 26 }); T(640, 56, f.toLocaleDateString('es-AR'), { s: 18 }); T(960, 56, '- Mikra -', { b: 1, s: 22, c: '#ff1a0a' }); R(1136, 34, 1256, 80, null, '#000', 2.6); T(1196, 57, r.numero, { b: 1, s: 40, w: 110 });
    const B = cuantas(705, Math.min(2, bandas.length - sigue)); ponerBandas(bandas.slice(sigue, sigue + B), 140, B === 1 ? 330 : 705, false); sigue += B;
  }
  return hojas;
}
function partir(s, n) {
  const out = [];
  for (const l of s.split('\n')) { let a = ''; for (const p of l.split(/\s+/)) { if (a && (a + ' ' + p).length > (out.length ? n : n - 6)) { out.push(a); a = p; } else a = a ? a + ' ' + p : p; } if (a) out.push(a); }
  return out;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';');
function aSvg(ops) {
  return `<svg viewBox="0 0 ${HOJA.w} ${HOJA.h}" role="img" aria-label="Vista previa del remito" font-family="Helvetica,Arial,sans-serif"><rect width="100%" height="100%" fill="#fff"/>` + ops.map(o =>
    o.k === 'r' ? `<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="${o.fill || 'none'}" ${o.stroke ? `stroke="${o.stroke}" stroke-width="${o.lw}"` : ''}/>`
    : o.k === 'l' ? `<path d="M${o.x} ${o.y}L${o.x2} ${o.y2}" stroke="${o.c}" stroke-width="${o.lw}"/>`
    : o.k === 'i' ? `<image href="${esc(o.src)}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}"/>`
    : `<text x="${o.x}" y="${o.y}" font-size="${o.size}" fill="${o.c}" text-anchor="${{ l: 'start', c: 'middle', r: 'end' }[o.a]}"${o.b ? ' font-weight="700"' : ''}${o.i ? ' font-style="italic"' : ''}>${esc(o.s)}</text>`).join('') + '</svg>';
}
function aPdf(hojas, titulo) {
  const d = new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true }), k = 297 / HOJA.w;
  d.setProperties({ title: titulo });
  hojas.forEach((ops, i) => { if (i) d.addPage(); for (const o of ops) {
    if (o.k === 'r') { d.setLineWidth(o.lw * k); if (o.fill) d.setFillColor(o.fill); if (o.stroke) d.setDrawColor(o.stroke); d.rect(o.x * k, o.y * k, o.w * k, o.h * k, o.fill && o.stroke ? 'FD' : o.fill ? 'F' : 'S'); }
    else if (o.k === 'l') { d.setDrawColor(o.c === '#000' ? '#000000' : o.c); d.setLineWidth(o.lw * k); d.line(o.x * k, o.y * k, o.x2 * k, o.y2 * k); }
    else if (o.k === 'i') d.addImage(o.src, 'JPEG', o.x * k, o.y * k, o.w * k, o.h * k);
    else { d.setFont('helvetica', (o.b ? 'bold' : '') + (o.i ? 'italic' : '') || 'normal'); d.setFontSize(o.size * k * 72 / 25.4); d.setTextColor(o.c); d.text(o.s, o.x * k, o.y * k, { align: { l: 'left', c: 'center', r: 'right' }[o.a] }); }
  } });
  return d.output('blob');
}
