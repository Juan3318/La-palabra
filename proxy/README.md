# Intermediario para descargar el PDF de archimadrid

`worker.js` es un programa muy pequeño que se aloja gratis en Cloudflare. Descarga el PDF oficial de archimadrid y se lo pasa a la app. Hace falta porque el navegador no deja que una web (la app, en github.io) descargue ficheros de otra (archimadrid) si esta no lo autoriza.

No guarda ni publica copias: cada móvil recibe el PDF tal como lo sirve archimadrid. Solo acepta PDF de archimadrid y solo responde a la app.

## Ponerlo en marcha (una sola vez, unos 15 minutos)

Los nombres de los botones de Cloudflare pueden variar algo.

1. Crea una cuenta gratuita en https://dash.cloudflare.com/sign-up y confirma el correo.
2. En el menú de la izquierda, entra en **Workers & Pages** (o **Compute → Workers**).
3. Pulsa **Create** → **Create Worker** (o «Start with Hello World»).
4. Ponle de nombre `la-palabra-pdf` y pulsa **Deploy**.
5. Pulsa **Edit code**, borra todo lo que aparece, pega el contenido de `worker.js` y pulsa **Deploy**.
6. Copia la dirección que te da, del tipo `https://la-palabra-pdf.<tu-subdominio>.workers.dev`.
7. Esa dirección va en `js/base.js`, en `const PROXY = '...'` (sin barra al final), seguido de `python3 scripts/nueva-version.py` y la subida.

## Coste y límites

El plan gratuito permite 100 000 peticiones al día. Cada móvil hace una petición por mes, y Cloudflare guarda el PDF un día para no molestar a archimadrid.
