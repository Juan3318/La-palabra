# Final del Rosario: elegir entre Salve y letanías

> **Sustituido el 31 de diciembre de 2026 (T129).** El orden es fijo: letanías, intenciones del Papa, Salve y despedida. Ver `2026-12-29-intenciones-papa-design.md`.

## Para qué
El orden de la Salve y las letanías al final del Rosario es costumbre, no norma: cambia según la parroquia o la familia. La app debe permitir los dos órdenes, y quien tenga prisa debe poder pasar a la Salve o terminar en cualquier momento, sin perder que el Rosario cuente como rezado.

## Objetivos
- Al terminar el quinto misterio, poder elegir entre ir a la Salve o a las letanías.
- La app recuerda la última elección y la propone primero la próxima vez.
- Desde las letanías siempre se puede pasar a la Salve o terminar.
- El Rosario cuenta como «Rezado hoy» al terminar el quinto misterio.

## Fuera de alcance
- Un menú general de ajustes.
- Cambiar el texto de las oraciones o de las letanías.

## Lo que no debe pasar
- Añadir una decisión antes de empezar a rezar.
- Que alguien termine sin que el Rosario quede marcado como rezado.
- Que la salida a la Salve quede escondida al final de una lista larga.

## Enfoques considerados
1. **Elegir en el momento (elegido).** La decisión aparece justo cuando hace falta, al acabar el quinto misterio. No añade pantallas.
2. Elegir al empezar el Rosario. Es claro, pero añade una decisión justo antes de rezar.
3. Un ajuste en un menú general. La app no tiene menú de ajustes y el ajuste quedaría escondido.

## Diseño
- **Quinto misterio terminado:** el botón principal (abajo a la derecha) lleva a lo usado la última vez. La primera vez es «Letanías» (decisión de Juan). El botón secundario, donde estaba «Deshacer», lleva a la otra opción. Si se toca «Deshacer» y el misterio vuelve a quedar sin terminar, regresan «Deshacer» y «Saltar».
- **Rezado hoy:** se marca al terminar el quinto misterio, es decir, con la última cuenta tocada o al pasar a la conclusión por cualquier camino. Antes se marcaba al mostrar la Salve.
- **Salve:**
  - Si se llega primero a la Salve, debajo aparecen «Continuar con las letanías» y «Terminar», como ahora.
  - Si se llega después de las letanías, solo aparece «Terminar».
- **Letanías:**
  - El botón fijo de abajo dice «Pasar a la Salve» y se puede tocar en cualquier momento.
  - Al final de la lista, después de la oración, aparecen «Seguir con la Salve» como botón principal y «Terminar».
  - Si se llega después de la Salve, al final solo aparece «Terminar» y no hay botón «Pasar a la Salve».
- **Atrás:** se mantiene como hoy. En la conclusión no hay vuelta atrás.
- **Memoria:** se guarda en el móvil con la clave `pl-rosario-final` (`salve` o `letanias`). Entra en la copia de seguridad, junto a los demás ajustes.
- **Recuento anónimo:** se mantienen los contadores `rosario-terminado` (ahora al terminar el quinto misterio) y `letanias`.

## Lo que se deja al desarrollador
- Los nombres internos de los pasos.
- Cómo reutilizar los estilos existentes, sin estilos nuevos salvo que hagan falta.
- Añadir pruebas automáticas de los dos caminos en `tests/app.spec.js`.
- Subir la versión de la app.
