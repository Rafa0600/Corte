// Entrada con clave y conexión con la nube (Worker mikra-remito-cortes). Acá no hay datos: llegan después de poner la clave.
(() => {
  const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://127.0.0.1:8833' : 'https://mikra-remito-cortes.rafaelassir.workers.dev', K = 'remito-clave', $ = i => document.getElementById(i);
  let clave = ''; try { clave = localStorage.getItem(K) || ''; } catch {}
  async function api(ruta, o = {}) { let r; try { r = await fetch(API + '/api/' + ruta, { ...o, headers: { 'X-Clave': encodeURIComponent(clave), ...(o.headers || {}) } }); } catch { throw new Error('No hay conexión con la nube.'); }
    if (r.ok) return r; const e = (await r.json().catch(() => ({}))).error; if (r.status === 401) { salir(); throw new Error('La clave no es correcta.'); } throw new Error(e || 'Falló la nube (' + r.status + ').'); }
  const olvidar = () => { clave = ''; try { localStorage.removeItem(K); } catch {} }, salir = () => { olvidar(); $('entrada').hidden = false; document.body.classList.add('cerrado'); };
  const script = async ruta => { const u = URL.createObjectURL(await (await api('privado/' + ruta)).blob()); try { await cargar(u); } finally { URL.revokeObjectURL(u); } };
  const cargar = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = () => no(new Error('No se pudo cargar la página.')); document.head.append(e); });
  const doc = (id, data) => ({ id, exists: true, data: () => structuredClone(data) }), avisa = {};
  const lee = { remitos: async () => (await (await api('remitos')).json()).docs.map(d => doc(d.id, d.data)), historial: () => Promise.all([1, 2, 3].map(async n => doc('b' + n, await (await api(`privado/b${n}.json`)).json()))) };
  let vT = ''; const tizadas = async () => { const j = await (await api('tizadas?v=' + encodeURIComponent(vT))).json(); if (j.igual) return; vT = j.v; avisa.tizadas({ docs: j.docs.map(d => doc(d.id, d.data)), metadata: { fromCache: false } }); };
  let ultimo = ''; const traer = async (c, forzar) => { if (c === 'tizadas') return tizadas(); const docs = await lee[c](), t = c === 'remitos' ? JSON.stringify(docs.map(d => [d.id, d.data()])) : ''; if (c === 'remitos' && !forzar && t === ultimo) return; if (c === 'remitos') ultimo = t; avisa[c]({ docs, metadata: { fromCache: false } }); };
  const db = { collection: c => ({ onSnapshot: (f, mal) => { if (!lee[c] && c !== 'tizadas') return; avisa[c] = f; traer(c, true).catch(mal); if (c !== 'historial') { const otra = () => { if (!document.hidden && clave) traer(c).catch(() => {}); }; setInterval(otra, 30000); document.addEventListener('visibilitychange', otra); } } }),
    doc: r => ({ get: async () => { const j = await (await api(r.replace('tizarchivos/', 'tizadas/'))).json(); return { data: () => j }; }, set: async d => { await api(r, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); traer('remitos', true).catch(() => {}); }, delete: async () => { await api(r, { method: 'DELETE' }); traer('remitos', true).catch(() => {}); } }) };
  const usos = { db, assets: { upload: async b => (await api('fotos', { method: 'POST', body: b })).json() },
    downloads: { save: async ({ filename, data }) => { const a = document.createElement('a'), u = URL.createObjectURL(data); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); } } };
  window.claude = { use: async n => usos[n] || null };
  window.nube = { script, foto: async id => (await api('fotos/' + encodeURIComponent(id))).blob() };
  let abierta = false; async function abrir() { await api('entrar'); if (!abierta) { await script('listas.js'); for (const f of ['calc.js', 'hoja.js', 'leer.js', 'amk.js', 'app.js']) await cargar(f + '?v=1798680244'); abierta = true; } try { localStorage.setItem(K, clave); } catch {} $('entrada').hidden = true; document.body.classList.remove('cerrado'); $('clave').value = ''; }
  const probar = async () => { $('entrar').disabled = true; $('entradaMsg').textContent = 'Entrando…'; try { await abrir(); $('entradaMsg').textContent = ''; } catch (e) { $('entradaMsg').textContent = e.message; } finally { $('entrar').disabled = false; } };
  $('entrada').onsubmit = e => { e.preventDefault(); clave = $('clave').value.trim(); if (clave) probar(); };
  $('salir').onclick = () => { try { localStorage.removeItem('remito-borrador'); } catch {} olvidar(); location.reload(); };
  if (clave) probar();
})();
