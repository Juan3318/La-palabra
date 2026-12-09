# Mis eventos: crear, compartir y recibir fechas (bloques 4 a 6)

Bocetos aprobados en el lienzo «La Palabra · Mis eventos (bocetos)» (https://claude.ai/artifact/4NSkNn7c8NUDF2kRtpqDep).

## Para qué
Que cada persona tenga en el calendario sus propias fechas (cumpleaños, santos, aniversarios) sin que estén en la web pública, y que pueda pasarlas a la familia por WhatsApp. Las fechas que hoy están en `data/familia/` pasan al móvil de Juan y desaparecen de la web.

## Objetivos
- Añadir, editar y borrar eventos propios, guardados solo en el móvil.
- Ver esos eventos como hoy se ven los de la familia: tarjeta del día en la portada, avisos previos, marcas en el calendario y lista «Este mes».
- Compartir uno o varios por WhatsApp; recibirlos y elegir cuáles añadir, sin duplicados.
- Pasar las 14 fechas actuales al móvil de Juan y quitar `data/familia/` de la web.

## Fuera de alcance
- La oración breve del día del evento (bloque 7).
- Sincronizar entre móviles: si alguien cambia un evento, los demás no se enteran.
- Cuentas de usuario o servidor.
- El año de los eventos (decisión de Juan): no se pide ni se muestra. Desaparecen «Hace N años» y «Nos dejó el … de AAAA».

## Lo que no debe pasar
- Datos personales en el repositorio o en la web.
- Duplicar un evento al recibirlo dos veces.
- Que la familia pierda el calendario antes de poder recibir las fechas: el bloque 6 se publica después del 5.

## Enfoques considerados (decididos antes)
- Compartir por enlace de WhatsApp sin servidor (elegido), frente a proponer a Juan que lo añada a mano o a una lista compartida con servidor.
- Las fechas actuales se van de la web y quedan solo en el móvil de Juan (decisión de Juan), frente a dejarlas como base común.

## Diseño

### Tipos e iconos
Trazo fino común (tablero «Iconos» del lienzo):

| Tipo | Icono | Pide además |
|---|---|---|
| Cumpleaños | Globos | — |
| Santo | Aureola | Qué santo |
| Aniversario de fallecimiento | Cruz con luz | Él o ella (concordancia de las oraciones) |
| Aniversario de boda | Anillos | — |
| Otra celebración | Estrella | — |

Los iconos sustituyen a la vela, la tarta y la aureola actuales en la portada, el calendario y los avisos.

### Datos
- `pl-eventos` en el móvil: lista de `{id, tipo: 'cumple'|'santo'|'aniv'|'boda'|'otra', nombre, fecha: 'MM-DD' | movil: 'trinidad', santo?, ella?, texto?}`.
- `texto` es la dedicatoria o las palabras propias. Sin él, se usan los textos actuales por tipo.
- Entra en la copia de seguridad.
- Clave para no duplicar: tipo + nombre sin mayúsculas ni tildes + fecha.

### Pantallas
1. **Calendario y más**:
   - junto a «Este mes», «Mis eventos · N ›»;
   - un botón «Añadir un evento» y, debajo, «Añadir los eventos recibidos»;
   - al tocar un día, en su ficha, «Añadir un evento este día», con la fecha ya puesta.
2. **Añadir o editar evento**:
   - el tipo se elige con iconos; después, el nombre («¿De quién?» o «¿A quién recordamos?»), el día y el mes, los campos propios del tipo y un texto opcional;
   - debajo, una vista previa de la tarjeta;
   - al editar, también «Compartir» y «Borrar» (pide confirmación).
3. **Mis eventos**: la lista ordenada por meses. Al tocar un evento se edita. «Compartir varios» permite marcar eventos y abre «Compartir N por WhatsApp».
4. **Página de recepción**, abierta en el navegador:
   - dice «Juan te comparte N fechas», donde «Juan» es el nombre que el remitente pone una vez y la app recuerda;
   - cada fecha lleva su casilla;
   - el botón «Copiar y abrir La Palabra», con los dos pasos explicados, y un enlace a cómo instalarla.
   - Si la página se abre dentro de la app instalada, pasa directamente al punto 5.
5. **Recepción en la app**: «Añadir los eventos recibidos» lee lo copiado (el iPhone pide «Pegar») y muestra la lista. Lo que ya se tiene sale como «ya lo tienes» y sin marcar. El botón final es «Añadir N».

### Enlace
- Forma: `…/?e=<datos>#e=<datos>`. Los datos van en base64url con `{de, eventos: [...]}` en forma compacta.
- Se lee primero lo de «#» y, si no llega, lo de «?».
- Lo que se copia al portapapeles lleva el prefijo `LAPALABRA:` para reconocerlo.
- La página de recepción vive en la propia app (`index.html` detecta `e=`), de modo que no hay una página aparte.
- Coste aceptado: GitHub ve en sus registros internos el nombre y la fecha al abrirse el enlace.

### Migración (bloque 6)
- Claude genera un enlace de importación con las 14 fechas actuales, sin año. «Porque» y la dedicatoria pasan a `texto`.
- Ese enlace se entrega por el chat y nunca se guarda en el repositorio.
- Juan lo abre en su móvil y comprueba que están todas. Solo después se borran `data/familia/`, `recuerdos.js` en lo que dependa de esos ficheros, sus pruebas y la documentación.
- El santo de un difunto deja de existir como caso propio: se registra como aniversario.

## Lo que se deja al desarrollador
- Cómo repartir el código entre `recuerdos.js`, `mas.js` y un fichero nuevo para los eventos.
- Las pruebas automáticas de cada flujo.
- Los textos de aviso exactos, dentro del tono actual.
