# La Palabra de hoy (app para el móvil)

Las lecturas de la misa de cada día, a partir del PDF mensual de la Archidiócesis de Madrid, para leer, escuchar y compartir por WhatsApp.

Es una **PWA** (*Progressive Web App*): una página web que se instala en la pantalla de inicio del móvil, se abre a pantalla completa como una app y funciona sin conexión. Uso familiar.

## Qué hay en cada fichero

| Fichero | Para qué sirve |
|---|---|
| `index.html` | La estructura de la pantalla (HTML) y el orden en que se cargan los ficheros de código. |
| `css/app.css` | El aspecto: colores, tipografías, tamaños, modo oscuro. |
| `js/` | El código, repartido por temas (ver abajo). |
| `manifest.webmanifest` | La ficha de la app para el móvil: nombre, icono, colores y que se abra sin barra del navegador. |
| `sw.js` | El *service worker*: un pequeño programa que el navegador ejecuta aparte y que guarda la app en el móvil para que abra sin conexión. |
| `vendor/pdfjs/` | pdf.js 4.10.38 (Mozilla, licencia Apache 2.0), la librería que lee el PDF. Va dentro de la app para no depender de internet. |
| `icons/` | Iconos de la app en los tamaños que piden Android e iPhone. |
| `data/meses.json` | La dirección del PDF oficial de cada mes. **Es lo único que hay que tocar cada mes** (ver «Publicar el mes»). |
| `proxy/` | El intermediario de Cloudflare que descarga el PDF de archimadrid para la app. |
| `scripts/nueva-version.py` | Prepara cada versión antes de subirla (ver «Publicar cambios»). |
| `.nojekyll` | Indica a GitHub Pages que publique los ficheros tal cual. |

## El código, por temas (`js/`)

Se cargan en este orden y **comparten las mismas variables**: cada fichero puede usar lo que definen los anteriores. Por eso el orden de `index.html` importa.

| Fichero | Qué hace |
|---|---|
| `lector-pdf.js` | Lee el PDF de archimadrid y lo convierte en días, misas y lecturas. **Es el que hay que tocar si cambia el formato del PDF.** |
| `base.js` | Utilidades comunes: estado de la app, avisos, fechas y carga de pdf.js. |
| `datos.js` | Guarda los meses en el móvil, arranque y carga de un PDF nuevo. |
| `pantalla.js` | Cabecera, días, pestañas y vista de texto seguido. |
| `voz.js` | Lectura en voz alta. |
| `meses.js` | Lista de meses cargados y sus avisos. |
| `ilustraciones.js` | Ilustraciones de cada tiempo litúrgico y velo de contraste. |
| `tarjetas-imagen.js` | Tarjetas como imagen para compartir. |
| `reflexiones.js` | Reflexiones «Para vivir hoy». |
| `compartir.js` | Menú de compartir, PDF de tarjetas y texto para WhatsApp. |
| `tarjetas-lectura.js` | Tarjetas de lectura deslizables y tamaño de letra. |
| `hoja-compartir.js` | Hoja de compartir y preparación de las imágenes. |
| `mas.js` | Hoja «Calendario y más»: calendario, próximo domingo y «Avisar a jTrifón». |
| `app.js` | Service worker, aviso de instalación y puesta en marcha. |

*Por qué así y no con módulos (`import`/`export`):* el código venía de un único fichero muy entrelazado. Repartirlo sin cambiar la lógica era lo más seguro. Si la app crece, el siguiente paso sería convertir cada fichero en un módulo que declare explícitamente qué usa de los demás.

## Diferencias con el artefacto de Claude

- **Compartir**: el botón de WhatsApp abre WhatsApp con las lecturas ya escritas. «Tarjetas en PDF» y «Guardar» abren el menú de compartir del móvil (WhatsApp, Fotos, Archivos…); en un ordenador, descargan el archivo.
- **Reflexiones «Para vivir hoy»**: ya no las genera Claude. Hay un panel plegable para escribirlas a mano, y se guardan en el móvil.
- **Almacenamiento**: las lecturas y las reflexiones se guardan en cada móvil. Las lecturas llegan solas cuando se publica el mes en `data/meses.json`.
- **Voz**: usa la voz en español del propio móvil.
- **Datos**: los meses que tenías cargados en el artefacto no pasan a la app. Hay que volver a cargar el PDF.

## Publicar el mes (jTrifón, una vez al mes)

Cuando archimadrid publique el PDF de un mes nuevo:

1. En su web, mantén pulsado el enlace del PDF y elige **Copiar enlace**.
2. En GitHub, abre `data/meses.json` y pulsa el lápiz (**Edit this file**).
3. Dentro de `"meses"`, añade una línea con el mes y la dirección, poniendo una coma al final de la línea anterior:
   ```json
   "meses": {
     "2026-12": "https://oracionyliturgia.archimadrid.org/wp-content/uploads/2026/11/Diciembre_2026.pdf",
     "2027-01": "https://oracionyliturgia.archimadrid.org/wp-content/uploads/2026/12/Enero_2027.pdf"
   }
   ```
4. Pulsa **Commit changes**. En uno o dos minutos está publicado.

Cada móvil descarga el mes nuevo la próxima vez que se abra la app con conexión y avisa con «Ya están las lecturas de…». No hace falta `nueva-version.py` para esto, porque solo cambian datos.

Los textos no se copian en ningún sitio: cada móvil descarga el PDF oficial de archimadrid, a través del intermediario de `proxy/`. La carga manual del PDF sigue disponible en «Más → Lecturas cargadas».

## Publicarla (GitHub Pages, gratis)

1. Crea un repositorio en GitHub (por ejemplo `la-palabra`) y sube estos ficheros a la rama `main`.
2. En el repositorio: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. En uno o dos minutos estará en `https://<tu-usuario>.github.io/la-palabra/`.

La dirección es pública: quien la conozca puede abrir la app. No contiene lecturas ni datos personales, porque los PDF y las reflexiones se quedan en cada móvil.

## Instalarla en el móvil

- **iPhone**: abre la dirección en **Safari** → botón Compartir → **Añadir a pantalla de inicio**. En iPhone solo funciona desde Safari.
- **Android**: abre la dirección en **Chrome** → aparece el aviso «Instalar» (o menú ⋮ → **Instalar aplicación**).

Instalada, el sistema no borra los datos guardados. En Safari, si se usa como web sin instalar, iOS puede borrarlos tras unas semanas sin abrirla.

## Probarla en tu ordenador

```bash
python3 -m http.server 8000
# y abre http://localhost:8000
```

El *service worker* solo funciona en `https://` o en `localhost`, no abriendo el fichero con doble clic.

## Publicar cambios

1. Antes de cada subida, ejecuta `python3 scripts/nueva-version.py`. Sube el número de versión y marca los ficheros de estilos y código con `?v=N`.
2. Sube los cambios. La app coge la versión nueva la próxima vez que se abra con conexión.

*Por qué el paso 1:* GitHub Pages deja que el navegador guarde cada fichero hasta 10 minutos. Sin el `?v=N`, el móvil puede mezclar la página nueva con estilos o código antiguos y la pantalla se descoloca (pasó el 2 de diciembre de 2026).

## Si el PDF de un mes no se lee bien

Si archimadrid cambia la maquetación del PDF, la app avisa en «Meses cargados». El lector está en `js/lector-pdf.js`. Pásale el PDF a Claude junto con ese fichero para ajustarlo.
