// Las respiraciones: sus tiempos, su explicación y el plan de una sesión. El sonido, la voz y el dibujo salen todos de aquí, y por eso van a la vez.
import { lasts } from './voice.js';
// Cada paso: [qué se hace, segundos, lado de la nariz, frase propia]. in: coger; mas: un sorbo más; full: aguantar con aire; out: soltar; hum: soltar zumbando; empty: esperar sin aire.
const quick = Array.from({ length: 20 }, (_, i) => [['in', 1.5, 0, i ? '' : 'seguido'], ['out', 1.5, 0, '']]).flat();
export const breaths = {
  cuadrada: { name: 'Cuadrada', use: 'Centrarte antes de trabajar', steps: [['in', 4], ['full', 4], ['out', 4], ['empty', 4]], hz: 14, timer: '5',
    how: ['Coge aire por la nariz en cuatro tiempos.', 'Aguanta cuatro, sin apretar la garganta.', 'Suelta en cuatro.', 'Espera cuatro antes de volver a empezar.'],
    known: 'Hay pocos estudios y dan resultados mezclados. En una comparación con 84 estudiantes, respirar seis veces por minuto cambió más el ritmo del corazón que esta.', links: [['La comparación', 'https://pubmed.ncbi.nlm.nih.gov/39864026/'], ['Revisión de ensayos', 'https://link.springer.com/article/10.1007/s10484-026-09812-7']],
    care: 'Si te falta el aire, elige el ritmo más corto. Embarazada, mejor sin aguantar la respiración.' },
  suspiro: { name: 'Suspiro doble', use: 'Soltar tensión en poco rato', steps: [['in', 2.5], ['mas', 1.5], ['out', 6]], hz: 8, timer: '5',
    how: ['Coge aire por la nariz, casi hasta llenarte.', 'Sin soltar, añade un sorbo más.', 'Suelta muy despacio por la boca.'],
    known: 'Es la que mejor sale parada: en un ensayo con 111 personas, cinco minutos al día durante un mes mejoraron el ánimo más que el mismo rato de meditación. Es un solo estudio y se hizo a distancia.', links: [['El ensayo', 'https://pubmed.ncbi.nlm.nih.gov/36630953/']] },
  pareja: { name: 'Pareja', use: 'Entrar en calma antes de meditar', steps: [['in', 5.5], ['out', 5.5]], hz: 6, timer: '10',
    how: ['Coge aire por la nariz durante cinco segundos y medio.', 'Suelta en el mismo tiempo, sin pausas, como una ola.'],
    known: 'También se llama coherente. Sube la variabilidad del pulso mientras la haces, pero en un ensayo con 400 personas no redujo el estrés más que una respiración de control a ritmo normal.', links: [['El ensayo', 'https://www.nature.com/articles/s41598-023-49279-8']] },
  larga: { name: 'Soltar largo', use: 'Bajar revoluciones', steps: [['in', 4], ['out', 6]], hz: 8, timer: '5',
    how: ['Coge aire por la nariz en cuatro tiempos.', 'Suelta en seis, por la nariz o por la boca.', 'Coge solo el aire que te pida el cuerpo.'],
    known: 'Son seis respiraciones por minuto. Un análisis de 31 estudios vio que respirar así baja el pulso y la tensión en el momento. Que soltar más largo sea mejor que hacerlo igual no está claro.', links: [['El análisis', 'https://link.springer.com/article/10.1007/s12671-023-02294-2'], ['Soltar largo o igual', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11310264/']] },
  alterna: { name: 'Nariz alterna', use: 'Meditar con la atención en la nariz', steps: [['in', 4, -1, 'cogeizq'], ['out', 6, 1, 'sueltader'], ['in', 4, 1, 'cogeder'], ['out', 6, -1, 'sueltaizq']], hz: 6, timer: '5',
    how: ['Tapa el lado derecho con el pulgar y coge aire por el izquierdo.', 'Tapa el izquierdo con el anular y suelta por el derecho.', 'Coge aire por el derecho.', 'Cambia y suelta por el izquierdo.', 'El sonido y los anillos te llevan de un lado a otro.'],
    known: 'Viene del yoga. Un análisis de seis ensayos apunta a que baja algo la tensión. Faltan estudios grandes.', links: [['El análisis', 'https://karger.com/cmr/article/31/5/449/910373/']], care: 'Con la nariz tapada, elige otra.' },
  zumbido: { name: 'Zumbido', use: 'Vaciar la cabeza', steps: [['in', 4], ['hum', 8]], hz: 6, timer: '5',
    how: ['Coge aire por la nariz.', 'Con la boca cerrada, suéltalo haciendo «mmm».', 'Busca una nota grave que te haga vibrar la cara. Puedes seguir la que suena.'],
    known: 'Al zumbar sale por la nariz unas quince veces más óxido nítrico que al soltar el aire en silencio. Qué beneficio tiene eso está por ver.', links: [['La medición', 'https://pubmed.ncbi.nlm.nih.gov/12119224/']] },
  r478: { name: '4-7-8', use: 'Al meterte en la cama', steps: [['in', 4], ['full', 7], ['out', 8]], hz: 3, timer: '2',
    how: ['Coge aire por la nariz en cuatro tiempos.', 'Aguanta siete.', 'Suelta por la boca en ocho, con un soplido suave.', 'Empieza con pocas rondas y ve subiendo.'],
    known: 'En un estudio pequeño con jóvenes sanos bajó el pulso y la tensión justo después. Que ayude a dormir está poco estudiado.', links: [['El estudio', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9277512/']], care: 'Si se te hace largo aguantar, elige el ritmo más corto. Embarazada, mejor sin aguantar la respiración.' },
  activa: { name: 'Activadora', use: 'Despejarte sin café', steps: [...quick, ['out', 4, 0, 'vacia'], ['empty', 10], ['in', 4], ['full', 6], ['out', 6]], hz: 18, timer: '5', strong: true,
    how: ['Siéntate con la espalda recta.', 'Haz veinte respiraciones seguidas y amplias, sin pausas.', 'Suelta todo el aire y espera diez segundos.', 'Llénate, aguanta seis y suelta despacio.'],
    known: 'Una versión parecida estuvo en el ensayo del suspiro doble y también mejoró el ánimo. Respirar rápido tiene más riesgos que respirar lento.', links: [['El ensayo', 'https://pubmed.ncbi.nlm.nih.gov/36630953/'], ['Efectos y riesgos', 'https://cris.maastrichtuniversity.nl/en/publications/high-ventilation-breathwork-practices-an-overview-of-their-effect/']],
    care: 'Hazla siempre sentado o sentada. Nunca en el agua, en la ducha ni al volante: puede marear o hacerte perder el conocimiento. No la hagas con embarazo, epilepsia, problemas de corazón, tensión alta sin controlar, glaucoma o ataques de pánico.' },
};
export const paces = [[0.8, 'Más corto'], [1, 'Normal'], [1.2, 'Más largo']];
export const guides = { aire: 'Aire', ola: 'Ola del mar', nota: 'Nota que sube y baja', cuenco: 'Cuencos', no: 'Sin guía' };
export const voices = { principio: 'Al principio', siempre: 'Toda la sesión', cuenta: 'Contando los tiempos', no: 'Sin voz' };
export const beds = ['acordes', 'notas', 'suave', 'orbita', 'nada'], floors = ['lluvialejana', 'lluvia', 'arroyo', 'marron', 'rosa', 'verde']; // música sin golpes y fondos sin olas ni rachas: el único vaivén es el de la respiración
export const versions = {
  completa: ['Completa', 'Voz al principio, aire, acordes, lluvia lejana y pulso.', { guide: 'aire', gvol: 55, voice: 'principio', vvol: 70, bg: 'acordes', vol: 60, bg2: 'lluvialejana', vol2: 35, pulse: 30, show: true }],
  ciega: ['Ojos cerrados', 'La voz cuenta los tiempos y la nota sube y baja. Sin animación.', { guide: 'nota', gvol: 50, voice: 'cuenta', vvol: 70, bg: 'acordes', vol: 50, bg2: '', vol2: 35, pulse: 30, show: false }],
  mar: ['Junto al mar', 'Cada ola dura lo que tu respiración. Sin música ni pulso.', { guide: 'ola', gvol: 80, voice: 'principio', vvol: 65, bg: 'nada', vol: 50, bg2: '', vol2: 30, pulse: 0, show: true }],
  cuencos: ['Cuencos', 'Un golpe suave en cada cambio, sobre una nota larga.', { guide: 'cuenco', gvol: 65, voice: 'no', vvol: 70, bg: 'notas', vol: 45, bg2: '', vol2: 30, pulse: 30, show: true }],
  callada: ['En silencio', 'Solo la animación, para cuando no puedas llevar auriculares.', { guide: 'no', gvol: 55, voice: 'no', vvol: 70, bg: 'nada', vol: 50, bg2: '', vol2: 30, pulse: 0, show: true }],
};
export const versionOf = s => Object.keys(versions).find(k => Object.entries(versions[k][2]).every(([p, v]) => s[p] === v)) ?? '';

const WORD = { in: 'Coge aire', mas: 'Un poco más', full: 'Mantén', out: 'Suelta', hum: 'Zumba', empty: 'Espera' }, SAY = { in: 'coge', mas: 'mas', full: 'manten', out: 'suelta', hum: 'zumba', empty: 'espera' };
export const ease = x => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
/** Los pasos con su momento y con cuánto aire se empieza y se acaba cada uno, de 0 a 1. */
export function walk(id, pace = 1) {
  let at = 0, air = 0; const list = breaths[id].steps;
  return list.map(([k, s, side = 0, say], i) => { const secs = Math.round(s * pace * 10) / 10, fast = s < 2 && k !== 'mas', to = k === 'in' ? list[i + 1][0] === 'mas' ? 0.78 : fast ? 0.9 : 1 : k === 'mas' ? 1 : k === 'out' || k === 'hum' ? fast && i < list.length - 1 && list[i + 1][0] === 'in' ? 0.15 : 0 : air, step = { k, s: secs, beats: Math.max(1, Math.round(s)), at: Math.round(at * 10) / 10, from: air, to, side, fast, say: say ?? SAY[k], word: WORD[k] }; at += secs; air = to; return step; });
}
export const lengthOf = steps => Math.round((steps.at(-1).at + steps.at(-1).s) * 10) / 10;
/** Qué toca en el segundo t del ciclo. */
export function moment(steps, t) { let i = steps.length - 1; while (i && steps[i].at > t) i--; const p = steps[i], x = Math.min(1, Math.max(0, (t - p.at) / p.s)); return { step: p, x, air: p.from + (p.to - p.from) * ease(x), count: Math.min(p.beats, 1 + Math.floor(x * p.beats)) }; }
/** Las frases de un ciclo: [segundo, frase]. Contando, un número solo entra si la frase anterior ya ha acabado. */
export function sayings(steps, count) { const out = []; for (const p of steps) { let free = p.at; if (p.say) { out.push([p.at, p.say]); free = p.at + lasts(p.say); } if (count && p.say && !p.fast) for (let b = 2; b <= Math.min(8, p.beats); b++) { const t = p.at + (b - 1) * p.s / p.beats; if (free <= t + 0.12) { out.push([t, `n${b}`]); free = t + lasts(`n${b}`); } } } return out; }
/** El plan de una sesión: entrada, ciclos enteros y salida. Mismo formato que buildPlan, con la parte propia en `breath`. */
export function buildBreath({ id, pace = 1, timer, voice = 'no', guide = 'aire', music = false, lead, bell = true }) {
  const steps = walk(id, pace), cycle = lengthOf(steps), n = Math.max(1, Math.round(timer * 60 / cycle)), talks = voice !== 'no', hello = 0.8, how = hello + lasts('inicio') + 0.6; lead ??= talks ? Math.ceil((how + lasts(`i-${id}`) + 1) * 10) / 10 : 4;
  const end = Math.round((lead + n * cycle) * 10) / 10, total = end + 10, first = Math.min(n, cycle > 40 ? 1 : 3), voiceEnd = voice === 'principio' ? Math.round((lead + first * cycle) * 10) / 10 : talks ? end : 0, turn = voice === 'principio' ? voiceEnd : lead, spec = k => `guia:${JSON.stringify([k, id, pace])}`;
  const phases = turn < end ? [{ kind: 'voz', start: 0, end: turn }, { kind: 'on', start: turn, end: total }] : [{ kind: 'voz', start: 0, end: total }], low = talks ? 0.55 : 1;
  return { total, phases, points: [[0, 0, 0], [Math.min(3, lead - 1), low, low], [lead - 0.5, low, low], [lead + 1, 1, 1], [end, 1, 1], [total, 0, 0]], bells: bell ? [end] : [], every: 0,
    breath: { id, steps, cycle, n, lead, end, voiceEnd, voice, guide: guide === 'no' ? '' : spec(guide), music: music ? spec('acordes') : '', says: talks ? sayings(steps, voice === 'cuenta') : [], cues: talks ? [[hello, 'inicio'], [how, `i-${id}`], [end + 1.5, 'fin']].filter(([t, k]) => t >= lead || t + lasts(k) < lead + 0.5) : [] } };
}
/** El dibujo de un ciclo, para reconocer cada respiración de un vistazo. */
export function sketch(id, w = 72, h = 26) { let steps = walk(id); if (steps.length > 12) steps = [...steps.slice(0, 12), ...steps.slice(-5)]; const all = steps.reduce((n, p) => n + p.s, 0); let x = 0, d = ''; for (const p of steps) for (let i = d ? 1 : 0; i <= 8; i++) d += `${d ? 'L' : 'M'}${((x + p.s * i / 8) / all * (w - 4) + 2).toFixed(1)} ${(h - 3 - (p.from + (p.to - p.from) * ease(i / 8)) * (h - 6)).toFixed(1)}${i === 8 ? (x += p.s, '') : ''}`; return d; }
export const beatText = id => id === 'activa' ? '20 seguidas y una pausa' : breaths[id].steps.map(([, s]) => String(s).replace('.', ',')).join('\u00a0·\u00a0');
