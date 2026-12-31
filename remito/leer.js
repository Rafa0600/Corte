// Lee largo, ancho y aprovechamiento del encabezado que el programa de tizadas escribe arriba de la foto.
// Las capturas sin achicar usan siempre la misma letra: se comparan los números punto por punto. Si algo no coincide, no se inventa nada.
const NUMEROS = {"######/.....#/....#./....#./...#../...#../..#.../..#.../.#....":"7","..###./.#..../#...../#####./#....#/#....#/#....#/#....#/.####.":"6","#/#":".","..#../###../..#../..#../..#../..#../..#../..#../#####":"1","....#./...##./..#.#./.#..#./#...#./######/....#./....#./....#.":"4",".##....#.../#..#..#..../#..#..#..../#..#.#...../.##..#..##./.....#.#..#/....#..#..#/....#..#..#/...#....##.":"%",".####./#....#/#....#/#....#/#....#/.#####/.....#/....#./.###..":"9",".####./#....#/#....#/#....#/.####./#....#/#....#/#....#/.####.":"8","######/#...../#...../#####./.....#/.....#/.....#/#....#/.####.":"5","...#/...#/..#./..#./..#./..#./.#../.#../.#../.#../#.../#...":"/",".####./#....#/.....#/.....#/..###./.....#/.....#/#....#/.####.":"3",".####./#....#/#....#/#....#/#....#/#....#/#....#/#....#/.####.":"0",".####./#....#/.....#/.....#/....#./..##../.#..../#...../######":"2"};
function renglones(im) { // im: { width, height, data } en RGBA; solo hace falta la parte de arriba
  const { width: w, height: h, data: d } = im, osc = (x, y) => { const i = (y * w + x) * 4; return d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 110; };
  const fila = Array.from({ length: h }, (_, y) => { let n = 0; for (let x = 0; x < w; x++) if (osc(x, y)) n++; return n > 0 && n < w * 0.5; }), out = [];
  for (let y = 0; y < h; y++) { if (!fila[y]) continue; let y2 = y; while (y2 + 1 < h && fila[y2 + 1]) y2++;
    if (y2 - y >= 8 && y2 - y < 20) { const g = []; let ini = -1;
      for (let x = 0; x <= w; x++) { let hay = false; if (x < w) for (let k = y; k <= y2; k++) if (osc(x, k)) { hay = true; break; }
        if (hay && ini < 0) ini = x; if (!hay && ini >= 0) { let a = y, b = y2; const lleno = k => { for (let i = ini; i < x; i++) if (osc(i, k)) return true; }; while (!lleno(a)) a++; while (!lleno(b)) b--;
          let s = ''; for (let k = a; k <= b; k++) { for (let i = ini; i < x; i++) s += osc(i, k) ? '#' : '.'; s += k < b ? '/' : ''; } g.push({ x: ini, x2: x, s }); ini = -1; } }
      out.push(g); }
    y = y2; }
  return out;
}
function textoDe(g) { return g.map((c, i) => (i && c.x - g[i - 1].x2 > 3 ? ' ' : '') + (NUMEROS[c.s] || '?')).join(''); }
const razonable = r => r && r.largo > 0.2 && r.largo < 30 && r.ancho > 0.5 && r.ancho < 3 && r.aprov > 20 && r.aprov <= 100 ? r : null;
function leerExacto(im) {
  const t = renglones(im).map(textoDe), i = t.findIndex(s => /(^| )\d+(\.\d+)?%( |$)/.test(s)); if (i < 0 || !t[i + 1]) return null;
  const n = s => s.split(' ').filter(p => /^\d+(\.\d+)?%?$/.test(p)).map(parseFloat), [aprov, largo] = n(t[i]), [ancho] = n(t[i + 1]);
  return razonable({ aprov, largo: largo / 100, ancho: ancho / 100 });
}
// Lo de arriba de la imagen original, sin achicar
async function medidasDe(blob, ia, avisar) {
  const bm = await createImageBitmap(blob), cv = document.createElement('canvas'), pinta = (w, h, f) => { cv.width = w; cv.height = h; const x = cv.getContext('2d', { willReadFrequently: true }); f(x); return x; };
  const h = Math.min(bm.height, 160), r = leerExacto(pinta(bm.width, h, x => x.drawImage(bm, 0, 0)).getImageData(0, 0, bm.width, h)); if (r) return r;
  if (!ia || !(await ia.limits()).images) return null;
  avisar(); const aBlob = () => new Promise(ok => cv.toBlob(ok, 'image/png')), e = Math.min(1, 1600 / Math.max(bm.width, bm.height)), t = Math.max(60, Math.round(bm.height * 0.22)), k = Math.min(3, 2000 / bm.width);
  pinta(Math.round(bm.width * e), Math.round(bm.height * e), x => x.drawImage(bm, 0, 0, cv.width, cv.height)); const toda = await aBlob();
  pinta(Math.round(bm.width * k), Math.round(t * k), x => x.drawImage(bm, 0, 0, bm.width, t, 0, 0, cv.width, cv.height)); const tira = await aBlob();
  const v = await ia.json('Son dos imágenes de la misma tizada de corte textil: entera, y ampliada la parte de arriba. En el encabezado dice "Aprovechamiento: N%", "Longitud: N cm" y "Ancho: N cm". Copiá esos tres números tal como están escritos. No calcules ni adivines: si uno no se lee con seguridad, poné null. Respondé solo JSON: {"aprovechamiento": número o null, "longitud_cm": número o null, "ancho_cm": número o null}', { images: [toda, tira] });
  const n = x => typeof x === 'number' && Number.isFinite(x) ? x : NaN; return razonable({ aprov: n(v?.aprovechamiento), largo: n(v?.longitud_cm) / 100, ancho: n(v?.ancho_cm) / 100 });
}
if (typeof module !== 'undefined') module.exports = { renglones, textoDe, leerExacto, razonable, NUMEROS };
