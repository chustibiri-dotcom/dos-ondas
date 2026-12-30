# Dos Ondas

App web para iPhone con fondos sonoros y pulsos binaurales. Cuatro objetivos: concentrarse, meditar, relajarse y dormir, en ese orden de importancia.

- **16 fondos** generados en el propio móvil (`js/synth.js`), sin grabaciones de nadie, y la opción de oír solo el pulso.
- **Pulso ajustable:** cada oído recibe un tono y la diferencia entre ambos es el pulso. Necesita auriculares.
- **Duración:** minutos sueltos, bloques de estudio con descansos, campanas y apagado gradual.
- **Mezclas guardadas** en el dispositivo. Sin cuentas y sin conexión.

## Decisiones

- **App web y no nativa:** se instala desde Safari, sin Mac ni App Store.
- **Dos modos de sonido** (`js/engine.js`): el directo responde al instante; el de pantalla bloqueada prepara fragmentos de tres minutos. Si iOS corta el directo, la app cambia sola al volver.
- **Sin promesas médicas:** los estudios sobre pulsos binaurales dan resultados desiguales.

## Ponerla en el iPhone

1. Una sola vez, en este repositorio: *Settings → Pages → Build and deployment → Deploy from a branch*, rama `main`, carpeta `/ (root)` y *Save*.
2. A los pocos minutos, abrir <https://chustibiri-dotcom.github.io/moongate-sounds-sleep-noise/> en Safari.
3. *Compartir → Añadir a pantalla de inicio*, y abrirla desde el icono.

Instálala antes de guardar mezclas: lo que se guarda en Safari no pasa a la app instalada.

Al cambiar cualquier archivo, sube `VERSION` en `sw.js`.

## Pruebas

`npm test` (sonido y tiempos). Con la carpeta servida en local: `node pruebas/navegador.cjs http://127.0.0.1:8123/ capturas`.

Letra: Familjen Grotesk, licencia SIL OFL (`fuentes/OFL.txt`).

Lo decidido y lo que falta está en [docs/notas.md](docs/notas.md).
