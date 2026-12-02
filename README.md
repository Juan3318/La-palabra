# La Palabra de hoy (app para el móvil)

Las lecturas de la misa de cada día, a partir del PDF mensual de la Archidiócesis de Madrid, para leer, escuchar y compartir por WhatsApp.

Es una **PWA** (*Progressive Web App*): una página web que se instala en la pantalla de inicio del móvil, se abre a pantalla completa como una app y funciona sin conexión. Uso familiar.

## Qué hay en cada fichero

| Fichero | Para qué sirve |
|---|---|
| `index.html` | Toda la app: aspecto (CSS), lector del PDF y lógica (JavaScript). Es el mismo código del artefacto de Claude con unas pocas adaptaciones (ver abajo). |
| `manifest.webmanifest` | La ficha de la app para el móvil: nombre, icono, colores y que se abra sin barra del navegador. |
| `sw.js` | El *service worker*: un pequeño programa que el navegador ejecuta aparte y que guarda la app en el móvil para que abra sin conexión. |
| `vendor/pdfjs/` | pdf.js 4.10.38 (Mozilla, licencia Apache 2.0), la librería que lee el PDF. Va dentro de la app para no depender de internet. |
| `icons/` | Iconos de la app en los tamaños que piden Android e iPhone. |
| `.nojekyll` | Indica a GitHub Pages que publique los ficheros tal cual. |

## Diferencias con el artefacto de Claude

- **Compartir**: el botón de WhatsApp abre WhatsApp con las lecturas ya escritas. «Tarjetas en PDF» y «Guardar» abren el menú de compartir del móvil (WhatsApp, Fotos, Archivos…); en un ordenador, descargan el archivo.
- **Reflexiones «Para vivir hoy»**: ya no las genera Claude. Hay un panel plegable para escribirlas a mano, y se guardan en el móvil.
- **Almacenamiento**: los PDF y las reflexiones se guardan solo en el móvil donde se cargan. Cada persona carga el PDF del mes en su teléfono, una vez al mes.
- **Voz**: usa la voz en español del propio móvil.
- **Datos**: los meses que tenías cargados en el artefacto no pasan a la app. Hay que volver a cargar el PDF.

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

- Si cambias `index.html`, basta con subirlo: la app coge la versión nueva la próxima vez que se abra con conexión.
- Si cambias pdf.js, los iconos o `sw.js`, sube también el número de `VERSION` en `sw.js`.

## Si el PDF de un mes no se lee bien

Si archimadrid cambia la maquetación del PDF, la app avisa en «Meses cargados». El lector está en `index.html`, en el bloque `const LM = ...`. Pásale el PDF a Claude junto con ese fichero para ajustarlo.
