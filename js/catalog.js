// Las piezas creadas se añaden aquí al abrir la app, como «pieza:id».
export const sounds = {
  verde: ['Ruido verde', 'Medios suaves, como un follaje denso'],
  marron: ['Ruido marrón', 'Grave y envolvente, tapa voces'],
  rosa: ['Ruido rosa', 'Equilibrado, como una cascada lejana'],
  blanco: ['Ruido blanco', 'Brillante, el que más tapa'],
  lluvia: ['Lluvia constante', 'Gotas finas sobre un tejado'],
  lluvialejana: ['Lluvia lejana', 'Tras el cristal, sin brillo'],
  tren: ['Tren nocturno', 'Traqueteo suave y regular'],
  arroyo: ['Arroyo', 'Agua corriendo entre piedras'],
  orbita: ['Órbita', 'Notas sueltas que no piden atención'],
  cuencos: ['Cuencos', 'Golpes lentos que se apagan solos'],
  notas: ['Notas largas', 'Un acorde que apenas se mueve'],
  orilla: ['Orilla', 'Una ola cada 11 segundos, para respirar con ella'],
  campanillas: ['Campanillas', 'Viento y metal, muy de vez en cuando'],
  mar: ['Mar en calma', 'Olas irregulares, sin prisa'],
  viento: ['Viento entre pinos', 'Rachas que suben y bajan'],
  suave: ['Música suave', 'Cuatro acordes muy lentos'],
  acordes: ['Acordes que respiran', 'Uno al coger aire y otro al soltarlo'],
  nada: ['Solo el pulso', 'Los dos tonos, sin fondo'],
};
// base: tono común a los dos oídos. hz: diferencia entre ellos, que es el pulso que se percibe.
export const goals = {
  concentrar: { name: 'Concentrarse', base: 220, hz: 40, range: [14, 40, 1], pulse: 0.3, fade: 6, bells: true, sounds: ['verde', 'orbita', 'lluvia', 'marron', 'tren', 'arroyo'], timers: ['25', '50', '4x25/5', '2x50/10', '0'], timer: '25' },
  meditar: { name: 'Meditar', base: 146.8, hz: 6, range: [4, 8, 0.5], pulse: 0.4, fade: 10, bells: true, sounds: ['cuencos', 'notas', 'orilla', 'campanillas', 'nada'], timers: ['5', '10', '15', '20', '30', '0'], timer: '15' },
  respirar: { name: 'Respirar', base: 146.8, hz: 14, range: [2, 20, 0.5], pulse: 0.3, fade: 10, bells: true, breath: true, sounds: ['acordes'], timers: ['2', '3', '5', '10', '20'], timer: '5' },
  relajar: { name: 'Relajar', base: 146.8, hz: 10, range: [8, 12, 0.5], pulse: 0.35, fade: 30, bells: false, sounds: ['mar', 'viento', 'suave'], timers: ['15', '30', '60', '0'], timer: '30' },
  dormir: { name: 'Dormir', base: 110, hz: 2, range: [1, 4, 0.5], pulse: 0.3, fade: 600, bells: false, sounds: ['lluvialejana', 'marron'], timers: ['30', '60', '480', '0'], timer: '60' },
};
export function timerName(t) {
  if (t === '0') return 'Sin límite';
  const m = t.match(/^(\d+)x(\d+)\/(\d+)$/); if (m) return `${m[1]} × ${m[2]} min`;
  return +t >= 120 ? `${t / 60} h` : `${t} min`;
}
