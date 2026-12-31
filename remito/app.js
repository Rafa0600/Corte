{
const $ = id => document.getElementById(id);
const CURVAS = { Adultos: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'], Niños: ['2', '4', '6', '8', '10', '12', '14', '16'], Corpiño: ['85', '90', '95', '100', '105', '110', '115', '120', '125'], Número: ['1', '2', '3', '4', '5', '6'] };
const MAXM = 6, MAXC = 13, PRIMER_NUMERO = 458; // el último remito en la carpeta era el 457
const PLATA = ['precio', 'cortador', 'gastos', 'otros'];
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// 5,7 y 5.7 son lo mismo; en precios, 11.700 son once mil setecientos
const num = (s, plata) => {
  s = String(s ?? '').replace(/[\s$%]/g, ''); if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (plata && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s); return Number.isFinite(n) && n >= 0 ? n : NaN;
};
let nid = 0; const molde = o => ({ id: 'm' + Date.now().toString(36) + nid++, nombre: '', curva: 'Adultos', talles: [], metros: '', colla: false, sinOtros: false, tallerNombre: '', taller: '', ...o });
// Los remitos guardados con la primera versión tenían molde1 y molde2 sueltos
function migrar(e) {
  if (!e || e.moldes) return e; e = structuredClone(e);
  e.moldes = [1, 2].filter(k => k === 1 || e.dos).map(k => molde({ id: 'v' + k, nombre: e['molde' + k] || '', curva: e['curva' + k] || 'Adultos', talles: e['talles' + k] || [], metros: e['mtsMolde' + k] || '', colla: k === 2 && !!e.collaAmbos, sinOtros: k === 2 && !!e.otrosSolo1, tallerNombre: e[`taller${k}Nombre`] || '', taller: e['taller' + k] || '' }));
  e.filas = (e.filas || []).map(f => { const { o1, o2, ...x } = f; if (o1 || o2) x.o = { ...(o1 && { v1: o1 }), ...(o2 && { v2: o2 }) }; return x; });
  for (const k of ['dos', 'collaAmbos', 'otrosSolo1', ...[1, 2].flatMap(k => ['molde' + k, 'curva' + k, 'talles' + k, 'mtsMolde' + k, `taller${k}Nombre`, 'taller' + k])]) delete e[k];
  return e;
}
const titulo = g => (g.moldes || []).map(m => m.nombre).filter(Boolean).join(' + ');
const vacio = () => ({ id: '', numero: String(Math.max(PRIMER_NUMERO, ...guardados.map(g => (parseInt(g.numero) || 0) + 1))), fecha: '', cortadorNombre: '', tela: '', largo: '', ancho: '', aprov: '',
  moldes: [molde()],
  unidad: 'KG', kgTotal: '', porColor: false, precio: '', filas: [{}, {}, {}], collaMts: '', collaAncho: '3,5',
  cortador: '150.000', gastos: '15.000', otros: '', otrosNombre: 'Elástico', notas: '', elas: {}, fotoId: '' });
let guardados = [], cargado = false, db = null, assets = null, downloads = null, foto = null, s, tocado = false, ocupado = false, ajustando = -1, paso = 1, esViejo = new Set(), ia = null;
const aMano = new Set(); // medidas escritas a mano: la foto no las pisa
s = vacio();

/* ---------- del formulario a las cuentas ---------- */
function datosDe(s) {
  const n = k => num(s[k], PLATA.includes(k)) || 0;
  const filas = s.filas.map((f, i) => ({ color: (f.color || '').trim(), rollos: num(f.rollos) || 0, capas: num(f.capas) || 0, kg: s.porColor ? num(f.kg) || 0 : 0, o: f.o }))
    .filter(f => f.color || f.rollos || f.capas || f.kg);
  if (!s.porColor && n('kgTotal')) { if (!filas.length) filas.push({ color: '', rollos: 0, capas: 0, kg: 0 }); filas[0].kg = n('kgTotal'); }
  let aprov = n('aprov'); if (aprov > 0 && aprov <= 1) aprov *= 100;
  return { numero: s.numero.trim(), fecha: s.fecha || hoy(), cortadorNombre: s.cortadorNombre, tela: s.tela, largo: n('largo'), ancho: n('ancho'), aprov,
    moldes: s.moldes.map(m => ({ id: m.id, nombre: m.nombre.trim(), talles: m.talles, metros: s.moldes.length > 1 ? num(m.metros) || 0 : 0, colla: m.colla, sinOtros: m.sinOtros, tallerNombre: m.tallerNombre, taller: num(m.taller, true) || 0 })),
    unidad: s.unidad, filas, collaMts: n('collaMts'), collaAncho: n('collaAncho'), collaAmbos: s.moldes.some((m, i) => i && m.colla),
    precio: n('precio'), cortador: n('cortador'), gastos: n('gastos'), otros: n('otros'), otrosNombre: s.otrosNombre, notas: s.notas };
}
const datos = () => datosDe(s);
function faltantes(r, c) { // cada aviso lleva el paso donde se arregla
  const f = [], F = (p, t) => f.push({ p, t });
  r.moldes.forEach((m, i) => { const q = r.moldes.length > 1 ? ` del molde ${i + 1}` : ''; if (!m.nombre) F(1, 'Falta el nombre' + (q || ' del molde')); if (!m.talles.length) F(1, 'Faltan los talles' + q); });
  if (c.metrosIncompletos) F(1, 'Para repartir la tela, poné los metros de todos los moldes');
  if (!foto) F(1, s.fotoId ? 'La foto de la tizada todavía no cargó' : 'Falta la foto de la tizada');
  if (!r.largo) F(1, 'Falta el largo de la tizada'); if (!r.ancho) F(1, 'Falta el ancho de la tizada');
  if (!c.kg) F(2, r.unidad === 'KG' ? 'Faltan los kilos' : 'Faltan los metros'); if (!r.precio) F(2, 'Falta el precio de la tela');
  if (!c.capas) F(2, 'Faltan las capas de cada color'); if (r.filas.some(x => x.capas && !x.color)) F(2, 'Hay capas sin color');
  if (r.unidad === 'MTS' && c.kg && c.kgAMts < 0) F(2, `Faltan ${nf(-c.kgAMts, 1)} metros de tela para estas capas`);
  if (!r.cortador) F(3, 'Falta el precio del corte'); if (!r.moldes[0].taller) F(3, 'Falta el precio del taller');
  if (!r.numero) F(4, 'Falta el número de remito'); else if (guardados.some(g => g.numero === r.numero && g.id !== s.id)) F(4, `Ya hay otro remito guardado con el número ${r.numero}`);
  return f;
}

/* ---------- lo que se fue pagando, según los remitos guardados ---------- */
const clave = x => String(x || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''), isoDe = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Si la fecha del remito quedó adelantada, vale el día en que se guardó
const diaDe = g => { const e = g.guardado ? isoDe(new Date(g.guardado)) : ''; return g.fecha && (!e || g.fecha < e) ? g.fecha : e; };
const hace = f => { if (!f) return ''; const n = Math.round((fechaLocal(hoy()) - fechaLocal(f)) / 864e5); return n < 1 ? 'hoy' : n === 1 ? 'ayer' : `hace ${nf(n)} días`; };
let pagos = [], telas = [], cortes = [], adics = [], articulos = [];
function historial() {
  pagos = []; telas = []; cortes = []; adics = []; articulos = [];
  for (const g of guardados) { const x = { id: g.id, numero: g.numero, dia: diaDe(g) }, P = k => num(g[k], true) || 0, m0 = g.moldes[0];
    g.moldes.forEach(m => { const propio = num(m.taller, true) || 0, precio = propio || num(m0.taller, true) || 0; // sin precio propio, vale el del primer molde
      if (precio) pagos.push({ ...x, quien: (m.tallerNombre || (propio ? '' : m0.tallerNombre) || '').trim(), precio, molde: m.nombre, cod: clave(codigo(m.nombre)) }); });
    const c = calcular(datosDe(g)); g.moldes.forEach((m, i) => { const f = c.moldes[i].final; if (m.nombre && f && c.cant) articulos.push({ ...x, i, quien: m.nombre, cod: clave(codigo(m.nombre)), precio: f, tela: (g.tela || '').trim(), precioTela: P('precio'), unidad: g.unidad }); });
    if (P('precio') && g.tela) telas.push({ ...x, quien: g.tela.trim(), precio: P('precio'), unidad: g.unidad });
    if (P('cortador')) cortes.push({ ...x, quien: 'Corte', precio: P('cortador'), gastos: P('gastos') });
    if (P('otros')) adics.push({ ...x, quien: (g.otrosNombre || '').trim(), precio: P('otros') }); }
  for (const a of [pagos, telas, cortes, adics, articulos]) a.sort((x, y) => y.dia.localeCompare(x.dia) || (parseInt(y.numero) || 0) - (parseInt(x.numero) || 0));
}
const primeros = (a, k) => [...new Map(a.map(x => [k(x), x]).reverse()).values()].reverse().sort((x, y) => y.dia.localeCompare(x.dia)); // el más nuevo de cada clave
let chips = {};
function sugerir(id, tit, a, texto, usar) { // botones para rellenar con un toque
  const e = $(id); if (!e) return; chips[id] = a.map(x => () => usar(x));
  const h = a.length ? `<p>${tit}</p><div>${a.map((x, i) => `<button data-chip="${id}" data-n="${i}"><b>${esc(texto(x))}</b><small>${esc(x.nota ? x.nota + ', ' : '')}${hace(x.dia)}</small></button>`).join('')}</div>` : '';
  if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; }
}
const usarTela = x => { s.tela = x.quien; s.precio = nf(x.precio, x.precio % 1 ? 2 : 0); s.unidad = x.unidad; telaVista = clave(x.quien); campos(); filas(); };
let telaVista = '';
function unidadDe(t) { const k = clave(t), v = k ? telas.filter(x => x.id !== s.id && clave(x.quien) === k).slice(0, 3) : []; if (!v.length) return null; // lo más usado de las últimas tres compras
  const m = v.filter(x => x.unidad === 'MTS').length; return { unidad: m * 2 > v.length ? 'MTS' : m * 2 < v.length ? 'KG' : v[0].unidad }; }
function ponerTela() { const k = clave(s.tela); if (k === telaVista) return; const u = unidadDe(s.tela); telaVista = k; if (u && u.unidad !== s.unidad) { s.unidad = u.unidad; filas(); } }

/* Qué talles usa cada molde, según los remitos anteriores */
function tipoDe(m) { const t = m.talles.map(x => String(x.t)); if (!t.length) return null; if (t.some(x => /[a-z]/i.test(x))) return 'Adultos'; if (t.some(x => +x >= 80)) return 'Corpiño'; if (t.some(x => +x > 6)) return 'Niños'; if (t.some(x => +x % 2)) return 'Número'; return porNombre(m.nombre); } // solo 2, 4 y 6: puede ser cualquiera de los dos
const porNombre = n => /\bn[ei][nñ][aeo]s?\b/i.test(n) ? 'Niños' : null;
function ordenarTipos(a) { const T = {}; for (const g of a) for (const m of g.moldes) { const t = tipoDe(m), k = clave(m.nombre); if (t) (T[k] ||= {})[t] = (T[k][t] || 0) + 1; }
  for (const g of a) if (g.importado) for (const m of g.moldes) m.curva = tipoDe(m) || Object.entries(T[clave(m.nombre)] || {}).sort((x, y) => y[1] - x[1])[0]?.[0] || m.curva; }
function previo(m) { const n = clave(m.nombre), c = clave(codigo(m.nombre)); if (!c) return null;
  for (const f of [x => clave(x.nombre) === n, x => clave(codigo(x.nombre)) === c]) for (const g of guardados) if (g.id !== s.id) { const v = g.moldes.find(x => x.talles.length && f(x)); if (v) return { g, m: v }; } return null; }
function ponerTalles(i, p) { const m = s.moldes[i], v = x => { const k = CURVAS[p.m.curva].indexOf(x.t); return k < 0 ? 99 : k; }; m.curva = p.m.curva; m.talles = p.m.talles.map(x => ({ ...x, t: String(x.t).toUpperCase() })).sort((a, b) => v(a) - v(b)); m.auto = p.g.id; s.filas.forEach(f => f.o && delete f.o[m.id]); talles(i); if (ajustando >= 0) filas(); }
function ponerMolde(i, fin) { // al elegir el molde quedan puestos el tipo de talle y los talles de la última vez
  const m = s.moldes[i], t = m.nombre.trim(); if (!t || s.id) return;
  if (fin && /^\d+$/.test(t)) { const n = guardados.flatMap(g => g.moldes).find(x => codigo(x.nombre) === t)?.nombre || LISTAS.moldes.find(x => codigo(x) === t); if (n) $(`m${i}nombre`).value = m.nombre = n; }
  if (m.talles.length && !m.auto) return; const conocido = guardados.some(g => g.moldes.some(x => clave(x.nombre) === clave(m.nombre))); if (!fin && !conocido) return;
  const p = previo(m); if (p) { if (m.auto !== p.g.id) ponerTalles(i, p); } else { if (m.auto) { m.talles = []; m.auto = ''; } const c = porNombre(m.nombre); if (c) m.curva = c; talles(i); } }
function sugerencias() {
  const otro = x => x.id !== s.id, k = clave(s.tela), por = u => u === 'MTS' ? 'el metro' : 'el kilo';
  s.moldes.forEach((m, i) => { const c = clave(codigo(m.nombre)), de = c ? primeros(pagos.filter(x => otro(x) && x.cod === c), x => clave(x.quien)).slice(0, 4) : [], ya = new Set(de.map(x => clave(x.quien)));
    const T = x => `${x.quien || 'Sin nombre'} ${plata(x.precio)}`, U = x => { if (x.quien) m.tallerNombre = x.quien; m.taller = nf(x.precio); moldes(); };
    sugerir(`sT${i}`, 'Lo último que pagaste por este molde', de, T, U);
    const lim = new Date(); lim.setDate(lim.getDate() - 180); const l = isoDe(lim);
    sugerir(`sO${i}`, de.length ? 'Otros talleres, por otros moldes' : 'Lo último de cada taller, por otros moldes', primeros(pagos.filter(x => otro(x) && x.quien && !ya.has(clave(x.quien)) && x.dia >= l), x => clave(x.quien)).slice(0, 4).map(x => ({ ...x, nota: sinCodigo(x.molde) })), T, U); });
  const mias = k ? telas.filter(x => otro(x) && clave(x.quien) === k) : [];
  const cm = clave(codigo(s.moldes[0].nombre)), delMolde = !k && cm ? primeros(articulos.filter(x => otro(x) && x.cod === cm && x.tela && x.precioTela).map(x => ({ ...x, quien: x.tela, precio: x.precioTela })), x => clave(x.quien)).slice(0, 5) : [];
  if (delMolde.length) sugerir('sTela', 'Telas que usaste con este molde', delMolde, x => `${x.quien} ${plata(x.precio)} ${por(x.unidad)}`, usarTela);
  else sugerir('sTela', mias.length ? `Lo último que pagaste por ${esc(mias[0].quien)}` : 'Últimas telas que compraste', mias.length ? primeros(mias, x => x.precio + x.unidad).slice(0, 3) : primeros(telas.filter(otro), x => clave(x.quien)).filter(x => !k || clave(x.quien).includes(k)).slice(0, 5),
    x => `${mias.length ? '' : x.quien + ' '}${plata(x.precio)} ${por(x.unidad)}`, usarTela);
  const u3 = unidadDe(s.tela); $('nTela').textContent = !u3 ? '' : u3.unidad === s.unidad ? `${s.tela.trim()} la comprás por ${u3.unidad === 'MTS' ? 'metro' : 'kilo'}, según tus últimos remitos. Si cambió, tocá la otra opción.` : `Ojo: las últimas veces compraste ${s.tela.trim()} por ${u3.unidad === 'MTS' ? 'metro' : 'kilo'}.`;
  sugerir('sCorte', 'Lo último que pagaste de corte', primeros(cortes.filter(otro), x => clave(x.quien) + x.precio + '/' + x.gastos).slice(0, 3).map(x => ({ ...x, nota: x.gastos ? 'más gastos ' + plata(x.gastos) : '' })), x => plata(x.precio), x => { s.cortador = nf(x.precio); s.gastos = x.gastos ? nf(x.gastos) : ''; campos(); });
  sugerir('sAdic', 'Últimos adicionales', primeros(adics.filter(otro), x => clave(x.quien)).slice(0, 4), x => `${x.quien} ${plata(x.precio)}`, x => { s.otrosNombre = x.quien; s.otros = nf(x.precio); campos(); });
}
let verP = 'talleres', masP = new Set();
function precios() {
  if ($('pPrecios').hidden) return; const q = clave($('buscaP').value), T = verP === 'talleres', A = verP === 'moldes', base = T ? pagos : A ? articulos : verP === 'telas' ? telas : cortes, sin = 'Sin nombre de taller';
  document.querySelectorAll('[data-vp]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vp === verP));
  const a = base.filter(x => !q || clave([x.quien || (T ? sin : ''), x.molde, x.tela].join(' ')).includes(q)), g = new Map(); a.forEach(x => { const k = clave(x.quien); g.has(k) ? g.get(k).push(x) : g.set(k, [x]); });
  const u = x => A ? ' por prenda terminada' : x.unidad ? (x.unidad === 'MTS' ? ' el metro' : ' el kilo') : T ? ' por prenda' : '';
  $('listaP').innerHTML = !cargado ? '<p>Cargando…</p>' : [...g].sort((x, y) => !x[0] - !y[0]).map(([k, v]) => {
    const f = T ? primeros(v, x => x.cod) : A ? v : v.filter((x, i) => i === v.length - 1 || x.precio !== v[i + 1].precio), todos = masP.has(verP + k), n = T ? 6 : 3;
    return `<div class="quien"><h3>${esc(v[0].quien || sin)}</h3><p>Último: <b>${plata(v[0].precio)}</b>${u(v[0])}, ${hace(v[0].dia)}</p><ul>${f.slice(0, todos ? 999 : n).map(x => { const antes = T && v.find(y => y.cod === x.cod && y.dia <= x.dia && y.precio !== x.precio);
      return `<li><span>${T ? esc(x.molde) : A ? `Remito ${esc(x.numero)}<small>${esc(x.tela)}${x.precioTela ? ` a ${plata(x.precioTela)}` : ''}</small>` : 'Desde el remito ' + esc(x.numero)}${antes ? `<small>antes ${plata(antes.precio)}, ${hace(antes.dia)}</small>` : ''}${x.gastos ? `<small>más gastos ${plata(x.gastos)}</small>` : ''}</span><b>${plata(x.precio)}</b><small>${hace(x.dia)}</small></li>`; }).join('')}</ul>${f.length > n ? `<button data-masp="${esc(k)}">${todos ? 'Ver menos' : `Ver los ${f.length}`}</button>` : ''}${A ? `<button data-calc="${esc(v[0].id)}" data-i="${v[0].i}" style="margin:8px 8px 0 0">Calcular cuánto sale ahora</button>` : ''}</div>`; }).join('') || `<p>${q ? 'No hay precios con esa búsqueda.' : 'Todavía no hay precios guardados.'}</p>`;
}

/* ---------- cuánto saldría ahora: se prueba sobre un remito guardado, sin cambiarlo ---------- */
let sim = null; const SPLATA = ['precio', 'corte', 'gastos', 'otros', 'taller'];
function costo(v, u) { const kg = u === 'MTS' ? v.mts : v.rinde ? v.mts / v.rinde : 0, tela = mround(kg * v.precio, 10), corte = v.cant ? (v.corte + v.gastos) / v.cant : 0;
  return { tela, corte, final: mround(tela + corte + v.otros, 10) + v.taller, comprar: kg * v.cant, plata: kg * v.cant * v.precio }; }
function baseDe(g, i) { const r = datosDe(g), c = calcular(r), m = r.moldes[i], k = c.moldes[i], kg = c.dif ? c.kg * k.pct / k.cant : c.cant ? c.kg / c.cant : 0, rinde = r.unidad === 'KG' ? c.kgAMts : 1;
  return { u: r.unidad, v: { precio: r.precio, rinde, mts: kg * rinde, cant: c.cant, corte: r.cortador, gastos: r.gastos, otros: i && m.sinOtros ? 0 : r.otros, taller: m.taller || r.moldes[0].taller } }; }
function ultimos(g, i) { const m = g.moldes[i], n = clave(m.nombre), c = clave(codigo(m.nombre)), o = {}, tela = telas.find(x => clave(x.quien) === clave(g.tela) && x.unidad === g.unidad), ta = pagos.find(x => clave(x.molde) === n) || pagos.find(x => x.cod === c), ad = sim.base.v.otros && adics.find(x => clave(x.quien) === clave(g.otrosNombre));
  if (tela) o.precio = tela; if (cortes[0]) { o.corte = cortes[0]; o.gastos = { ...cortes[0], precio: cortes[0].gastos }; } if (ta) o.taller = ta; if (ad) o.otros = ad; return o; }
function elegir(id, i) { const g = guardados.find(x => x.id === id); if (!g) return; const base = baseDe(g, i); sim = { g, i, base, v: { ...base.v } }; sim.ult = ultimos(g, i); panel('verCalc', true); }
function listaC() { const q = clave($('buscaC').value), a = articulos.filter(x => !q || clave([x.numero, x.quien, x.tela].join(' ')).includes(q)).slice(0, 12);
  $('listaC').innerHTML = !cargado ? '<li>Cargando…</li>' : a.map(x => `<li><button data-calc="${esc(x.id)}" data-i="${x.i}">${esc(x.numero)} ${esc(x.quien)}<small>${esc(x.tela)}, terminado ${plata(x.precio)}, ${hace(x.dia)}</small></button></li>`).join('') || '<li>No hay remitos con esa búsqueda.</li>'; }
function calculadora() {
  if ($('pCalc').hidden) return;
  if (!sim) { if (!$('buscaC')) $('calcIn').innerHTML = '<label>Elegí un remito anterior: buscá por número, molde o tela<input id="buscaC" type="search" autocomplete="off"></label><ul id="listaC"></ul>'; return listaC(); }
  const { g, i, v, base, ult } = sim, kg = base.u === 'KG', I = (k, l, d = 0) => `<label>${l}<input data-s="${k}" id="s_${k}" inputmode="decimal" autocomplete="off" value="${v[k] ? nf(v[k], v[k] % 1 ? d || 2 : 0) : ''}"><small>${ult[k] ? `Último: ${plata(ult[k].precio)}, ${hace(ult[k].dia)}` : ''}</small></label>`;
  $('calcIn').innerHTML = `<p style="margin:0 0 10px"><b>Remito ${esc(g.numero)}, ${hace(diaDe(g))}</b><br>${esc(g.moldes[i].nombre)}, ${esc(g.tela)}</p><div class="row">${g.moldes.length > 1 ? g.moldes.map((m, j) => `<button data-calc="${esc(g.id)}" data-i="${j}" aria-pressed="${j === i}">${esc(sinCodigo(m.nombre))}</button>`).join('') : ''}<button data-sim="hoy">Poner los últimos precios</button><button data-sim="volver">Volver a los de ese remito</button><button data-sim="otro">Elegir otro</button></div>
<dl id="sTop" aria-live="polite"></dl><div class="g">${I('precio', kg ? 'Tela, precio por kilo $' : 'Tela, precio por metro $')}${kg ? I('rinde', 'Rinde: metros por kilo') : ''}${I('mts', 'Metros por prenda', 3)}${I('taller', 'Taller por prenda $')}${I('cant', 'Cantidad de prendas')}${I('corte', 'Corte, total $')}${I('gastos', 'Gastos de corte, total $')}${I('otros', `${esc(g.otrosNombre || 'Adicional')} por prenda $`)}</div><dl id="sRes"></dl><p id="sCompra" style="font-weight:600;margin:0 0 12px"></p>
<button class="p" data-sim="remito">Empezar un remito nuevo con estos precios</button><p class="nota">Acá podés probar tranquilo: el remito ${esc(g.numero)} no se modifica.</p>`; simular();
}
function simular() { const { base, v } = sim, a = costo(base.v, base.u), b = costo(v, base.u), d = b.final - a.final;
  const D = l => l.map(([t, x, c]) => `<div><dt>${t}</dt><dd class="${c || ''}">${x}</dd></div>`).join('');
  $('sTop').innerHTML = D([['Sale ahora', plata(b.final), 'fin'], ['Salió antes', plata(a.final)], ['Diferencia', !d ? 'Igual' : (d > 0 ? '+ ' : '− ') + plata(Math.abs(d)) + (a.final ? ` (${nf(Math.abs(d) / a.final * 100)}%)` : '')]]);
  $('sRes').innerHTML = D([['Tela por prenda', plata(b.tela)], ['Corte por prenda', plata(b.corte)], ['Taller por prenda', plata(v.taller)], ...(v.otros ? [['Adicional por prenda', plata(v.otros)]] : [])]);
  $('sCompra').textContent = b.comprar ? `Para ${nf(v.cant)} prendas hay que comprar ${nf(b.comprar, 1)} ${base.u === 'KG' ? 'kilos' : 'metros'} de tela: ${plata(b.plata)}.` : 'Faltan datos para calcular la tela.'; }
const SIM = {
  hoy() { for (const k in sim.ult) sim.v[k] = sim.ult[k].precio; calculadora(); }, volver() { sim.v = { ...sim.base.v }; calculadora(); }, otro() { sim = null; $('calcIn').innerHTML = ''; calculadora(); },
  remito() { const antes = structuredClone(estado()), habia = tocado, { g, i, v } = sim, P = x => x ? nf(x, x % 1 ? 2 : 0) : ''; s = vacio(); foto = null; ajustando = -1; tocado = true; repetir(g);
    s.precio = P(v.precio); s.cortador = P(v.corte); s.gastos = P(v.gastos); if (!(i && g.moldes[i].sinOtros)) s.otros = P(v.otros); if (v.taller !== sim.base.v.taller) s.moldes[i].taller = P(v.taller);
    panel(); todo(); irA(1); msg(`Remito nuevo con los talles y las medidas del ${g.numero} y estos precios.`, habia && 'Volver al anterior', () => poner(antes), 12000); } };

/* ---------- pasos ---------- */
function irA(n, arriba = true) {
  paso = Math.min(4, Math.max(1, n)); document.body.dataset.paso = paso;
  document.querySelectorAll('[data-paso-de]').forEach(e => { e.hidden = +e.dataset.pasoDe !== paso; });
  $('atras').hidden = paso === 1; $('sigue').hidden = paso === 4; $('guardar').hidden = $('pdf').hidden = paso !== 4; if (paso === 1) verTizada(); if (paso === 3 && !num(s.cortador, true)) $('dCorte').open = true;
  if ($('msg').lastElementChild.hidden) $('msg').hidden = true; marcarPasos(); if (arriba) scrollTo(0, 0); borrador();
}
function marcarPasos() { const f = ultimo ? faltantes(ultimo.r, ultimo.c) : []; document.querySelectorAll('[data-ir]').forEach(b => { const n = +b.dataset.ir; if (!b.closest('#pasos')) return; n === paso ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); b.classList.toggle('listo', n < 4 && !f.some(x => x.p === n)); }); }

/* ---------- pantalla ---------- */
const opciones = (id, a) => { const v = [...new Map(a.filter(Boolean).map(x => [x.toLowerCase(), x])).values()]; $(id).innerHTML = v.map(x => `<option value="${esc(x)}">`).join(''); };
function listas() {
  const cod = new Set(LISTAS.moldes.map(codigo)), mios = guardados.filter(g => !g.importado); historial();
  opciones('dMoldes', [...guardados.flatMap(g => g.moldes.map(m => m.nombre)).filter(m => LISTAS.moldes.includes(m) || !cod.has(codigo(m))), ...LISTAS.moldes]); opciones('dTelas', [...LISTAS.telas, ...mios.map(g => g.tela)]);
  opciones('dColores', [...LISTAS.colores, ...mios.flatMap(g => (g.filas || []).map(f => f.color))]); opciones('dTalleres', pagos.map(x => x.quien));
}
// Paso 1: primero la lista de tizadas; elegida una, se ve el resumen y cada cosa se corrige con su lápiz
let eligiendo = false, manual = false, medAbierto = false, nombreT = ''; const edM = new Set();
const sinNada = () => !foto && !s.fotoId && !s.largo && !manual && s.moldes.every(m => !m.nombre && !m.talles.length);
function verTizada() {
  const nada = sinNada(), lista = eligiendo || nada; $('elegir').hidden = paso !== 1 || !lista; $('elegida').hidden = paso !== 1 || lista; $('volverT').hidden = nada; $('sigue').disabled = paso === 1 && lista;
  const falta = !s.largo || !s.ancho, ab = medAbierto || falta; $('medEdit').hidden = !ab; $('lapizMed').hidden = falta; $('lapizMed').setAttribute('aria-expanded', ab); $('tituloT').textContent = nombreT || 'Tizada';
  $('medidas').innerHTML = [['Largo', s.largo], ['Ancho', s.ancho], ['Aprov.', s.aprov && s.aprov + '%']].map(([k, v]) => `<span>${k}<b>${esc(v || '–')}</b></span>`).join(''); }
const tallesDe = m => { const extra = m.talles.map(t => t.t).filter(t => !CURVAS[m.curva].includes(t));
  return [...CURVAS[m.curva], ...extra].map(t => { const x = m.talles.find(a => a.t === t);
    return `<div class="${x ? 'on' : ''}"><button class="n" data-t="${esc(t)}" data-d="1" aria-pressed="${!!x}" aria-label="Talle ${esc(t)}${x ? `, por ${x.n}. Tocá para sumar` : ''}">${esc(t)}${x ? `<b>×${x.n}</b>` : ''}</button>${x ? `<button class="x" data-t="${esc(t)}" data-d="-1" aria-label="Bajar talle ${esc(t)}">−</button>` : ''}</div>`; }).join(''); };
function talles(i) { const m = s.moldes[i], e = document.querySelector(`[data-molde="${i}"]`); e.querySelector('.seg').innerHTML = Object.keys(CURVAS).map(c => `<button data-cv="${c}" aria-pressed="${m.curva === c}" style="padding:0 4px">${c}</button>`).join(''); e.querySelector('.tal').innerHTML = tallesDe(m); e.querySelector('.tipo summary').textContent = 'Tipo de talle: ' + m.curva;
  e.querySelector('h3').innerHTML = `${esc(m.nombre || 'Molde sin nombre')}<small>${m.curva === 'Número' ? 'Talles por número' : 'Talles de ' + m.curva.toLowerCase()}</small>`; e.querySelector('.ver').innerHTML = m.talles.map(t => `<span>${esc(t.t)}${t.n > 1 ? `<b>×${t.n}</b>` : ''}</span>`).join(''); }
function moldes() {
  const n = s.moldes.length, I = (i, k, l, x = 'inputmode="decimal"') => `<label>${l}<input id="m${i}${k}" data-m="${i}" data-mk="${k}" ${x} autocomplete="off" value="${esc(s.moldes[i][k])}"></label>`;
  s.moldes.forEach(m => { if (!m.nombre || !m.talles.length) edM.add(m.id); }); const ab = m => edM.has(m.id); $('masCosas').hidden = !s.moldes.some(ab);
  $('moldes').innerHTML = s.moldes.map((m, i) => `<div class="molde" data-molde="${i}"><div class="cab"><h3></h3><button class="lapiz" data-lapiz="${i}" aria-expanded="${ab(m)}" aria-label="${ab(m) ? 'Listo' : 'Corregir este molde y sus talles'}"></button></div><div class="ver" ${ab(m) ? 'hidden' : ''}></div><div class="editor" ${ab(m) ? '' : 'hidden'}><div class="nom">${I(i, 'nombre', n > 1 ? `Molde ${i + 1}` : 'Molde', 'list="dMoldes" placeholder="Escribí el número o el nombre"')}${n > 1 ? `<button class="quitar" data-qm="${i}" aria-label="Quitar molde ${i + 1}">×</button>` : ''}</div><div class="rep"></div><div class="tal"></div><p class="nota">Tocá un talle para sumarlo (×2, ×3). Con − lo bajás.</p><details class="tipo"><summary></summary><div class="seg"></div></details>${i ? `<label class="chk vcolla"><input type="checkbox" id="m${i}colla" data-m="${i}" data-mc="colla" ${m.colla ? 'checked' : ''}>Este molde lleva collareta</label><label class="chk"><input type="checkbox" id="m${i}sinOtros" data-m="${i}" data-mc="sinOtros" ${m.sinOtros ? 'checked' : ''}>Este molde no lleva el adicional (elástico)</label>` : ''}</div></div>`).join('');
  s.moldes.forEach((_, i) => talles(i)); $('masMolde').hidden = n >= MAXM; $('reparto').hidden = n < 2; if (s.moldes.some(m => m.metros)) $('reparto').open = true;
  $('metros').innerHTML = s.moldes.map((m, i) => I(i, 'metros', `Metros molde ${i + 1}`)).join('');
  $('talleres').innerHTML = s.moldes.map((m, i) => `<div class="g" style="margin-top:12px">${I(i, 'tallerNombre', n > 1 ? `Taller molde ${i + 1}` : 'Taller', 'list="dTalleres"')}${I(i, 'taller', 'Precio por unidad $')}</div><div class="sug" id="sT${i}"></div><div class="sug" id="sO${i}"></div>`).join('') + (n > 1 ? '<p class="nota">Si un molde queda sin precio, se cuenta al precio del primero.</p>' : '');
}
function filas() {
  $('colores').innerHTML = s.filas.map((f, i) => { const I = (k, l, cl = '', x = 'inputmode="decimal"') => `<label class="${cl}">${l}<input id="f${i}${k}" data-f="${i}" data-fk="${k}" ${x} autocomplete="off" value="${esc(f[k] || '')}"></label>`;
    const aj = s.moldes.map((m, k) => (s.moldes.length > 1 ? `<b>${esc(m.nombre || 'Molde ' + (k + 1))}</b>` : '') + m.talles.map(t => `<label>${esc(t.t)}<input id="a${i}_${k}_${esc(t.t)}" data-aj="${i}" data-o="${esc(m.id)}" data-t="${esc(t.t)}" inputmode="numeric" autocomplete="off" placeholder="${(num(f.capas) || 0) * t.n}" value="${esc(f.o?.[m.id]?.[t.t] ?? '')}"></label>`).join('')).join('');
    return `<div class="col ${s.porColor ? 'k' : ''}">${I('color', 'Color', 'c', 'list="dColores"')}${s.porColor ? I('kg', s.unidad === 'KG' ? 'Kilos' : 'Metros') : ''}${I('rollos', 'Rollos')}${I('capas', 'Capas')}<button class="quitar" data-q="${i}" aria-label="Quitar color ${i + 1}">×</button><small id="p${i}"></small>${ajustando === i ? `<div class="aj">${aj}</div>` : ''}</div>`; }).join('');
  $('masColor').disabled = s.filas.length >= MAXC;
}
function pintarFoto() {
  $('fotoIn').innerHTML = foto ? `<img src="${esc(foto.src)}" alt="Tizada">` : s.fotoId ? 'Cargando la foto…' : '<b>Sin imagen</b>Tocá acá para poner la foto de la tizada.'; $('foto').classList.toggle('hay', !!foto); $('foto').classList.remove('grande');
  $('fotoBtns').hidden = !foto; $('lectura').textContent = '';
}
const campos = () => { document.querySelectorAll('[data-k]').forEach(e => { e.value = s[e.dataset.k] ?? ''; }); document.querySelectorAll('[data-c]').forEach(e => { e.checked = !!s[e.dataset.c]; }); };
function todo() {
  campos();   $('dColla').open = !!s.collaMts || s.porColor; moldes(); filas(); pintarFoto(); calc();
}
let ultimo;
function calc() {
  const r = datos(), c = calcular(r); ultimo = { r, c }; verTizada(); $('resCorte').textContent = `Corte ${plata(r.cortador || 0)}, gastos ${plata(r.gastos || 0)}${r.otros ? `, ${s.otrosNombre || 'adicional'} ${plata(r.otros)}` : ', sin adicional'}`;
  $('fecha').value = r.fecha; const kg = s.unidad === 'KG';
  document.querySelectorAll('.vcolla').forEach(e => { e.hidden = !r.collaMts; });
  document.querySelectorAll('[data-u]').forEach(b => b.setAttribute('aria-pressed', b.dataset.u === s.unidad));
  $('lTotal').firstElementChild.textContent = kg ? 'Kilos totales' : 'Metros totales'; $('lTotal').hidden = s.porColor;
  $('lPrecio').textContent = kg ? 'Precio por kilo $' : 'Precio por metro $'; $('lPorColor').textContent = kg ? 'Cargar los kilos por color' : 'Cargar los metros por color';
  document.querySelectorAll('[data-k][inputmode=decimal]').forEach(e => e.classList.toggle('mal', Number.isNaN(num(e.value, PLATA.includes(e.dataset.k)))));
  const ajustada = f => s.moldes.some(m => Object.keys(f.o?.[m.id] || {}).length);
  s.filas.forEach((f, i) => { const q = calcular({ ...r, filas: [{ capas: num(f.capas) || 0, o: f.o }] }).filas[0], p = $('p' + i), tot = suma(q.p); if (!p) return;
    p.innerHTML = tot || q.mts ? `${nf(tot)} prendas, ${nf(q.mts, 1)} m${q.colla ? `, collareta ${nf(q.colla, 1)}` : ''}${ajustada(f) ? ', <b class="aviso">corregido a mano</b>' : ''}<button data-abrir="${i}">${ajustando === i ? 'Listo' : 'Corregir'}</button>` : ''; });
  const res = [['Prendas', nf(c.cant)], ['Metros usados', nf(c.usados)], [kg ? 'Metros por kilo' : c.kgAMts < 0 ? 'Metros que faltan' : 'Metros que sobran', nf(Math.abs(c.kgAMts), 2)], ['Total tela', plata(c.tela)],
    ...(c.dif ? c.moldes.map((m, i) => [`Prenda + corte, molde ${i + 1}`, plata(m.conCorte)]) : [['Prenda + corte', plata(c.conCorte)]]), ...c.moldes.flatMap((m, i) => m.final ? [[r.moldes.length > 1 ? `Final con taller, molde ${i + 1}` : 'Final con taller', plata(m.final)]] : []), ['Inversión total', plata(c.inversion)]];
  $('res').innerHTML = res.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('falta').innerHTML = tocado ? faltantes(r, c).map(x => `<li><button data-ir="${x.p}">${esc(x.t)}</button></li>`).join('') : ''; marcarPasos(); sugerencias();
  $('hoja').innerHTML = dibujar(r, c, foto).map(aSvg).join('');
  $('bTxt').innerHTML = `<b>${nf(c.cant)}</b> prendas<br>${c.dif ? 'precio según molde' : plata(c.conCorte) + ' c/u'}`;
  const m0 = r.moldes[0];
  s.moldes.forEach((m, i) => { const e = document.querySelector(`[data-molde="${i}"] .rep`); if (!e) return; let h = '';
    if (!s.id && m.auto) { const g = guardados.find(x => x.id === m.auto); if (g) h = `<p class="nota">Puse los talles del remito ${esc(g.numero)}, ${hace(diaDe(g))}. Si cambió algo, corregilo acá abajo.</p>` + (!i && s.moldes.length === 1 && !s.tela && !s.precio ? `<button data-rep="${esc(g.id)}" data-todo="1">Traer también las medidas, la tela y los precios del ${esc(g.numero)}</button>` : ''); }
    else if (!s.id && !m.talles.length) { const p = previo(m); if (p) h = `<button class="p" data-rep="${esc(p.g.id)}">Poner los talles del remito ${esc(p.g.numero)}, ${hace(diaDe(p.g))}</button>`; }
    if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } });
  const cms = m0.talles.map((t, i) => num(s.elas[t.t] ?? 64 + 3 * i) || 0), m = c.moldes[0].tot.reduce((a, q, i) => a + q * cms[i], 0) / 100;
  if (!$('elas').contains(document.activeElement)) $('elas').innerHTML = m0.talles.map((t, i) => `<label>${esc(t.t)}<input id="e_${esc(t.t)}" data-e="${esc(t.t)}" inputmode="decimal" autocomplete="off" value="${esc(s.elas[t.t] ?? 64 + 3 * i)}"></label>`).join('');
  $('elasTot').textContent = m ? `${nf(m)} metros: ${nf(m / 50, 1)} rollos de 50 m, o ${nf(m / 500, 2)} paquetes de 500 m` : 'Cargá talles y capas para ver el total.';
  borrador();
}
function repetir(g) {
  aMano.clear();
  for (const k of ['tela', 'largo', 'ancho', 'aprov', 'unidad', 'precio', 'collaMts', 'collaAncho', 'cortador', 'gastos', 'otros', 'otrosNombre']) if (g[k] !== undefined) s[k] = g[k];
  s.moldes = structuredClone(g.moldes); s.moldes.forEach(m => { delete m.auto; }); telaVista = clave(s.tela); s.filas.forEach(f => delete f.o); s.elas = structuredClone(g.elas || {}); todo();
}
let tMsg;
function msg(t, btn, fn, ms = 6000) { clearTimeout(tMsg); $('msg').hidden = false; $('msg').firstElementChild.textContent = t; const b = $('msg').lastElementChild; b.hidden = !btn; b.textContent = btn || ''; b.onclick = () => { $('msg').hidden = true; fn(); }; tMsg = setTimeout(() => $('msg').hidden = true, ms); }

/* ---------- borrador en este dispositivo ---------- */
let tB; const estado = () => ({ s, foto, tocado, paso });
function borrador() { clearTimeout(tB); tB = setTimeout(() => { if (!tocado) return; try { localStorage.setItem('remito-borrador', JSON.stringify(estado())); } catch { try { localStorage.setItem('remito-borrador', JSON.stringify({ s, foto: null, tocado, paso })); } catch {} } }, 400); }
const poner = (e, p) => { aMano.clear(); s = { ...vacio(), ...migrar(e.s) }; telaVista = clave(s.tela); foto = e.foto || null; tocado = !!e.tocado; ajustando = -1; eligiendo = manual = medAbierto = false; edM.clear(); nombreT = s.id ? 'Remito ' + s.numero : ''; todo(); irA(p || e.paso || 1); if (!foto && s.fotoId) traerFoto(); };

/* ---------- foto ---------- */
async function leerFoto(blob) {
  const src = URL.createObjectURL(blob);
  try { const im = new Image(); im.src = src; await im.decode(); const e = Math.min(1, 2200 / im.naturalWidth, 2200 / im.naturalHeight), cv = document.createElement('canvas');
    cv.width = Math.round(im.naturalWidth * e); cv.height = Math.round(im.naturalHeight * e); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0, cv.width, cv.height);
    return { src: cv.toDataURL('image/jpeg', 0.88), w: cv.width, h: cv.height }; } finally { URL.revokeObjectURL(src); }
}
// La tizada de Audaces trae todo: medidas, moldes, talles y las piezas para dibujarla
// Con el número de cada molde se rellena lo último que se pagó: taller de cada uno y tela. No pisa lo escrito a mano
let telaAuto = ''; const telaYa = () => clave(s.tela) + '/' + s.precio;
function rellenar() {
  const es = m => { const c = clave(codigo(m.nombre)), n = clave(m.nombre); return (x, nom) => x.id !== s.id && (c ? x.cod === c : clave(nom) === n); }, puse = [], sin = [];
  s.moldes.forEach(m => { if (m.taller) return; const e = es(m), x = pagos.find(q => e(q, q.molde)); if (!x) return sin.push(sinCodigo(m.nombre) || m.nombre); m.taller = nf(x.precio); if (x.quien && !m.tallerNombre) m.tallerNombre = x.quien; puse.push(`${s.moldes.length > 1 ? (sinCodigo(m.nombre) || m.nombre) + ', taller' : 'Taller'} ${x.quien ? x.quien + ' ' : ''}${plata(x.precio)} (remito ${x.numero})`); });
  if (!s.tela && !s.precio || telaAuto && telaAuto === telaYa()) { s.tela = s.precio = telaAuto = telaVista = ''; let a; for (const m of s.moldes) { const e = es(m); if (a = articulos.find(q => q.tela && q.precioTela && e(q, q.quien))) break; }
    if (a) { const u = telas.find(q => q.id !== s.id && clave(q.quien) === clave(a.tela) && q.unidad === a.unidad) || { ...a, precio: a.precioTela }; usarTela({ ...u, quien: a.tela }); telaAuto = telaYa(); puse.unshift(`Tela ${a.tela} ${plata(u.precio)} ${u.unidad === 'MTS' ? 'el metro' : 'el kilo'} (remito ${u.numero})`); } }
  return (puse.length ? `<b>Puse lo último que pagaste. Revisalo:</b><br>${puse.map(esc).join('<br>')}` : '') + (sin.length ? `${puse.length ? '<br>' : ''}Sin precio de taller anterior: ${esc(sin.join(', '))}.` : ''); }
async function ponerTizada(file, deLista) { // de la lista: queda todo como dice la tizada
  let a; try { a = leerAmk(await file.arrayBuffer()); } catch (e) { return msg(e instanceof RangeError ? 'No pude leer esa tizada. Puede estar incompleta.' : e.message); }
  const antes = structuredClone(estado()), n = /^\s*(\d{3,4})(?!\d)/.exec(file.name)?.[1], limpio = x => { const z = nf(x, 3).replace(/(,\d*?)0+$/, '$1'); return z.replace(/,$/, ''); };
  s.largo = nf(a.largo, 2); s.ancho = limpio(a.ancho); s.aprov = nf(a.aprov); if (a.dibujo) { foto = dibujarAmk(a); s.fotoId = ''; }
  const cambiaNum = n && !s.id && !guardados.some(g => g.numero === n); if (cambiaNum) s.numero = n;
  const vacios = s.moldes.every(m => !m.talles.length || m.auto) && a.moldes.length > 0, igual = s.moldes.every(m => !m.nombre) || !s.id;
  const pone = () => { s.moldes = a.moldes.slice(0, MAXM).map(x => { const m = molde({ nombre: nombreDe(x) }), T = { nombre: m.nombre, talles: x.talles }, p = previo(m), ya = s.moldes.find(y => y.nombre && clave(y.nombre) === clave(m.nombre)); if (ya) Object.assign(m, { colla: ya.colla, sinOtros: ya.sinOtros, tallerNombre: ya.tallerNombre, taller: ya.taller }); m.curva = tipoDe(T) || p?.m.curva || 'Número'; const o = CURVAS[m.curva], v = q => { const k = o.indexOf(q.t); return k < 0 ? 99 : k; }; m.talles = x.talles.map(q => ({ ...q })).sort((q, w) => v(q) - v(w)); return m; }); s.filas.forEach(f => delete f.o); ajustando = -1; };
  const directo = a.moldes.length > 0 && (vacios && igual || deLista && !s.id); let relleno = ''; if (directo) { edM.clear(); pone(); if (!s.id) relleno = rellenar(); } aMano.clear(); eligiendo = medAbierto = false; nombreT = file.name.replace(/\.amk$/i, '').replace(/\s+/g, ' ').trim(); tocado = true; todo(); scrollTo(0, 0);
  $('lectura').innerHTML = `${a.dibujo ? '' : '<b class="aviso">El dibujo de esta no lo pude armar: poné la foto.</b> '}${a.moldes.length > MAXM ? `<b class="aviso">Trae ${a.moldes.length} moldes y entran ${MAXM}.</b>` : ''}${a.moldes.length ? '' : '<b class="aviso">No encontré los moldes: cargalos a mano.</b>'}${relleno}`;
  if (!directo && a.moldes.length) msg('Puse las medidas. ¿Cambio también los moldes y los talles por los de la tizada?', 'Cambiarlos', () => { const l = $('lectura').innerHTML; pone(); const q = s.id ? '' : rellenar(); todo(); $('lectura').innerHTML = l + q; msg('Moldes y talles puestos.', 'Deshacer', () => poner(antes), 10000); }, 20000);
  else { const otro = !s.id && guardados.find(g => g.numero === n); if (otro) msg(`El ${n} ya tiene un remito guardado.`, 'Abrir ese', () => poner({ s: structuredClone(otro), foto: null, tocado: true }, 4), 12000); else msg('Tizada cargada. Revisá los talles.', 'Deshacer', () => poner(antes), 8000); }
}
// Tizadas que la PC sube sola: se elige una y se baja recién ahí
// Se leen de Google Drive (carpeta Tizadas) con el permiso de quien mira. Las últimas quedan copiadas en la página para quien no tenga ese Drive.
let dePC = [], masPC = false, mcp = null, drive = null, avisoDrive = '', copiando = false, baseLista = false;
const DRIVE = 'Google Drive', CARPETA = '1wFoFH2shmTY3m9A62qkb_F47rDFgOkFv';
const enPC = () => drive ? drive.map(g => dePC.find(t => t.nombre === g.nombre && t.fecha === g.fecha) || g) : dePC;
async function verDrive(refresh) {
  if (!mcp) return; avisoDrive = 'Buscando las tizadas en Google Drive…'; listaPC();
  try { const r = await mcp.callTool(DRIVE, 'search_files', { query: `parentId = '${CARPETA}' and title contains '.amk'`, orderBy: 'modifiedTime desc', pageSize: 50, excludeContentSnippets: true }, refresh ? { cache: { refresh: true } } : undefined);
    if (!Array.isArray(r.payload?.files)) throw { code: 'upstream_error' };
    drive = r.payload.files.filter(f => /\.amk$/i.test(f.title)).map(f => ({ id: 'g' + f.id, gid: f.id, nombre: f.title.replace(/\.amk$/i, '').trim(), fecha: Date.parse(f.modifiedTime) })); avisoDrive = drive.length ? '' : 'No encontré tizadas en la carpeta de Drive.'; copiar();
  } catch (e) { console.error(e); avisoDrive = ({ needs_reauth: 'Hay que volver a conectar Google Drive en Claude: Configuración, Conectores.', server_not_connected: 'Google Drive no está conectado en tu cuenta de Claude: Configuración, Conectores.', selection_required: 'Tenés más de un Google Drive conectado: elegí cuál usar.', approval_required: 'Falta tu permiso para leer Google Drive.', consent_required: 'Falta tu permiso para leer Google Drive.', not_in_manifest: 'Esta página no tiene permiso para leer tu Google Drive.', held_export: e.message })[e.code] || 'No pude leer Google Drive.'; }
  listaPC(); }
async function bajarDrive(gid) { const r = await mcp.callTool(DRIVE, 'download_file_content', { fileId: gid }, { cache: false }), b = r.payload?.content || r.content?.find(x => x.resource?.blob)?.resource.blob; if (typeof b !== 'string' || !b) throw new Error('Drive no mandó el archivo'); return b; }
const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
async function copiar() { // de a una, solo las 10 últimas que falten
  if (copiando || !drive || !baseLista || !db) return; copiando = true;
  try { for (const g of drive.slice(0, 10)) { if (dePC.some(t => t.nombre === g.nombre && t.fecha === g.fecha)) continue; const b64 = await bajarDrive(g.gid); if (b64.length > 250000) continue; const d = { nombre: g.nombre, fecha: g.fecha }; try { const a = leerAmk(bytes(b64).buffer); d.largo = a.largo; d.ancho = a.ancho; d.aprov = a.aprov; } catch { } await db.doc('tizarchivos/' + g.id).set({ b64 }); await db.doc('tizadas/' + g.id).set(d); } } catch (e) { console.error(e); } finally { copiando = false; } }
function listaPC() { const e = $('dePC'), ult = new Map(); [...enPC()].sort((a, b) => b.fecha - a.fecha).forEach(t => { if (!ult.has(t.nombre)) ult.set(t.nombre, t); }); const a = [...ult.values()]; e.hidden = !a.length && !avisoDrive;
  const con = t => { const n = /^\s*(\d{3,4})(?!\d)/.exec(t.nombre)?.[1]; return n && guardados.some(g => g.numero === n); };
  const dib = t => { const d = t.dib; if (!d || !Array.isArray(d.p)) return '<div class="sin">Sin dibujo</div>'; return `<svg viewBox="0 0 ${+d.w || 1} ${+d.h || 1}" stroke="#000" stroke-width="1.5" aria-hidden="true">${d.p.map(([c, z]) => /^[0-9a-f]{6}$/.test(c) && /^[\d ,-]+$/.test(z) ? `<polygon fill="#${c}" points="${z}"/>` : '').join('')}</svg>`; };
  const h = `${avisoDrive ? `<p class="nota">${esc(avisoDrive)}</p>` : ''}<div class="tiz">${a.slice(0, masPC ? 60 : 6).map(t => `<button data-pc="${esc(t.id)}">${dib(t)}<span><b>${esc(t.nombre)}</b>${t.largo ? `<i>${nf(t.largo, 2)} × ${nf(t.ancho, 2)} m${t.aprov ? `, ${nf(t.aprov)}%` : ''}</i>` : ''}<small>${hace(isoDe(new Date(t.fecha)))}${con(t) ? ', ya tiene remito' : ''}</small></span></button>`).join('')}</div><div class="row">${a.length > 6 ? `<button data-pc="mas">${masPC ? 'Ver menos' : 'Ver más tizadas'}</button>` : ''}${mcp ? '<button data-pc="drive">Buscar nuevas</button>' : ''}</div>`;
  if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } $('otra').open = !a.length; }
async function traerPC(id) { if (id === 'mas') { masPC = !masPC; return listaPC(); } if (id === 'drive') return verDrive(true); if (ocupado) return; const t = enPC().find(x => x.id === id); if (!t) return; ocupado = true; msg('Trayendo la tizada…');
  try { let b = t.gid ? await bajarDrive(t.gid) : (await db.doc('tizarchivos/' + id).get()).data()?.b64; if (!b) throw new Error('no está el archivo'); await ponerTizada(new File([bytes(b)], t.nombre + '.amk'), true); } catch (e) { console.error(e); msg('No pude traer esa tizada: ' + (e.message || e)); } finally { ocupado = false; } }
function nombreDe(x) { // el archivo .ads se llama igual que el molde en la lista
  const r = x.ruta.split('\\').pop().replace(/\.\w{3}$/, ''), todos = [...guardados.flatMap(g => g.moldes.map(m => m.nombre)), ...LISTAS.moldes], k = clave(r), c = /^\d+/.exec(r)?.[0];
  return todos.find(n => clave(n) === k) || (c && todos.find(n => codigo(n) === c && k.startsWith(clave(n)))) || r || x.nombre; }
const esAmk = f => /\.amk$/i.test(f?.name || '');
async function ponerFoto(file) {
  if (esAmk(file)) return ponerTizada(file);
  if (!file || !file.type.startsWith('image/')) return msg('Eso no es una imagen. Probá con un JPG o PNG.');
  try { foto = await leerFoto(file); s.fotoId = ''; eligiendo = false; tocado = true; pintarFoto(); calc(); } catch { return msg('No pude abrir esa imagen. Probá con un JPG o PNG.'); }
  medir(file);
}
async function medir(blob, todas) { // completa largo, ancho y aprovechamiento con lo que dice la foto
  const de = foto, sigue = () => foto === de, L = t => { if (sigue()) $('lectura').textContent = t; }; let m = null; L('Leyendo las medidas de la foto…');
  try { m = await medidasDe(blob, ia, () => L('Leyendo las medidas con inteligencia artificial…')); } catch (e) { console.warn('medidas', e); }
  if (!sigue()) return; if (!m) return L('No pude leer las medidas en esta foto. Escribilas a mano.');
  const v = { largo: nf(m.largo, 2), ancho: nf(m.ancho, 3), aprov: nf(m.aprov) }, antes = {}; for (const k in v) v[k] = v[k].replace(/(,\d*?)0+$/, '$1').replace(/,$/, '');
  for (const k in v) if ((todas || !aMano.has(k)) && s[k] !== v[k]) { antes[k] = s[k]; s[k] = v[k]; }
  campos(); tocado = true; calc(); L(`En la foto dice: largo ${v.largo}, ancho ${v.ancho}, aprovechamiento ${v.aprov}%.` + (Object.keys(v).some(k => s[k] !== v[k]) ? ' Dejé lo que escribiste a mano.' : ' Si hace falta, corregilos abajo.'));
  if (Object.values(antes).some(Boolean)) msg('Cambié las medidas por las de la foto.', 'Deshacer', () => { Object.assign(s, antes); campos(); calc(); }, 10000);
}
// Las fotos de los remitos anteriores vienen de a diez por archivo: "viejas/f07/h231"
async function fotoVieja(id) {
  const [, paq, cual] = id.split('/'); if (!window.FOTOS?.[cual]) await nube.script(`fotos/${paq}.js`);
  return new Blob([Uint8Array.from(atob(window.FOTOS[cual]), c => c.charCodeAt(0))], { type: 'image/webp' });
}
async function traerFoto() {
  const id = s.fotoId; pintarFoto();
  try { const f = await leerFoto(id.startsWith('viejas/') ? await fotoVieja(id) : await nube.foto(id)); if (s.fotoId === id) { foto = f; pintarFoto(); calc(); } }
  catch { if (s.fotoId === id) { $('fotoIn').textContent = 'No se pudo cargar la foto. Tocá para elegirla de nuevo.'; } }
}

/* ---------- guardar y PDF ---------- */
async function guardar() {
  if (!db) { msg('No se pudo guardar: todavía no hay conexión con la nube.'); return false; }
  if (!cargado) { msg('Todavía estoy cargando los guardados. Probá en unos segundos.'); return false; }
  const { r, c } = ultimo;
  if (!r.numero || !r.moldes[0].nombre) { tocado = true; calc(); msg('Para guardar hacen falta el número y el molde.'); return false; }
  if (guardados.some(g => g.numero === r.numero && g.id !== s.id)) { msg(`El número ${r.numero} ya está usado. Cambialo o abrí ese remito desde Guardados.`); return false; }
  if (foto && !s.fotoId && assets) { const b = atob(foto.src.split(',')[1]), u = Uint8Array.from(b, ch => ch.charCodeAt(0)); s.fotoId = (await assets.upload(new Blob([u], { type: 'image/jpeg' }))).id; }
  s.fecha ||= hoy(); const antes = s.id, id = s.id ||= 'r' + Date.now();
  try { await db.doc('remitos/' + id).set(JSON.parse(JSON.stringify({ ...s, id, molde1: r.moldes[0].nombre, prendas: c.cant, precioFinal: c.moldes[0].final || c.conCorte, guardado: Date.now() }))); } catch (e) { s.id = antes; throw e; }
  calc(); return true;
}
const nombre = ext => { const d = new Date(), z = n => String(n).padStart(2, '0'), { r } = ultimo; return `#${r.numero}_${(r.moldes[0].nombre || 'Remito').replace(/[\\/:*?"<>|]/g, '-')}_${hoy()}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}.${ext}`; };
async function bajar(blob, ext) {
  if (!downloads) { msg('Acá no se pueden bajar archivos. Abrí la página en claude.ai desde el navegador.'); return false; }
  try { await downloads.save({ filename: nombre(ext), data: blob }); return true; } catch (e) { msg(e.code === 'declined' ? 'No se bajó el archivo.' : 'No se pudo bajar el archivo: ' + (e.message || e.code)); return false; }
}
const con = fn => async () => { if (ocupado) return; ocupado = true; try { await fn(); } catch (e) { console.error(e); msg('Algo falló: ' + (e.message || e)); } finally { ocupado = false; } };
$('guardar').onclick = con(async () => { if (await guardar()) msg(`Remito ${s.numero} guardado.`); });
$('pdf').onclick = con(async () => {
  tocado = true; calc(); const pdf = aPdf(dibujar(ultimo.r, ultimo.c, foto), `Remito ${s.numero}`), falta = faltantes(ultimo.r, ultimo.c);
  let ok = false, err = ''; try { ok = await guardar(); } catch (e) { err = e.message || String(e); }
  if (await bajar(pdf, 'pdf')) msg((ok ? 'Guardado y PDF listo.' : 'PDF listo, pero el remito NO quedó guardado' + (err ? ': ' + err : '.')) + (falta.length ? ' Ojo: ' + falta[0].t.toLowerCase() + '.' : ''));
});

/* ---------- eventos ---------- */
document.addEventListener('input', e => { const t = e.target, d = t.dataset;
  if (d.k) { s[d.k] = t.value; if (['largo', 'ancho', 'aprov'].includes(d.k)) t.value.trim() ? aMano.add(d.k) : aMano.delete(d.k); if (d.k === 'tela') ponerTela(); } else if (d.c) { s[d.c] = t.checked; if (d.c === 'porColor') filas(); }
  else if (d.s) { sim.v[d.s] = num(t.value, SPLATA.includes(d.s)); t.classList.toggle('mal', Number.isNaN(sim.v[d.s])); sim.v[d.s] ||= 0; return simular(); }
  else if (d.mk) { s.moldes[d.m][d.mk] = t.value; if (d.mk === 'nombre') ponerMolde(+d.m); } else if (d.mc) s.moldes[d.m][d.mc] = t.checked;
  else if (d.fk) s.filas[d.f][d.fk] = t.value; else if (d.e) s.elas[d.e] = t.value; else if (t.id === 'fecha') s.fecha = t.value;
  else if (d.aj) { const f = s.filas[d.aj], o = (f.o ||= {})[d.o] ||= {}, n = num(t.value); if (t.value.trim() === '' || Number.isNaN(n)) delete o[d.t]; else o[d.t] = n; }
  else return t.id === 'busca' ? lista() : t.id === 'buscaC' ? listaC() : t.id === 'buscaP' ? precios() : undefined; tocado = true; calc(); });
document.addEventListener('change', e => { const d = e.target.dataset; if (d.mk === 'nombre') { ponerMolde(+d.m, true); calc(); } });
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.ir) { panel(); return irA(+d.ir); }
  if (d.pc) return void traerPC(d.pc);
  if (d.lapiz) { const m = s.moldes[d.lapiz]; if (edM.has(m.id)) { if (!m.nombre || !m.talles.length) return msg(m.nombre ? 'Elegí al menos un talle.' : 'Falta el nombre del molde.'); edM.delete(m.id); } else edM.add(m.id); moldes(); calc(); return document.querySelector(`[data-lapiz="${d.lapiz}"]`).focus(); }
  if (d.calc) return elegir(d.calc, +d.i || 0); if (d.sim) return SIM[d.sim]();
  if (d.vp) { verP = d.vp; return precios(); }
  if (d.masp !== undefined) { const k = verP + d.masp; masP.has(k) ? masP.delete(k) : masP.add(k); return precios(); }
  if (d.chip) chips[d.chip][d.n]();
  else if (d.rep) { const g = guardados.find(x => x.id === d.rep), i = +b.closest('[data-molde]').dataset.molde;
    if (d.todo) { repetir(g); msg(`Rellené talles, medidas, tela y precios con el remito ${g.numero}. Faltan la foto, los kilos y los colores.`); }
    else ponerTalles(i, previo(s.moldes[i])); }
  else if (d.u) s.unidad = d.u, filas();
  else if (d.cv) { const i = +b.closest('[data-molde]').dataset.molde, m = s.moldes[i]; m.curva = d.cv; m.auto = ''; m.talles = []; s.filas.forEach(f => f.o && delete f.o[m.id]); talles(i); if (ajustando >= 0) filas(); }
  else if (d.t && d.d) { const k = +b.closest('[data-molde]').dataset.molde, m = s.moldes[k], a = m.talles, _ = m.auto = '', i = a.findIndex(x => x.t === d.t), sacar = () => { a.splice(i, 1); s.filas.forEach(f => f.o?.[m.id] && delete f.o[m.id][d.t]); };
    if (i < 0) { a.push({ t: d.t, n: 1 }); const o = CURVAS[m.curva]; a.sort((x, y) => o.indexOf(x.t) - o.indexOf(y.t)); }
    else if (a[i].n + +d.d < 1) sacar(); else a[i].n = Math.floor(a[i].n + +d.d);
    talles(k); if (ajustando >= 0) filas(); const B = x => document.querySelector(`[data-molde="${k}"] [data-t="${CSS.escape(d.t)}"][data-d="${x}"]`); (B(d.d) || B(1))?.focus(); }
  else if (d.qm) { const i = +d.qm, m = s.moldes.splice(i, 1)[0]; moldes(); filas(); if (m.nombre || m.talles.length) msg(`Quitaste ${m.nombre || 'un molde'}.`, 'Deshacer', () => { s.moldes.splice(i, 0, m); moldes(); filas(); calc(); }); }
  else if (d.q) { const f = s.filas.splice(d.q, 1)[0], i = +d.q; ajustando = -1; if (!s.filas.length) s.filas.push({}); filas(); if (f.color || f.capas) msg(`Quitaste ${f.color || 'un color'}.`, 'Deshacer', () => { s.filas.splice(i, 0, f); filas(); calc(); }); }
  else if (d.abrir) { ajustando = ajustando === +d.abrir ? -1 : +d.abrir; filas(); }
  else return; tocado = true; calc(); });
$('masMolde').onclick = () => { s.moldes.push(molde({ curva: s.moldes[s.moldes.length - 1].curva })); tocado = true; moldes(); filas(); calc(); $(`m${s.moldes.length - 1}nombre`).focus(); };
$('masColor').onclick = () => { s.filas.push({}); filas(); calc(); $(`f${s.filas.length - 1}color`).focus(); };
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.dataset?.fk) return; e.preventDefault(); const t = e.target, all = [...document.querySelectorAll('#colores [data-fk]')], n = all[all.indexOf(t) + 1]; if (n) n.focus(); else if (s.filas.length < MAXC) $('masColor').click(); });
$('archivo').onchange = e => { ponerFoto(e.target.files[0]); e.target.value = ''; };
$('abrirAmk').onclick = () => $('archivoAmk').click(); $('abrirFoto').onclick = $('cambiarFoto').onclick = () => $('archivo').click();
$('aManoT').onclick = () => { manual = true; eligiendo = false; verTizada(); scrollTo(0, 0); }; $('cambiarT').onclick = () => { eligiendo = true; manual = false; verTizada(); scrollTo(0, 0); }; $('volverT').onclick = () => { eligiendo = false; verTizada(); };
$('lapizMed').onclick = () => { medAbierto = !medAbierto; verTizada(); }; $('foto').onclick = e => { if (foto) { e.preventDefault(); $('foto').classList.toggle('grande'); } };
$('archivoAmk').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) esAmk(f) || !f.type.startsWith('image/') ? ponerTizada(f) : ponerFoto(f); };
$('foto').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); foto ? $('foto').classList.toggle('grande') : $('archivo').click(); } };
$('medir').onclick = () => { const b = atob(foto.src.split(',')[1]); medir(new Blob([Uint8Array.from(b, c => c.charCodeAt(0))], { type: 'image/jpeg' }), true); };
$('quitarFoto').onclick = () => { const f = foto, id = s.fotoId; foto = null; s.fotoId = ''; pintarFoto(); calc(); msg('Quitaste la foto.', 'Deshacer', () => { foto = f; s.fotoId = id; pintarFoto(); calc(); }); };
addEventListener('dragover', e => { e.preventDefault(); $('foto').classList.add('sobre'); }); addEventListener('dragleave', () => $('foto').classList.remove('sobre'));
addEventListener('drop', e => { e.preventDefault(); $('foto').classList.remove('sobre'); if (e.dataTransfer.files[0]) ponerFoto(e.dataTransfer.files[0]); });
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); ponerFoto(f); } });
const limpio = () => { try { localStorage.removeItem('remito-borrador'); } catch {} };
$('nuevo').onclick = () => { aMano.clear(); const antes = structuredClone(estado()), habia = tocado; s = vacio(); telaVista = telaAuto = ''; foto = null; tocado = eligiendo = manual = medAbierto = false; nombreT = ''; edM.clear(); ajustando = -1; limpio(); todo(); irA(1); if (habia) msg('Empezaste un remito nuevo.', 'Volver al anterior', () => poner(antes), 12000); };
const PANELES = [['verLista', 'panel'], ['verPrecios', 'pPrecios'], ['verCalc', 'pCalc']];
const panel = (cual, abrir) => { $('pMas').hidden = true; $('verMas').setAttribute('aria-expanded', false); for (const [b, p] of PANELES) { $(p).hidden = cual !== b || !(abrir || $(p).hidden); $(b).setAttribute('aria-expanded', !$(p).hidden); } lista(); precios(); calculadora(); if (cual) scrollTo(0, 0); };
$('verCalc').onclick = () => panel('verCalc'); $('verMas').onclick = () => { const ver = $('pMas').hidden; panel(); $('pMas').hidden = !ver; $('verMas').setAttribute('aria-expanded', ver); if (ver) scrollTo(0, 0); };
$('verLista').onclick = () => panel('verLista'); $('verPrecios').onclick = () => panel('verPrecios');
$('atras').onclick = () => irA(paso - 1); $('sigue').onclick = () => irA(paso + 1);
let borrar = '';
function lista() {
  if ($('panel').hidden) return; const q = $('busca').value.toLowerCase(), a = guardados.filter(g => [g.numero, titulo(g), g.tela].join(' ').toLowerCase().includes(q));
  $('lista').innerHTML = !db ? '<li>No se pudieron cargar los guardados.</li>' : !cargado ? '<li>Cargando…</li>' : a.length ? a.slice(0, 60).map(g => `<li><div class="d"><b>${esc(g.numero)}</b> ${esc(titulo(g))}<small>${esc((g.fecha || '').split('-').reverse().join('/'))}, ${nf(+g.prendas || 0)} prendas, ${plata(+g.precioFinal || 0)}</small></div><button data-abre="${esc(g.id)}">Abrir</button><button data-calc="${esc(g.id)}">Calcular</button><button data-borra="${esc(g.id)}">${borrar === g.id ? 'Sí, borrar' : 'Borrar'}</button></li>`).join('') + (a.length > 60 ? `<li>Se ven los últimos 60 de ${nf(a.length)}. Para los demás, buscá por número, molde o tela.</li>` : '') : `<li>${q ? 'No hay remitos con esa búsqueda.' : 'Todavía no guardaste ninguno.'}</li>`;
}
$('lista').addEventListener('click', async e => { const d = e.target.dataset;
  if (d.abre) { const antes = structuredClone(estado()), habia = tocado && !s.id; poner({ s: structuredClone(guardados.find(g => g.id === d.abre)), foto: null, tocado: true }, 4); panel('verLista'); if (habia) msg('Abriste un remito guardado.', 'Volver al que estabas', () => poner(antes), 12000); }
  if (d.borra) { if (borrar !== d.borra) { borrar = d.borra; return lista(); } borrar = ''; try { const ref = db.doc('remitos/' + d.borra); await (esViejo.has(d.borra) ? ref.set({ borrado: true }) : ref.delete()); if (s.id === d.borra) s.id = ''; msg('Remito borrado.'); } catch (x) { msg('No se pudo borrar: ' + (x.message || x)); } } });

/* ---------- arranque ---------- */
function arrancar(d) {
  let e = d && d.s ? d : null; if (!e) try { e = JSON.parse(localStorage.getItem('remito-borrador')); } catch {}
  listas(); if (e && e.s) poner(e); else { todo(); irA(1, false); }
}
const cl = window.claude; cl?.hot?.snapshot?.(() => estado());
if (cl?.hot?.ready) cl.hot.ready(arrancar); else arrancar(cl?.hot?.data ?? {});
(async () => {
  if (!cl?.use) return; cl.use('downloads').then(x => downloads = x); cl.use('assets').then(x => assets = x); cl.use('sample').then(x => ia = x);
  cl.use('mcp').then(m => { mcp = m; verDrive(); }).catch(console.error);
  db = await cl.use('db'); if (!db) return lista();
  // "remitos": los que se guardan acá. "historial": los anteriores a la página, en bloques; si se corrige uno, vale el de "remitos".
  let viejos = null, nuevos = null; const falla = e => { console.error(e); msg('No se pudieron cargar los guardados: ' + (e.message || e)); };
  const juntar = () => { if (!viejos || !nuevos) return; const m = new Map([...viejos, ...nuevos].map(g => [g.id, g])); esViejo = new Set(viejos.map(g => g.id)); cargado = true; ordenarTipos([...m.values()].filter(g => !g.borrado));
    guardados = [...m.values()].filter(g => !g.borrado).sort((a, b) => (parseInt(b.numero) || 0) - (parseInt(a.numero) || 0) || diaDe(b).localeCompare(diaDe(a)));
    if (!tocado) { s.numero = vacio().numero; $('numero').value = s.numero; } listas(); listaPC(); lista(); precios(); if (!sim) calculadora(); calc(); };
  db.collection('tizadas').onSnapshot(q => { dePC = q.docs.map(x => ({ ...x.data(), id: x.id })); listaPC(); if (!q.metadata?.fromCache) { baseLista = true; copiar(); } }, e => console.error(e));
  db.collection('historial').onSnapshot(q => { if (q.metadata?.fromCache && !q.docs.length) return; viejos = q.docs.flatMap(x => x.data().remitos); juntar(); }, falla);
  db.collection('remitos').onSnapshot(q => { if (q.metadata?.fromCache && !q.docs.length) return; nuevos = q.docs.map(x => { const d = x.data(); return { ...(d.borrado ? d : migrar(d)), id: x.id }; }); juntar(); }, falla);
})();
}
