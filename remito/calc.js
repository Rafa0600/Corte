// Cuentas del remito. Son las mismas fórmulas de la hoja "Remito" del Excel, para uno o más moldes por tizada.
const MERMA_PUNTA = 0.07; // metros que se suman a cada capa
const mround = (x, m) => Number.isFinite(x) ? Math.sign(x) * Math.floor(Math.abs(x) / m + 0.5 + 1e-9) * m : 0;
const suma = a => a.reduce((t, x) => t + (x || 0), 0);

/* r: { unidad:'KG'|'MTS', largo, ancho, collaAncho, collaMts, precio, cortador, gastos, otros,
        filas:[{kg,rollos,capas,color,o}],   o: cantidades corregidas a mano { idMolde: { L: 72 } }
        moldes:[{id,nombre,talles:[{t,n}],metros,colla,sinOtros,tallerNombre,taller}] }
   El primer molde siempre lleva collareta (si hay). */
function calcular(r) {
  const div = (a, b) => b ? a / b : 0, M = r.moldes, otros = r.otros || 0;
  const filas = r.filas.map(f => {
    const c = f.capas || 0;
    const q = M.map(m => m.talles.map(t => f.o?.[m.id]?.[t.t] ?? c * (t.n || 1))), p = q.map(suma);
    const conColla = suma(M.map((m, i) => !i || m.colla ? p[i] : 0));
    return { ...f, q, p, mts: c ? c * ((r.largo || 0) + MERMA_PUNTA) : 0, colla: c && r.collaMts > 0 ? div(r.collaMts * conColla, r.ancho) * r.collaAncho / 100 : 0 };
  });
  const kg = suma(filas.map(f => f.kg)), rollos = suma(filas.map(f => f.rollos)), capas = suma(filas.map(f => f.capas));
  const mts = suma(filas.map(f => f.mts)), colla = suma(filas.map(f => f.colla));
  const cants = M.map((_, i) => suma(filas.map(f => f.p[i]))), cant = suma(cants), usados = mts + colla, tela = kg * (r.precio || 0);
  // Reparto de la tela según los metros de cada molde. Si falta uno solo, es lo que queda del largo.
  const met = M.map(m => m.metros || 0), faltan = met.filter(x => !x).length, resto = (r.largo || 0) - suma(met);
  if (faltan === 1 && resto > 0) met[met.indexOf(0)] = resto;
  const dif = M.length > 1 && suma(met) > 0 && met.every(x => x > 0) && cants.every(x => x > 0), corteU = div((r.cortador || 0) + (r.gastos || 0), cant);
  const moldes = M.map((m, i) => {
    const pct = dif ? met[i] / suma(met) : 1, xPrenda = mround(dif ? div(tela * pct, cants[i]) : div(tela, cant), 10), conCorte = mround(xPrenda + corteU + otros, 10);
    // El taller del primer molde también vale para los moldes que no tienen precio propio
    const cantTaller = i ? cants[i] : suma(cants.filter((_, j) => !j || !M[j].taller));
    return { cant: cants[i], tot: m.talles.map((_, k) => suma(filas.map(f => f.q[i][k]))), pct, xPrenda, conCorte, cantTaller,
      tallerTot: m.taller ? m.taller * cantTaller : null, final: m.taller ? conCorte + m.taller - (i && m.sinOtros ? otros : 0) : null };
  });
  return { filas, moldes, kg, rollos, capas, mts, colla, cant, usados, tela, dif, corteU, metrosIncompletos: M.length > 1 && M.some(m => m.metros) && !met.every(x => x > 0),
    xPrenda: moldes[0].xPrenda, conCorte: moldes[0].conCorte,
    colores: new Set(filas.map(f => (f.color || '').trim().toLowerCase()).filter(Boolean)).size,
    kgAMts: r.unidad === 'MTS' ? kg - mts : div(usados, kg), consumo: div(kg, cant), consumoMts: mround(div(usados, cant), 0.01),
    prendasRollo: div(cant, rollos), kgRollo: mround(div(kg, rollos), 0.1), capasRollo: mround(div(capas, rollos), 0.1),
    inversion: mround(tela + (r.cortador || 0) + otros * cant + suma(moldes.map(m => m.tallerTot)), 10000) };
}
if (typeof module !== 'undefined') module.exports = { calcular, mround };
