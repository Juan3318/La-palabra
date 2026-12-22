# Vídeo de un minuto

Vídeo vertical (1080×1920, para WhatsApp) que cuenta en un minuto lo principal de la app: lecturas, santo del día, Orar, Rosario, Mis intenciones, La capilla y Compartir. Usa las mismas pantallas reales que el vídeo largo (`scripts/video-app`), con el círculo que marca dónde tocar.

- **Sin subtítulos** (decisión de Juan): el móvil ocupa casi toda la pantalla y arriba solo va el nombre de la sección.
- **Sin mencionar la inteligencia artificial.**
- **Voz** de Piper `es_ES-davefx-medium`, con un órgano muy bajo de fondo (Canon de Pachelbel sintetizado, sin derechos de autor).
- **Final sin voz:** la dedicatoria «🌹 Con cariño para mis herman@s 🫂 de Fe de PSVP 🙏❤️🕯️» aparece línea a línea durante 6,5 s, con la música.

## Hacerlo

Desde la raíz del repositorio:

```bash
bash scripts/video-minuto/hacer.sh
```

Tarda unos 8 minutos (casi todo es dibujar los 1.800 fotogramas). El resultado queda en `scripts/video-minuto/trabajo/la-palabra-de-hoy-1-minuto.mp4`; la carpeta `trabajo/` no se sube al repositorio. La primera vez descarga la voz (unos 60 MB, de huggingface.co).

## Cambiarlo

| Qué | Dónde |
|---|---|
| Lo que dice la voz y qué pantalla sale en cada frase | `guion.py` |
| La dedicatoria final y el aspecto (colores, tamaño del móvil) | `video.html` |
| Pausas entre frases y volumen de la música | `voz.py` (`GAP_SEG`, `GAP_ESC`, `VOL_MUSICA`) |
| Las pantallas | `scripts/video-app/capturas.js` (compartido con el vídeo largo) |

Para revisar sin hacer el vídeo entero: tras `voz.py` y el paso 3 de `hacer.sh`, `node scripts/video-minuto/prev.js scripts/video-minuto/trabajo 5,30,57` guarda esos fotogramas en `trabajo/prev/`.

La duración sale de lo que tarda cada frase más las pausas. Si se añade o se quita una frase, el vídeo deja de durar un minuto: se compensa con las pausas o con la duración del final.
