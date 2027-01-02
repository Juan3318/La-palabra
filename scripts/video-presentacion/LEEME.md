# Vídeo «Qué es La Palabra de hoy»

Vídeo vertical de unos 105 segundos que presenta la app: los bloques de funciones (cada día, compartir, rezar a solas, La capilla, Mi perfil y ajustes) y por qué se puede confiar en ella (los datos, la seguridad, la inteligencia artificial y la encíclica «Magnifica humanitas»). Es el primero de la serie de vídeos didácticos.

El guion lo iteró Juan el 2 de enero de 2027 (borrador 3). Lo que decidió:

- Unos 100 segundos y sin subtítulos. En los bloques de confianza, una palabra clave con su icono (📱 Se queda en tu móvil, 🔒 Cifrado…).
- Sin el nombre de Juan: «se revisan antes de publicarse».
- Hincapié en que tu oración no va a ninguna inteligencia artificial y no sale de tu móvil. Lo que pides en La capilla sí sale, cifrado y para quien eliges, y el vídeo lo dice aparte.
- Sobre la encíclica: «teniendo en cuenta… y siguiendo lo que pide», no «no va en contra». Así se acordó el 31 de diciembre en el aviso de IA (T84).
- «Sin publicidad» se cambió por «Nadie vende tus datos», porque no se entendía.
- Textio no lo revisa: lo decidió Juan.

## Cómo se hace

Desde la raíz del repositorio:

```
bash scripts/video-presentacion/hacer.sh
```

Tarda unos 10 minutos. El resultado es `scripts/video-presentacion/trabajo/que-es-la-palabra-de-hoy.mp4`. La carpeta `trabajo/` no se sube al repositorio.

## Qué hace cada pieza

| Fichero | Qué hace |
|---|---|
| `guion.py` | Lo que dice la voz, qué captura se ve en cada frase y su palabra clave. Para cambiar una frase, solo se toca este fichero |
| `capturas.js` | Hace las capturas con la app de verdad y un servidor simulado con datos inventados. Su cabecera viene de `scripts/video-app/capturas.js` |
| `voz.py` | Genera la voz con Piper (`es_ES-davefx-medium`), la mezcla con el órgano y escribe la línea de tiempo |
| `musica.py` | El órgano de fondo: el Canon de Pachelbel, sintetizado |
| `video.html` | Cómo se ve cada fotograma: el móvil, el título, el círculo que marca dónde tocar, las palabras clave y las tarjetas de apertura y cierre |
| `render.js` | Dibuja los fotogramas (30 por segundo) y los une con la voz en el MP4 |
| `prev.js` | Saca fotogramas sueltos para revisar sin hacer el vídeo entero: `node scripts/video-presentacion/prev.js scripts/video-presentacion/trabajo 5,30,60` |

## Cosas que conviene saber

- **Las capturas son de la versión que hay en la rama.** Si la app cambia, se vuelve a ejecutar `hacer.sh` y el vídeo sale con las pantallas nuevas. Si una captura falla, el script escribe `FALLO` y su nombre.
- **En el navegador de pruebas no hay avisos al móvil**, así que en «Mi perfil» se simula un móvil con los avisos activados.
- **«Te tengo presente» está en pausa**, y el servidor simulado no lo enseña en la entrada de La capilla. La puerta sí aparece en una captura, porque la app la tiene.
- **La captura de la página de IA está encuadrada** para que no salga el apartado con el nombre de Juan.
- **Lo que se dice se escribe como suena**: «guasap», «pe de efe», «León catorce», «Magnífica humánitas».
