'use strict';
/* Una sola forma de hablar para la app: la voz de Android dentro del APK, la del navegador fuera de él.
   Voz.hablar(lista, opciones) lee en orden; avisa con al('empieza', id), al('termina'), al('interrumpe'), al('error', texto). */
const Voz = (() => {
  const C = window.Capacitor, es = !!(C && C.isNativePlatform && C.isNativePlatform());
  const P = es && C.Plugins ? C.Plugins : {}, N = P.Voz || null, S = window.speechSynthesis || null;
  const oir = { empieza: () => {}, termina: () => {}, interrumpe: () => {}, error: () => {} };
  let turno = 0, cola = [], ultimo = '', op = {};

  /* La edición de 1909 escribe "Ephraim", "chêrubim" o "á": la voz lo leería mal. En pantalla no se cambia nada. */
  function paraVoz(t) {
    return t.replace(/([Cc])h([âêîôû])/g, (m, c, v) => { const q = c === 'C', d = { 'â': 'ca', 'ê': 'que', 'î': 'qui', 'ô': 'co', 'û': 'cu' }[v]; return q ? d[0].toUpperCase() + d.slice(1) : d; })
      .replace(/[âêîôû]/g, v => ({ 'â': 'a', 'ê': 'e', 'î': 'i', 'ô': 'o', 'û': 'u' }[v]))
      .replace(/Ph/g, 'F').replace(/ph/g, 'f').replace(/Th/g, 'T').replace(/th/g, 't')
      .replace(/(^|[^\wáéíóúñ])([áéóú])(?=[^\wáéíóúñ]|$)/gi, (m, a, v) => a + v.normalize('NFD')[0])
      .replace(/\bJAH\b/g, 'Yah').replace(/[A-ZÁÉÍÓÚÑ]{2,}/g, w => w[0] + w.slice(1).toLowerCase());
  }
  if (N) {
    const mio = id => { const p = String(id).split('|'); return +p[0] === turno ? p.slice(1).join('|') : null; };
    N.addListener('empieza', e => { const i = mio(e.id); if (i !== null) oir.empieza(i); });
    N.addListener('terminado', e => { const i = mio(e.id); if (i !== null && i === ultimo) oir.termina(); });
    N.addListener('interrumpido', () => { turno++; oir.interrumpe(); });
    N.addListener('falla', e => { const i = mio(e.id); if (i !== null) { turno++; N.parar().catch(() => {}); oir.error('La voz del teléfono no pudo leer ese texto.'); } });
  }
  function web(yo) {
    if (yo !== turno) return; const it = cola.shift(); if (!it) { oir.termina(); return; }
    const u = new SpeechSynthesisUtterance(it.texto), v = S.getVoices().find(x => x.voiceURI === op.voz) || S.getVoices().find(x => x.lang.startsWith('es'));
    u.lang = v ? v.lang : 'es-ES'; if (v) u.voice = v; u.rate = op.velocidad || 1; u.pitch = op.tono || 1;
    u.onstart = () => { if (yo === turno) oir.empieza(it.id); }; u.onend = () => web(yo);
    u.onerror = e => { if (yo === turno && !/interrupt|cancel/.test(e.error)) { turno++; oir.error('Este navegador no tiene una voz en español.'); } };
    S.speak(u);
  }
  return {
    es, paraVoz, al: (n, f) => { oir[n] = f; }, hay: () => !!(N || S),
    async hablar(l, o) {
      l = l.map(i => ({ id: i.id, texto: paraVoz(i.texto) })); op = o; const yo = ++turno; ultimo = l[l.length - 1].id;
      if (N) { try { await N.hablar({ textos: l.map(i => ({ id: yo + '|' + i.id, texto: i.texto })), velocidad: o.velocidad, tono: o.tono, voz: o.voz || '', titulo: o.titulo || '', agregar: false }); } catch (e) { if (yo === turno) { turno++; oir.error((e && e.message) || 'No se pudo usar la voz del teléfono.'); } } return; }
      if (!S) { oir.error('Este navegador no puede leer en voz alta.'); return; }
      S.cancel(); cola = l; web(yo);
    },
    /* Suma textos sin cortar lo que se está leyendo: así pasa de un capítulo al otro sin pausa, aun con la pantalla apagada */
    async agregar(l, titulo) {
      l = l.map(i => ({ id: i.id, texto: paraVoz(i.texto) })); ultimo = l[l.length - 1].id;
      if (N) { try { await N.hablar({ textos: l.map(i => ({ id: turno + '|' + i.id, texto: i.texto })), velocidad: op.velocidad, tono: op.tono, voz: op.voz || '', titulo: titulo || '', agregar: true }); } catch (e) { /* al terminar lo actual, se detiene */ } } else cola.push(...l);
    },
    parar() { turno++; cola = []; if (N) N.parar().catch(() => {}); else if (S) S.cancel(); },
    async estado() { if (N) { try { return await N.estado(); } catch (e) { return { lista: false, espanol: false }; } } return { lista: !!S, espanol: !!S }; },
    async voces() {
      if (N) { try { return (await N.voces()).voces; } catch (e) { return []; } }
      return S ? S.getVoices().filter(v => v.lang.startsWith('es')).map(v => ({ id: v.voiceURI, idioma: v.lang.replace('_', '-'), nombre: v.name })) : [];
    },
    instalar: () => N ? N.instalarVoz() : Promise.reject(new Error('Solo en el teléfono')),
    puedeOir: !!(N || window.SpeechRecognition || window.webkitSpeechRecognition),
    async escuchar() {
      if (N) return (await N.escuchar()).texto || '';
      const R = window.SpeechRecognition || window.webkitSpeechRecognition;
      return new Promise((ok, mal) => { const r = new R(); r.lang = 'es-419'; let t = ''; r.onresult = e => { t = e.results[0][0].transcript; }; r.onerror = e => mal(new Error(e.error === 'not-allowed' ? 'Falta el permiso del micrófono.' : 'No te escuché. Probá otra vez.')); r.onend = () => ok(t); r.start(); });
    },
    avisos: () => N && N.pedirAvisos ? N.pedirAvisos().catch(() => {}) : Promise.resolve(),
    async compartir(t) { if (N) return N.compartir({ texto: t }); if (navigator.share) return navigator.share({ text: t }); return navigator.clipboard.writeText(t); },
    App: P.App || null
  };
})();
