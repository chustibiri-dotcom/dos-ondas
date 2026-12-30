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

## Por hacer, en este orden

1. Probar en un iPhone que sigue sonando con la pantalla bloqueada.
2. **«Dime qué vas a hacer»:** un LLM elige fondo, pulso y descripción de la música. Suena un fondo de la app al momento y la pieza entra cuando está lista. Se guarda en el móvil, con el precio a la vista antes de crear.
3. **Elegir modelo**, el de texto y el de música: automático, unos pocos recomendados y «Ver todos», con precio y marca de privado.
4. **Meditación guiada:** el LLM escribe el guion, se revisa y se elige la voz antes de pagar. La voz se genera por partes y la app pone los silencios. Antes, prueba a ciegas de voces con acento de España. Por defecto, un LLM privado.

La clave de Venice se guarda solo en el dispositivo. Nunca va en este repositorio, que es público.
