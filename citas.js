'use strict';
/* Nombres de los 66 libros y lectura de citas escritas o dictadas: "Juan 3:16", "salmo 23", "1 Co 13 4 al 7", "primera de Pedro capítulo 2". */
const Citas = (() => {
  // nombre | cómo se dice en voz alta (si cambia) | otras formas de escribirlo
  const T = `Génesis||gn gen ge
Éxodo||ex exo
Levítico||lv lev le
Números||nm num nu
Deuteronomio||dt deut deu
Josué||jos
Jueces||jue jc
Rut||rt ruth
1 Samuel|Primero de Samuel|1 sam 1 sa 1 s
2 Samuel|Segundo de Samuel|2 sam 2 sa 2 s
1 Reyes|Primero de Reyes|1 re 1 r 1 rey
2 Reyes|Segundo de Reyes|2 re 2 r 2 rey
1 Crónicas|Primero de Crónicas|1 cr 1 cro 1 cron
2 Crónicas|Segundo de Crónicas|2 cr 2 cro 2 cron
Esdras||esd
Nehemías||neh ne
Ester||est esther
Job||jb
Salmos|Salmo|sal salmo sl ps
Proverbios||pr prov pro proverbio
Eclesiastés||ec ecl qo qohelet
Cantares|Cantar de los Cantares|cnt cant cantar cantar de los cantares ct
Isaías||is isa
Jeremías||jr jer
Lamentaciones||lm lam lamentaciones de jeremias
Ezequiel||ez eze ezeq
Daniel||dn dan da
Oseas||os ose
Joel||jl
Amós||am
Abdías||abd ab
Jonás||jon
Miqueas||mi miq
Nahúm||nah na
Habacuc||hab
Sofonías||sof so
Hageo||hag ageo ag
Zacarías||zac za
Malaquías||mal ml
Mateo||mt mat san mateo evangelio de mateo
Marcos||mr mc mar san marcos evangelio de marcos
Lucas||lc luc san lucas evangelio de lucas
Juan||jn jua san juan evangelio de juan
Hechos|Hechos de los Apóstoles|hch hech hechos de los apostoles
Romanos||ro rom rm
1 Corintios|Primera a los Corintios|1 co 1 cor
2 Corintios|Segunda a los Corintios|2 co 2 cor
Gálatas||ga gal
Efesios||ef efe
Filipenses||fil flp filip
Colosenses||col
1 Tesalonicenses|Primera a los Tesalonicenses|1 ts 1 tes
2 Tesalonicenses|Segunda a los Tesalonicenses|2 ts 2 tes
1 Timoteo|Primera a Timoteo|1 ti 1 tim 1 tm
2 Timoteo|Segunda a Timoteo|2 ti 2 tim 2 tm
Tito||tit tt
Filemón||flm filem
Hebreos||he heb
Santiago||stg sant st
1 Pedro|Primera de Pedro|1 p 1 pe 1 ped
2 Pedro|Segunda de Pedro|2 p 2 pe 2 ped
1 Juan|Primera de Juan|1 jn 1 jua
2 Juan|Segunda de Juan|2 jn 2 jua
3 Juan|Tercera de Juan|3 jn 3 jua
Judas||jud
Apocalipsis||ap apoc apo revelacion`;
  const llano = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const LIBROS = T.split('\n').map((l, i) => { const [nombre, voz, otros] = l.split('|'); return { i, nombre, voz: voz || nombre, n: llano(nombre), otros }; });
  const ALIAS = new Map();
  LIBROS.forEach(b => {
    ALIAS.set(b.n, b.i);
    // las abreviaturas van separadas por espacios; las que llevan número o varias palabras se arman juntas
    const p = b.otros.split(' '); let k = 0;
    if (/^\d/.test(b.nombre)) { while (k < p.length) { ALIAS.set(p[k] + ' ' + p[k + 1], b.i); k += 2; } return; }
    const frases = { Cantares: ['cnt', 'cant', 'cantar', 'cantar de los cantares', 'ct'], Lamentaciones: ['lm', 'lam', 'lamentaciones de jeremias'], Hechos: ['hch', 'hech', 'hechos de los apostoles'] }[b.nombre];
    if (frases) { frases.forEach(f => ALIAS.set(f, b.i)); return; }
    const m = b.otros.match(/^(.*?) (san \w+) (evangelio de \w+)$/);
    (m ? [...m[1].split(' '), m[2], m[3]] : p).forEach(f => ALIAS.set(f, b.i));
  });

  const UNI = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'.split(' ');
  const DEC = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
  /* "ciento diecinueve" → 119. El reconocedor de voz a veces escribe los números con letras */
  function numeros(s) {
    const p = s.split(' '), o = [];
    for (let i = 0; i < p.length; i++) {
      let v = null;
      if (p[i] === 'cien' || p[i] === 'ciento') { v = 100; }
      const resto = j => { if (DEC[p[j]]) { if (p[j + 1] === 'y' && UNI.indexOf(p[j + 2]) > 0 && UNI.indexOf(p[j + 2]) < 10) return [DEC[p[j]] + UNI.indexOf(p[j + 2]), 3]; return [DEC[p[j]], 1]; } const u = UNI.indexOf(p[j]); return u > 0 ? [u, 1] : null; };
      if (v) { const r = resto(i + 1); if (r) { v += r[0]; i += r[1]; } o.push(v); continue; }
      const r = resto(i); if (r) { o.push(r[0]); i += r[1] - 1; } else o.push(p[i]);
    }
    return o.join(' ');
  }
  function preparar(t) {
    let s = llano(t).replace(/[º°ª]/g, '').replace(/[–—]/g, '-').replace(/[.,;](?=\s|$)/g, ' ').replace(/(\d)[.,](\d)/g, '$1:$2').replace(/\s+/g, ' ').trim();
    s = s.replace(/^(i{1,3})\s+(?=[a-z])/, (m, r) => r.length + ' ');
    s = s.replace(/\b(primera?|primero|1ra|1ro|1er)\b/, '1').replace(/\b(segund[ao]|2da|2do)\b/, '2').replace(/\b(tercer[ao]?|3ra|3ro)\b/, '3');
    s = numeros(s);
    s = s.replace(/^([123])\s*(?:(?:libro|carta|epistola)\s+)?(?:de\s+|a\s+)?(?:los\s+|las\s+)?(?:san\s+)?(?=[a-z])/, '$1 ');
    s = s.replace(/^(?:el\s+|la\s+)?(?:libro|carta|epistola)\s+(?:de\s+|a\s+)?(?:los\s+)?/, '').replace(/^(?:el|los|las|la)\s+(?=[a-z])/, '');
    return s;
  }
  function libro(s) {
    if (ALIAS.has(s)) return ALIAS.get(s);
    if (s.replace(/^\d /, '').length < 3) return -1;
    const l = LIBROS.filter(b => b.n.startsWith(s)); return l.length === 1 ? l[0].i : -1;
  }
  /* tam(libro) → cantidad de versículos por capítulo. Devuelve { l, c, v, h } (v = 0: capítulo entero; c = 0: solo el libro), o { error }, o null */
  function leer(t, tam) {
    const s = preparar(t), m = s.match(/^((?:[123] )?[a-z][a-z ]*?)(?:\s*(\d.*))?$/); if (!m) return null;
    const cola = m[1].replace(/\s+(?:capitulos?|cap|versiculos?|verso|del?)$/, ''), l = libro(cola.trim());
    if (l < 0) return null;
    const caps = tam(l); if (!m[2]) return { l, c: 0, v: 0, h: 0 };
    const q = m[2].replace(/\b(?:capitulos?|cap|versiculos?|versos?|vers|ver|vs?|del?|el|los|en)\b/g, ' ').replace(/\b(?:al?|hasta)\b/g, '-').replace(/\by\b/g, '-').replace(/\s*-\s*/g, '-').replace(/\s*:\s*/g, ':').replace(/\s+/g, ' ').trim();
    const d = q.match(/^(\d+)(?:[: ](\d+)(?:-(\d+))?|-(\d+))?$/); if (!d) return null;
    let c = +d[1], v = +(d[2] || 0), h = +(d[3] || 0);
    if (caps.length === 1 && !d[2] && c > 1) { v = c; h = +(d[4] || 0); c = 1; }   // "Judas 3" es el versículo 3
    const n = LIBROS[l].nombre;
    if (c < 1 || c > caps.length) return { error: n + ' tiene ' + (caps.length === 1 ? 'un solo capítulo' : caps.length + ' capítulos') };
    if (v > caps[c - 1]) return { error: n + ' ' + c + ' tiene ' + caps[c - 1] + ' versículos' };
    if (h && h < v) h = 0;
    return { l, c, v, h: Math.min(h || v, caps[c - 1]) };
  }
  /* Saca del pedido las palabras de cortesía: "leeme por favor el salmo 23" */
  function pedido(t) {
    let s = llano(t).replace(/[¿?¡!"“”]/g, '').replace(/\s+/g, ' ').trim();
    if (/^(?:para|parar|pausa|pausar|detente|deten|basta|silencio|callate)$/.test(s)) return { orden: 'pausa' };
    if (/^(?:segui|sigue|seguir|continua|continuar|reanuda|dale)$/.test(s)) return { orden: 'seguir' };
    if (/^(?:proximo|siguiente|(?:el )?(?:capitulo siguiente|proximo capitulo|siguiente capitulo))$/.test(s)) return { orden: 'proximo' };
    s = s.replace(/^(?:por favor|hola|ahora)\s+/, '');
    const b = s.match(/^(?:busca(?:me|r)?|encontra(?:me|r)?|encuentra(?:me)?|que dice(?: la biblia)?(?: sobre| de| del| acerca de)?|versiculos?\s+(?:sobre|de|con))\s+(.+)$/);
    s = s.replace(/^(?:(?:quiero|quisiera|podes|puedes)\s+)?(?:que\s+)?(?:me\s+)?(?:lee(?:me|r|rme|las?|los?)?|leas|recit(?:a|ame|ar|arme|es)|narra(?:me|r|rme)?|escuchar|oir|pone(?:me)?|pon(?:me)?|deci(?:me)?|di(?:me)?|abri(?:r|me)?|abre|anda a|ir a|ve a)\s+/, '').replace(/\s+por favor$/, '');
    return { cita: s, buscar: b ? b[1].replace(/\s+por favor$/, '') : '' };
  }
  return { LIBROS, leer, pedido, llano,
    texto: (l, c, v, h) => LIBROS[l].nombre + (c ? ' ' + c + (v ? ':' + v + (h && h !== v ? '-' + h : '') : '') : ''),
    hablado: (l, c, v, h) => LIBROS[l].voz + (l === 18 ? ' ' + c : ', capítulo ' + c) + (v ? ', versículo' + (h && h !== v ? 's ' + v + ' al ' + h : ' ' + v) : '') };
})();
if (typeof module !== 'undefined') module.exports = Citas;
