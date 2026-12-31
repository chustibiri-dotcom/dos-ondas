# Dos Ondas

App web para iPhone con fondos sonoros y pulsos binaurales. Cinco apartados: concentrarse, meditar, respirar, relajarse y dormir.

- **16 fondos** generados en el propio móvil (`js/synth.js`), sin grabaciones de nadie, y la opción de oír solo el pulso.
- **Pulso ajustable:** cada oído recibe un tono y la diferencia entre ambos es el pulso. Necesita auriculares.
- **Dime qué vas a hacer:** escribes «voy a leer una novela» y un modelo de texto elige objetivo, pulso, fondo y música. Suena un fondo de la app en unos segundos y, si pides la pieza, entra cuando está lista. Usa [Venice](https://venice.ai) con tu propia clave.
- **Respirar:** ocho ejercicios guiados, con su explicación y lo que se sabe de cada uno. Se mezclan sonido de guía, voz, animación, música, fondo y pulso, y todo va al mismo compás. Funciona sin conexión.
- **Meditación guiada:** cuentas qué necesitas, un modelo escribe el guion, lo cambias si quieres y ves el precio antes de grabar la voz. La app pone los silencios, el fondo y el pulso. Se guarda para usarla sin conexión.
- **Duración:** minutos sueltos, bloques de estudio con descansos, campanas y apagado gradual.
- **Mezclas guardadas** en el dispositivo. Sin cuentas. Todo funciona sin conexión, salvo crear piezas y meditaciones nuevas.

## Decisiones

- **App web y no nativa:** se instala desde Safari, sin Mac ni App Store.
- **Dos modos de sonido** (`js/engine.js`): el directo responde al instante; el de pantalla bloqueada prepara fragmentos de tres minutos, o de lo que dure la pieza. Si iOS corta el directo, la app cambia sola al volver.
- **Las respiraciones salen de una sola tabla de tiempos** (`js/breath.js`): el sonido (`js/guide.js`), la voz (`js/voice.js`) y la animación (`js/respira.js`) la leen todos, y por eso no se desajustan. Solo la voz está grabada, con Venice; el resto lo genera la app.
- **Una pieza pagada no se pierde ni se paga dos veces** (`js/studio.js`): el encargo nunca se repite. Si se corta la red o se cierra la app, se recoge al volver.
- **Cada frase de una meditación se guarda por su texto y su voz** (`js/talk.js`, `js/meditate.js`): si se corta la grabación o se cambia una frase, solo se paga lo que falta. Cambiar la duración solo mueve los silencios y no cuesta nada.
- **La lista de modelos y los precios vienen de Venice en cada momento** (`js/models.js`). Aquí solo está cuáles se recomiendan.
- **Sin promesas médicas:** los estudios sobre pulsos binaurales dan resultados desiguales.

## Ponerla en el iPhone

1. Una sola vez, en este repositorio: *Settings → Pages → Build and deployment → Deploy from a branch*, rama `main`, carpeta `/ (root)` y *Save*.
2. A los pocos minutos, abrir <https://chustibiri-dotcom.github.io/dos-ondas/> en Safari.
3. *Compartir → Añadir a pantalla de inicio*, y abrirla desde el icono.

Instálala antes de guardar mezclas: lo que se guarda en Safari no pasa a la app instalada.

## Conectar Venice

1. En <https://venice.ai/settings/api>, crear una clave *Inference Only* con un límite de gasto (*Epoch Consumption Limits*).
2. En la app, *Modelos y clave*, pegarla y tocar *Conectar*.

La clave se guarda solo en el dispositivo y solo se envía a Venice. El precio sale en el botón antes de crear.

Al cambiar cualquier archivo, sube `VERSION` en `sw.js`.

## Pruebas

`npm test` (sonido, tiempos, respiraciones, modelos y bucle). Con la carpeta servida en local: `node pruebas/navegador.cjs http://127.0.0.1:8123/ capturas`, y lo mismo con `respira.cjs`, `estudio.cjs` y `medita.cjs`. Las dos últimas usan un Venice simulado y no gastan.

Letra: Familjen Grotesk, licencia SIL OFL (`fuentes/OFL.txt`).

Lo decidido y lo que falta está en [docs/notas.md](docs/notas.md).
