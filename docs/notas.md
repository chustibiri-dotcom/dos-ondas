# Notas y próximos pasos

## Decidido

- App original, con nombre, diseño y sonidos propios. Concentrarse y Meditar son lo principal; Dormir, lo que menos se usa.
- Se usa con auriculares, en un iPhone.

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

## Por hacer, en este orden

1. Probar en un iPhone que sigue sonando con la pantalla bloqueada, también con una pieza creada.
2. **Meditación guiada:** el LLM escribe el guion, se revisa y se elige la voz antes de pagar. La voz se genera por partes y la app pone los silencios. Antes, prueba a ciegas de voces con acento de España. Por defecto, un LLM privado.

La clave de Venice se guarda solo en el dispositivo. Nunca va en este repositorio, que es público.
