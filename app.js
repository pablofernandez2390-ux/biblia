'use strict';
const $ = s => document.querySelector(s), vista = $('#vista'), hoja = $('#hoja');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svg = p => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
const I = {
  leer: svg('<path d="M12 6c-2-1.500-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2ZM12 6v14"/>'.replace(/500/g, '5')), buscar: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
  guardar: svg('<path d="M6 3h12v18l-6-4.500L6 21Z"/>'.replace('500', '5')), ajustes: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  play: svg('<path d="M8 5v14l11-7Z" fill="currentColor"/>'), pausa: svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>'), ant: svg('<path d="M18 6v12l-9-6ZM6 6v12"/>'), sig: svg('<path d="M6 6v12l9-6ZM18 6v12"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'), abajo: svg('<path d="m6 9 6 6 6-6"/>'), atras: svg('<path d="m15 5-7 7 7 7"/>'), cerrar: svg('<path d="M6 6l12 12M18 6 6 18"/>')
};
const VERS = { rv: { archivo: 'biblia-1909.json', nombre: 'Reina-Valera 1909' }, bes: { archivo: 'biblia-sencilla.json', nombre: 'Español sencillo' } };
const E = { ver: 'rv', l: 42, c: 1, letra: 1.2, tema: 'auto', vel: 0.95, tono: 1, voz: '', seguir: true, numeros: false, guard: [], avis: false };
try { Object.assign(E, JSON.parse(localStorage.getItem('biblia_narrada')) || {}); } catch (e) { /* primera vez */ }
const grabar = () => { try { localStorage.setItem('biblia_narrada', JSON.stringify(E)); } catch (e) { /* sin lugar */ } };
let B = null, TIT = {}, tab = 'leer', indice = null;
const L = Citas.LIBROS, tam = l => B[l].map(c => c.length), txt = (l, c, v) => (B[l][c - 1] || [])[v - 1] || '', titulo = (l, c, v) => TIT[l + '.' + c + '.' + v] || '';

let tT; function aviso(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 3200); }
function abrirHoja(html) { hoja.innerHTML = '<div class="caja">' + html + '</div>'; if (!hoja.open) hoja.showModal(); return hoja.firstElementChild; }
const cerrarHoja = () => { if (hoja.open) hoja.close(); };
hoja.addEventListener('click', e => { if (e.target === hoja) cerrarHoja(); });

/* ---- Apariencia ---- */
const oscuro = matchMedia('(prefers-color-scheme: dark)');
function apariencia() {
  const o = E.tema === 'oscuro' || (E.tema === 'auto' && oscuro.matches), r = document.documentElement;
  r.dataset.tema = o ? 'oscuro' : 'claro'; r.style.setProperty('--letra', E.letra + 'rem'); $('meta[name=theme-color]').content = o ? '#101413' : '#f5f6f4';
  const S = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.SystemBars; if (Voz.es && S && S.setStyle) S.setStyle({ style: o ? 'DARK' : 'LIGHT' }).catch(() => {});
}
oscuro.addEventListener('change', apariencia); apariencia();

/* ---- Secciones ---- */
const TABS = [['leer', 'Leer'], ['buscar', 'Buscar'], ['guardar', 'Guardados'], ['ajustes', 'Ajustes']];
$('#nav').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}">${I[k]}${n}</button>`).join('');
$('#nav').onclick = e => { const b = e.target.closest('button'); if (b && B) ir(b.dataset.t); };
function ir(t) {
  tab = t; document.querySelectorAll('#nav button').forEach(b => { if (b.dataset.t === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  ({ leer: pLeer, buscar: pBuscar, guardar: pGuardados, ajustes: pAjustes })[t](); vista.scrollTop = 0; pintarRepro();
}
const mic = () => Voz.puedeOir ? `<button class="ic" data-mic aria-label="Pedir con la voz">${I.mic}</button>` : '';
vista.addEventListener('click', e => { if (e.target.closest('[data-mic]')) dictar(); });

/* ---- Leer ---- */
const guardado = (l, c, v) => E.guard.findIndex(g => g.l === l && g.c === c && g.v === v);
function pLeer(foco) {
  const { l, c } = E, cap = B[l][c - 1], n = L[l].nombre, prev = vecino(l, c, -1), sig = vecino(l, c, 1);
  vista.innerHTML = `<div class="arriba"><button class="elegir" aria-label="${esc(n)} ${c}. Cambiar de libro o capítulo"><span>${esc(n)} ${c}</span>${I.abajo}</button>${mic()}</div>
    <div class="texto">${cap.map((t, i) => { const h = titulo(l, c, i + 1); return (h ? `<p class="tit">${esc(h)}</p>` : '') + `<p class="v${guardado(l, c, i + 1) >= 0 ? ' guardado' : ''}" data-v="${i + 1}" role="button" tabindex="0"><sup>${i + 1}</sup>${esc(t)}</p>`; }).join('')}</div>
    <div class="fila pasar">${prev ? `<button class="btn" data-ir="${prev}">${I.atras}${esc(Citas.texto(...prev))}</button>` : ''}${sig ? `<button class="btn der" data-ir="${sig}">${esc(Citas.texto(...sig))}${I.atras}</button>` : ''}</div>`;
  $('.elegir').onclick = elegirLibro;
  vista.querySelectorAll('[data-ir]').forEach(b => { b.onclick = () => { const [x, y] = b.dataset.ir.split(',').map(Number); abrir(x, y); }; });
  const T = $('.texto'); T.onclick = e => { const p = e.target.closest('.v'); if (p) menuVersiculo(l, c, +p.dataset.v); };
  T.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.v')) { e.preventDefault(); menuVersiculo(l, c, +e.target.dataset.v); } };
  marcar(foco);
}
function vecino(l, c, d) { c += d; if (c < 1) { l--; if (l < 0) return null; c = B[l].length; } else if (c > B[l].length) { l++; if (l > 65) return null; c = 1; } return [l, c]; }
function abrir(l, c, v) {
  E.l = l; E.c = c; grabar(); ir('leer');
  if (v) { const p = vista.querySelector(`[data-v="${v}"]`); if (p) { p.scrollIntoView({ block: 'center' }); if (!R.lee) { p.classList.add('lee'); setTimeout(() => { if (!R.lee) p.classList.remove('lee'); }, 2500); } } }
}
function elegirLibro() {
  const g = (t, a, b) => `<h3>${t}</h3><div class="libros">${L.slice(a, b).map(x => `<button data-l="${x.i}" ${x.i === E.l ? 'aria-current="true"' : ''}>${esc(x.nombre)}</button>`).join('')}</div>`;
  const h = abrirHoja('<h2>Elegí un libro</h2>' + g('Antiguo Testamento', 0, 39) + g('Nuevo Testamento', 39, 66));
  const a = h.querySelector('[aria-current]'); if (a) a.scrollIntoView({ block: 'center' });
  h.onclick = e => { const b = e.target.closest('[data-l]'); if (b) elegirCap(+b.dataset.l); };
}
function elegirCap(l) {
  if (B[l].length === 1) { cerrarHoja(); abrir(l, 1); return; }
  const h = abrirHoja(`<div class="caphead"><button class="ic" data-a aria-label="Volver a los libros">${I.atras}</button><h2>${esc(L[l].nombre)}: elegí un capítulo</h2></div><div class="caps">${B[l].map((x, i) => `<button data-c="${i + 1}" ${l === E.l && i + 1 === E.c ? 'aria-current="true"' : ''}>${i + 1}</button>`).join('')}</div>`);
  h.onclick = e => { if (e.target.closest('[data-a]')) { elegirLibro(); return; } const b = e.target.closest('[data-c]'); if (b) { cerrarHoja(); abrir(l, +b.dataset.c); } };
}
const conCita = (l, c, v, h) => { let t = []; for (let i = v; i <= (h || v); i++) t.push(txt(l, c, i)); return '“' + t.join(' ') + '”\n' + Citas.texto(l, c, v, h) + ' (' + VERS[E.ver].nombre + ')'; };
function menuVersiculo(l, c, v) {
  const g = guardado(l, c, v) >= 0;
  const h = abrirHoja(`<h2>${esc(Citas.texto(l, c, v))}</h2><p class="cita">${esc(txt(l, c, v))}</p><div class="opc">
    <button class="btn fuerte" data-o="desde">${I.play} Escuchar desde acá</button><button class="btn" data-o="solo">${I.play} Recitar solo este</button>
    <button class="btn" data-o="guardar">${I.guardar} ${g ? 'Quitar de guardados' : 'Guardar'}</button><button class="btn" data-o="compartir">Compartir</button><button class="btn" data-o="copiar">Copiar</button></div>`);
  h.onclick = async e => {
    const b = e.target.closest('[data-o]'); if (!b) return; const o = b.dataset.o; cerrarHoja();
    if (o === 'desde') narrarCapitulo(l, c, v); if (o === 'solo') recitar([{ l, c, v }]);
    if (o === 'guardar') { alternar(l, c, v); if (tab === 'leer') { const p = vista.querySelector(`[data-v="${v}"]`); if (p) p.classList.toggle('guardado', !g); } }
    if (o === 'compartir') Voz.compartir(conCita(l, c, v)).catch(() => {});
    if (o === 'copiar') { try { await navigator.clipboard.writeText(conCita(l, c, v)); aviso('Copiado'); } catch (x) { aviso('No se pudo copiar'); } }
  };
}
function alternar(l, c, v) { const i = guardado(l, c, v); if (i >= 0) E.guard.splice(i, 1); else E.guard.unshift({ l, c, v }); grabar(); aviso(i >= 0 ? 'Quitado de guardados' : 'Guardado'); }

/* ---- Buscar ---- */
const Q = { t: '', f: 'todo', ver: 50 };
/* Sin tildes, y con las grafías de 1909 llevadas a las de hoy: "Efraín" encuentra "Ephraim" */
const plano = s => Citas.llano(s.replace(/([Cc])h([âêîôû])/g, (m, c, v) => ({ 'â': 'ca', 'ê': 'que', 'î': 'qui', 'ô': 'co', 'û': 'cu' }[v]))).replace(/ph/g, 'f').replace(/th/g, 't').replace(/([a-zñ]{3,})m(?![a-zñ])/g, '$1n');   // Ephraim/Efraín, Adam/Adán, Joram/Jorán
function armarIndice() { indice = []; B.forEach((b, l) => b.forEach((c, i) => c.forEach((t, v) => indice.push([l, i + 1, v + 1, ' ' + plano(t).replace(/[^a-z0-9ñ]+/g, ' ') + ' '])))); }
function hallar(t, f) {
  if (!indice) armarIndice();
  const frases = [], sueltas = plano(t).replace(/"([^"]+)"/g, (m, x) => { frases.push(' ' + x.replace(/[^a-z0-9]+/g, ' ').trim()); return ' '; }).split(/[^a-z0-9]+/).filter(Boolean);
  const VAC = new Set('de la el los las en y a que un una del al se lo por con su o'.split(' ')), utiles = sueltas.filter(w => !VAC.has(w)), p = [...frases, ...(utiles.length ? utiles : sueltas).map(w => ' ' + w)];
  if (!p.length) return { l: [], p };
  const a = f === 'nt' ? 39 : f === 'libro' ? E.l : 0, z = f === 'at' ? 38 : f === 'libro' ? E.l : 65;
  return { l: indice.filter(r => r[0] >= a && r[0] <= z && p.every(w => r[3].includes(w))), p };
}
function resaltar(t, p) {
  // "plano" puede cambiar el largo de una palabra: se compara palabra por palabra
  const ws = p.flatMap(x => x.trim().split(' '));
  return t.replace(/[\wáéíóúñüâêîôûÁÉÍÓÚÑÂÊÎÔÛ]+|[<>&"]/g, w => /^[<>&"]$/.test(w) ? esc(w) : ws.some(x => plano(w).startsWith(x)) ? '<mark>' + w + '</mark>' : w);
}
function pBuscar() {
  vista.innerHTML = `<div class="arriba"><form class="campo" role="search" style="flex:1"><input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Juan 3:16, salmo 23, amor…" aria-label="Buscar una cita o palabras"><button type="button" class="ic" data-x aria-label="Borrar" hidden>${I.cerrar}</button>${mic()}</form></div><div id="out"></div>`;
  const q = $('#q'), x = vista.querySelector('[data-x]'); q.value = Q.t; let t;
  const va = () => { Q.t = q.value.trim(); Q.ver = 50; x.hidden = !q.value; resultados(); };
  q.oninput = () => { x.hidden = !q.value; clearTimeout(t); t = setTimeout(va, 280); }; x.onclick = () => { q.value = ''; va(); q.focus(); };
  vista.querySelector('form').onsubmit = e => { e.preventDefault(); clearTimeout(t); va(); q.blur(); }; x.hidden = !q.value; resultados();
}
function resultados() {
  const o = $('#out'); if (!o) return;
  if (!Q.t) {
    o.innerHTML = `<div class="pistas"><p>Escribí una cita o palabras del versículo.${Voz.puedeOir ? ' Con el micrófono también podés pedir “leeme el salmo 23”.' : ''}</p>${['Salmo 23', 'Juan 3:16', '1 Corintios 13:4-7', 'no temas', '"pan de vida"'].map(p => `<button>${esc(p)}</button>`).join('')}<p>Las comillas buscan la frase exacta.</p></div>`;
    o.querySelectorAll('button').forEach(b => { b.onclick = () => { $('#q').value = b.textContent; $('#q').oninput(); }; }); return;
  }
  const r = Citas.leer(Q.t, tam); let html = '';
  if (r && r.error) { o.innerHTML = `<p class="cuenta">${esc(r.error)}.</p>`; return; }
  if (r) {
    const c = r.c || 1, frag = r.v ? Array.from({ length: r.h - r.v + 1 }, (_, i) => txt(r.l, c, r.v + i)).join(' ') : txt(r.l, c, 1) + '…';
    html = `<div class="directo"><b>${esc(Citas.texto(r.l, r.c, r.v, r.h))}</b><p>${esc(frag)}</p><div class="fila"><button class="btn fuerte" data-d="oir">${I.play} ${r.v ? 'Recitar' : 'Escuchar'}</button><button class="btn" data-d="ir">${r.c ? 'Ver en el capítulo' : 'Abrir el libro'}</button></div></div>`;
    if (!r.c) html += `<h3 class="cuenta">Capítulos</h3><div class="caps">${B[r.l].map((x, i) => `<button data-cap="${i + 1}">${i + 1}</button>`).join('')}</div>`;
    o.innerHTML = html; o.querySelector('[data-d=oir]').onclick = () => cumplir(r); o.querySelector('[data-d=ir]').onclick = () => abrir(r.l, c, r.v);
    o.querySelectorAll('[data-cap]').forEach(b => { b.onclick = () => abrir(r.l, +b.dataset.cap); }); return;
  }
  const { l, p } = hallar(Q.t, Q.f);
  o.innerHTML = `<div class="filtros" role="group" aria-label="Dónde buscar">${[['todo', 'Toda la Biblia'], ['at', 'Antiguo Testamento'], ['nt', 'Nuevo Testamento'], ['libro', L[E.l].nombre]].map(([k, n]) => `<button data-f="${k}" aria-pressed="${Q.f === k}">${esc(n)}</button>`).join('')}</div>
    <p class="cuenta" role="status">${l.length ? (l.length === 1 ? '1 versículo' : l.length.toLocaleString('es') + ' versículos') : 'Ningún versículo tiene todas esas palabras. Probá con menos, o cambiá de versión en Ajustes: cada una usa otras palabras.'}</p>
    <div>${l.slice(0, Q.ver).map(([a, c, v]) => filaVers(a, c, v, resaltar(txt(a, c, v), p))).join('')}</div>${l.length > Q.ver ? '<div class="fila pasar"><button class="btn" data-mas>Ver más</button></div>' : ''}`;
  o.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { Q.f = b.dataset.f; Q.ver = 50; resultados(); }; });
  const m = o.querySelector('[data-mas]'); if (m) m.onclick = () => { Q.ver += 100; resultados(); }; filas(o);
}
const filaVers = (l, c, v, h) => `<div class="res" data-r="${l},${c},${v}"><button data-ver><b>${esc(Citas.texto(l, c, v))}</b><span>${h}</span></button><button class="ic" data-oir aria-label="Recitar ${esc(Citas.texto(l, c, v))}">${I.play}</button></div>`;
function filas(o) { o.onclick = e => { const r = e.target.closest('.res'); if (!r) return; const [l, c, v] = r.dataset.r.split(',').map(Number); if (e.target.closest('[data-oir]')) recitar([{ l, c, v }]); else abrir(l, c, v); }; }

/* ---- Guardados ---- */
function pGuardados() {
  const g = E.guard.filter(x => txt(x.l, x.c, x.v));
  vista.innerHTML = `<div class="arriba"><h1>Guardados</h1></div>` + (g.length ? `<div class="fila"><button class="btn fuerte" id="todos">${I.play} Recitar ${g.length === 1 ? 'el guardado' : 'los ' + g.length}</button></div><div id="gl" style="margin-top:14px">${g.map(x => filaVers(x.l, x.c, x.v, esc(txt(x.l, x.c, x.v)))).join('')}</div>`
    : `<p class="cuenta">Tocá un versículo mientras leés y elegí Guardar. Desde acá vas a poder escucharlos todos seguidos.</p>`);
  if (g.length) { $('#todos').onclick = () => recitar(g); filas($('#gl')); }
}

/* ---- Ajustes ---- */
async function pAjustes() {
  const r = (id, n, min, max, paso, v, u) => `<div class="aj"><label for="${id}">${n}<output id="${id}O">${u(v)}</output></label><input type="range" id="${id}" min="${min}" max="${max}" step="${paso}" value="${v}"></div>`;
  const sw = (id, n, d, v) => `<div class="aj"><label class="sw"><span>${n}<br><small>${d}</small></span><input type="checkbox" id="${id}" ${v ? 'checked' : ''}></label></div>`;
  const uv = v => (+v).toFixed(2).replace('.', ',') + '×', ul = v => Math.round(v / 1.2 * 100) + '%', ut = v => +v < .95 ? 'más grave' : +v > 1.05 ? 'más aguda' : 'normal';
  vista.innerHTML = `<div class="arriba"><h1>Ajustes</h1></div><div id="falta"></div>
    <div class="aj"><label for="ver">Versión</label><select id="ver">${Object.entries(VERS).map(([k, x]) => `<option value="${k}" ${k === E.ver ? 'selected' : ''}>${x.nombre}</option>`).join('')}</select><p>La de 1909 es la clásica, con su lenguaje antiguo. La sencilla usa español de hoy.</p></div>
    <div class="aj"><label for="voz">Voz</label><select id="voz"><option value="">La del teléfono</option></select></div>
    ${r('vel', 'Velocidad', .6, 1.6, .05, E.vel, uv)}${r('tono', 'Tono de la voz', .7, 1.3, .05, E.tono, ut)}
    <div class="fila" style="margin-bottom:14px"><button class="btn" id="probar">${I.play} Probar la voz</button></div>
    ${sw('seguir', 'Seguir con el capítulo siguiente', 'Al terminar uno, continúa solo', E.seguir)}${sw('numeros', 'Decir el número de cada versículo', 'Útil para estudiar o seguir en papel', E.numeros)}
    ${r('letra', 'Tamaño de la letra', .95, 2, .05, E.letra, ul)}
    <div class="aj"><label for="tema">Colores</label><select id="tema">${[['auto', 'Como el teléfono'], ['claro', 'Claros'], ['oscuro', 'Oscuros']].map(([k, n]) => `<option value="${k}" ${k === E.tema ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="aj"><div class="rot">Sobre los textos</div><p>Reina-Valera, revisión de 1909: dominio público. Se muestra completa, 66 libros, con su ortografía original.</p><p>La Biblia en Español Sencillo, © 2018 AudioBiblia.org / Irma Flores, licencia CC BY 4.0 (creativecommons.org/licenses/by/4.0). Se corrigieron erratas de espacios y mayúsculas.</p><p>El narrador lee estos textos tal cual: nada se inventa ni se resume.</p></div>`;
  const u = { vel: uv, tono: ut, letra: ul };
  for (const k of ['vel', 'tono', 'letra']) $('#' + k).oninput = e => { E[k] = +e.target.value; $('#' + k + 'O').textContent = u[k](E[k]); grabar(); if (k === 'letra') apariencia(); };
  for (const k of ['vel', 'tono']) $('#' + k).onchange = () => { if (R.lee) desde(R.i); };
  for (const k of ['seguir', 'numeros']) $('#' + k).onchange = e => { E[k] = e.target.checked; grabar(); const x = R.q[R.i]; if (k === 'seguir' && R.cap && x && !E.seguir) R.q = R.q.filter(y => y.l === x.l && y.c === x.c || R.q.indexOf(y) < R.i); if (R.lee && R.cap) desde(R.i); };
  $('#tema').onchange = e => { E.tema = e.target.value; grabar(); apariencia(); };
  $('#ver').onchange = async e => { parar(); R.q = []; const a = E.ver; E.ver = e.target.value; try { await cargar(); grabar(); aviso(VERS[E.ver].nombre); } catch (x) { E.ver = a; aviso('No se pudo abrir esa versión'); } pintarRepro(); };
  $('#probar').onclick = () => { parar(); recitar([{ l: 18, c: 23, v: 1 }]); };
  const sel = $('#voz'), vs = await Voz.voces(); if (!sel.isConnected) return;
  const PAIS = { ES: 'España', US: 'Estados Unidos', MX: 'México', AR: 'Argentina', UY: 'Uruguay', CO: 'Colombia', '419': 'Latinoamérica', CL: 'Chile', PE: 'Perú' }, n = {};
  vs.forEach(v => { const p = v.idioma.split('-')[1] || '', k = PAIS[p] || p || 'Español'; n[k] = (n[k] || 0) + 1; const o = document.createElement('option'); o.value = v.id; o.textContent = v.nombre || k + ' ' + n[k]; o.selected = v.id === E.voz; sel.append(o); });
  sel.onchange = () => { E.voz = sel.value; grabar(); if (R.lee) desde(R.i); else $('#probar').click(); };
  const st = await Voz.estado(), f = $('#falta'); if (!f || st.espanol) return;
  f.innerHTML = `<div class="aviso"><p><b>Falta la voz en español.</b> Se descarga una sola vez, con internet; después funciona siempre sin conexión.</p><div class="fila"><button class="btn fuerte">Instalar la voz</button></div></div>`;
  f.querySelector('button').onclick = () => Voz.instalar().catch(e => aviso(e.message));
}

/* ---- Narrador ---- */
const R = { q: [], i: 0, lee: false, cap: null };   // cap: [libro, capítulo] si va por capítulos; null si recita versículos sueltos
const id = (n, x) => n + ':' + x.l + '.' + x.c + '.' + x.v;
/* v = 0 es el anuncio del capítulo */
const capItems = (l, c, v = 0) => { const o = []; if (!v || v === 1) o.push({ l, c, v: 0, t: Citas.hablado(l, c) + '.' }); for (let i = Math.max(1, v); i <= B[l][c - 1].length; i++) o.push({ l, c, v: i, t: txt(l, c, i), h: titulo(l, c, i) }); return o; };
const decir = x => (x.v && x.h ? x.h + ' ' : '') + (x.v && E.numeros && R.cap ? x.v + '. ' : '') + x.t;
function narrarCapitulo(l, c, v) { R.cap = [l, c]; R.q = capItems(l, c, v); desde(0); }
/* Versículos sueltos: dice la cita y después el texto */
function recitar(vs) { R.cap = null; R.q = []; vs.forEach(x => { const h = x.h || x.v; for (let i = x.v; i <= h; i++) R.q.push({ l: x.l, c: x.c, v: i, t: (i === x.v ? Citas.hablado(x.l, x.c, x.v, h) + '. ' : '') + txt(x.l, x.c, i) }); }); desde(0); }
async function desde(i) {
  if (!R.q.length) return; if (!Voz.hay()) { aviso('Este navegador no puede leer en voz alta'); return; }
  if (!E.avis) { E.avis = true; grabar(); await Voz.avisos(); }
  R.i = Math.max(0, Math.min(i, R.q.length - 1)); R.lee = true; const x = R.q[R.i];
  Voz.hablar(R.q.slice(R.i).map((y, n) => ({ id: id(R.i + n, y), texto: decir(y) })), { velocidad: E.vel, tono: E.tono, voz: E.voz, titulo: Citas.texto(x.l, x.c) }); pintarRepro(); marcar();
}
function parar() { if (R.lee) { R.lee = false; Voz.parar(); } pintarRepro(); marcar(); }
Voz.al('empieza', s => {
  R.i = parseInt(s, 10); const x = R.q[R.i]; if (!x) return;
  if (R.cap) {
    if (tab === 'leer' && E.l === R.cap[0] && E.c === R.cap[1] && (E.l !== x.l || E.c !== x.c)) { E.l = x.l; E.c = x.c; grabar(); pLeer(); vista.scrollTop = 0; }   // acompaña al pasar de capítulo
    R.cap = [x.l, x.c];
    const u = R.q[R.q.length - 1]; if (E.seguir && u.l === x.l && u.c === x.c) { const n = vecino(u.l, u.c, 1); if (n) { const b = R.q.length, m = capItems(...n); R.q.push(...m); Voz.agregar(m.map((y, k) => ({ id: id(b + k, y), texto: decir(y) })), Citas.texto(...n)); } }
  }
  pintarRepro(); marcar(true);
});
Voz.al('termina', () => { R.lee = false; R.i = 0; pintarRepro(); marcar(); });
Voz.al('interrumpe', () => { R.lee = false; pintarRepro(); marcar(); });
Voz.al('error', m => { R.lee = false; pintarRepro(); marcar(); aviso(m); });
function marcar(seguir) {
  if (tab !== 'leer') return; const x = R.lee && R.q[R.i];
  vista.querySelectorAll('.v.lee').forEach(p => p.classList.remove('lee'));
  if (x && x.l === E.l && x.c === E.c && x.v) {
    const p = vista.querySelector(`[data-v="${x.v}"]`); if (!p) return; p.classList.add('lee');
    if (seguir) { const a = p.getBoundingClientRect(), b = vista.getBoundingClientRect(); if (a.top < b.top + 80 || a.bottom > b.bottom - 40) vista.scrollBy({ top: a.top - b.top - b.height * .28, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  }
}
/* Si no hay nada en curso, el botón ofrece el capítulo que está en pantalla */
const enCurso = () => { const x = R.q[R.i]; return x && (R.lee || R.i > 0 || !R.cap) && !(tab === 'leer' && !R.lee && (x.l !== E.l || x.c !== E.c)) ? x : null; };
function pintarRepro() {
  if (!B) return; const x = enCurso(); $('#repro').hidden = false;
  $('#rTxt b').textContent = x ? Citas.texto(x.l, x.c, x.v) : Citas.texto(E.l, E.c); $('#rTxt span').textContent = R.lee ? 'Leyendo' : x ? 'En pausa' : 'Escuchar el capítulo';
  $('#rPlay').innerHTML = R.lee ? I.pausa : I.play; $('#rPlay').setAttribute('aria-label', R.lee ? 'Pausar' : 'Escuchar'); $('#rAnt').disabled = $('#rSig').disabled = !x;
}
$('#rAnt').innerHTML = I.ant; $('#rSig').innerHTML = I.sig;
$('#rPlay').onclick = () => { if (R.lee) parar(); else if (enCurso()) desde(R.i); else narrarCapitulo(E.l, E.c); };
$('#rAnt').onclick = () => { if (R.i === 0 && R.cap) { const p = vecino(R.q[0].l, R.q[0].c, -1); if (p) { narrarCapitulo(...p); if (tab === 'leer') abrir(...p); } return; } desde(R.i - 1); };
$('#rSig').onclick = () => { if (R.i < R.q.length - 1) desde(R.i + 1); };
$('#rTxt').onclick = () => { const x = enCurso(); if (x) abrir(x.l, x.c, x.v); else if (tab !== 'leer') ir('leer'); };

/* ---- Pedidos: escritos o con la voz ---- */
function cumplir(r) {
  const c = r.c || 1;
  if (r.v) { abrir(r.l, c, r.v); recitar([{ l: r.l, c, v: r.v, h: r.h }]); } else { abrir(r.l, c); narrarCapitulo(r.l, c); }
}
async function dictar() {
  parar(); let t = ''; try { t = await Voz.escuchar(); } catch (e) { aviso((e && e.message) || 'No se pudo usar el micrófono'); return; }
  if (t) pedido(t);
}
function pedido(t) {
  const p = Citas.pedido(t);
  if (p.orden === 'pausa') return; if (p.orden === 'seguir') { if (R.q.length) desde(R.i); else narrarCapitulo(E.l, E.c); return; }
  if (p.orden === 'proximo') { const n = vecino(E.l, E.c, 1); if (n) { abrir(...n); narrarCapitulo(...n); } return; }
  const r = p.buscar ? null : Citas.leer(p.cita, tam);
  if (r && !r.error) { aviso(Citas.texto(r.l, r.c || 1, r.v, r.h)); cumplir(r); return; }
  if (r) aviso(r.error); Q.t = r ? '' : p.buscar || p.cita; Q.f = 'todo'; Q.ver = 50; ir('buscar');
}

/* ---- Arranque ---- */
async function cargar() {
  const r = await fetch(VERS[E.ver].archivo); if (!r.ok) throw new Error(); const d = await r.json(); B = d.libros; TIT = d.titulos; indice = null;
  if (!B[E.l]) E.l = 42; E.c = Math.min(E.c, B[E.l].length); setTimeout(() => { if (!indice) armarIndice(); }, 1500);
}
if (Voz.App) Voz.App.addListener('backButton', () => { if (hoja.open) cerrarHoja(); else if (tab !== 'leer') ir('leer'); else Voz.App.minimizeApp(); });
cargar().then(() => ir('leer')).catch(() => { vista.innerHTML = '<p class="carga">No se pudo abrir el texto. Cerrá la app y volvé a abrirla.</p>'; });
