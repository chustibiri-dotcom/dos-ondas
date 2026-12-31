# Notas y próximos pasos

## Decidido

- App original, con nombre, diseño y sonidos propios. Concentrarse y Meditar son lo principal; Dormir, lo que menos se usa.
- Se usa con auriculares, en un iPhone. Confirmado: con la pantalla bloqueada sigue sonando varios minutos.

## Prueba de escucha (diciembre de 2026)

Misma descripción para tres modelos de música de Venice, ya en bucle y a ciegas (`pruebas/escucha/`). Ganó **Lyria 3 Pro**.

| Modelo | Espera | Precio |
|---|---|---|
| Stable Audio 2.5 | 12 s | 0,19 $ |
| **Lyria 3 Pro** | 34 s | 0,10 $ |
| ACE-Step 1.5 | 209 s | 0,07 $ |

Sin probar: MiniMax 2.5 y 2.6 (0,18 $, no dejan elegir la duración) y ElevenLabs Music (0,69 $ por cada minuto o fracción).

Bucle: se quitan el principio y el final apagados y se funden 8 segundos de la cola con la cabeza (`loop.py`).

## «Dime qué vas a hacer»

Hecho en diciembre de 2026. Prueba real con «voy a leer la Milla Verde»: fondo a los 3,4 s, pieza de Lyria a los 33,5 s, bucle de 164 s, 0,10 $.

- El modelo de texto nunca recibe permiso para nombrar la obra: usa solo su época, su lugar y su ambiente.
- «Crear otra parecida» no sustituye a la primera: se alternan. Como mucho dos a la vez, por memoria.
- Los altibajos de volumen se suavizan solos (`js/loop.js`).
- Texto: DeepSeek Flash por defecto, privado y por menos de 0,1 céntimos. Los modelos de música de Venice no son privados: el proveedor recibe la descripción, sin saber de quién es.

## Respirar

Hecho en diciembre de 2026. Los textos de cada ejercicio dicen qué se sabe y enlazan el estudio; están en `js/breath.js`.

- Venice solo pone la voz. Los sonidos de guía, los acordes y la animación son de la app.
- La música y el fondo suben un poco al llenarse los pulmones y bajan al vaciarse. Los acordes cambian con cada respiración.
- Como fondo solo se ofrecen los regulares. El mar y las orillas de los otros apartados tienen su propio vaivén y estorban.
- La activadora lleva su aviso siempre a la vista: respirar rápido puede marear.
- Cambiar guía, voz o duración no corta la sesión. Cambiar de ejercicio o de ritmo la empieza de nuevo.

### La voz

Gemini **Algieba** (`tts-gemini-3-8-flash`, `Spanish (Spain)`, con la indicación de acento de Madrid), elegida a ciegas entre cinco. 29 frases en `voz/guia.mp3` y sus tiempos en `js/voice.js`. Regrabarlas todas cuesta 0,07 $. Hace pausas dentro de las frases, así que se cortan por la hora de cada palabra, no por los silencios.

«Español de España» en la ficha de un modelo no basta: Kokoro Alex y Gradium Sergio pronuncian la z como s. Se comprobó midiendo el brillo de una y otra. Sí distinguen: Gemini Algieba, Sulafat y Vindemiatrix (con la indicación de acento de Madrid) y xAI Luna y Perseus.

## Por hacer, en este orden

1. Probar las respiraciones en un iPhone, también con la pantalla bloqueada y con una pieza creada de música.
2. **Meditación guiada:** el LLM escribe el guion, se revisa y se elige la voz antes de pagar. La voz se genera por partes y la app pone los silencios. Con la misma voz, Algieba. Por defecto, un LLM privado.

La clave de Venice se guarda solo en el dispositivo. Nunca va en este repositorio, que es público.
