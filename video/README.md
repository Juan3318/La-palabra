# Vídeo de presentación

Vídeo vertical (1080×1920, para WhatsApp) que presenta la app con sus pantallas reales, locución y música de órgano. Todo se genera desde esta carpeta: no hay que editar vídeo a mano.

## Hacerlo

Desde la raíz del repositorio:

```bash
bash video/hacer-video.sh
```

Tarda un minuto y medio. El resultado queda en `video/salida/` (no se sube al repositorio):

- `la-palabra-de-hoy.mp4`: el vídeo para enviar.
- `pagina/`: una página con el vídeo y la lista de escenas, lista para publicar como artefacto de Claude.

La primera vez instala Piper y descarga la voz (unos 60 MB, desde huggingface.co). Necesita ffmpeg, Python 3 y Playwright (`npm install`).

## Cambiar el vídeo

Casi todo se cambia en **`escenas.json`**: cada escena tiene su antetítulo, título, frase en pantalla, captura, lo que dice la voz y cómo aparece en la lista de la página. Después se vuelve a ejecutar `hacer-video.sh`. La duración de cada escena se ajusta sola a lo que tarda su frase.

Si la app cambia de aspecto, basta con volver a ejecutarlo: las capturas se sacan de la versión actual. Si cambia un botón o una pantalla, puede que haya que retocar los pasos de `capturar.js`.

## Cómo funciona, paso a paso

| Fichero | Qué hace |
|---|---|
| `capturar.js` | Abre la app en un navegador automático (Playwright, el de las pruebas), con un móvil de 390 px y datos de ejemplo inventados, y saca las capturas. Fija el reloj el 11 de diciembre de 2026, fiesta de Santa Maravillas, para que salgan el santo diocesano y la tarjeta «Hoy en nuestra diócesis»; y a las 22:30 para «Cerrar el día». |
| `escenas.js` | Monta cada escena como una pequeña página (título, frase y la captura en un marco de móvil, con los colores y letras de la app) y la fotografía a 1080×1920. |
| `musica.py` | Compone la música: el Canon de Pachelbel (dominio público) con un órgano sintetizado y eco de iglesia. No usa grabaciones, así que no hay derechos de autor de por medio. |
| `montar.py` | Genera la voz de cada escena con Piper (voz `es_ES-davefx-medium`, un poco más lenta de lo normal) y une todo con ffmpeg: fundidos entre escenas, la voz en su momento, la música unos 20 dB por debajo y el volumen final a −16 LUFS, el nivel habitual en móviles. |
| `pagina.py` | Prepara la página con el vídeo y la lista de escenas, con los tiempos reales de cada una. |

## Decisiones

- **Sin mención a la IA en el vídeo.** La escena de la meditación dice «Una meditación breve a partir del Evangelio del día». En la app el aviso sigue igual (se ve, pequeño, en la captura de esa pantalla).
- **Datos inventados.** Las intenciones y los eventos de las capturas son de ejemplo; nunca nombres de la familia.
- **La voz es sintética.** Piper funciona sin enviar nada a ningún servicio. Conviene escuchar el vídeo entero antes de enviarlo: «WhatsApp» y algunos nombres propios pueden sonar raros.
