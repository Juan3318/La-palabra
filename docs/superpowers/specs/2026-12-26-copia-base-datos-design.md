# Copia de seguridad de la base de datos de La capilla

**Estado:** aprobada por Juan el 27 de diciembre de 2026 (A2). Construida en la rama `tarea/t5-copia`, sin publicar. **Requisitos de Juan (26 dic 2026):** automática y sin coste.

## Para qué

Que las peticiones, las gracias y los grupos de la familia se puedan recuperar si un fallo o un descuido los borra. La familia no nota nada.

## Enfoques

| | Coste | Automática | Decisión |
|---|---|---|---|
| Solo la vuelta atrás de Cloudflare (Time Travel) | 0 | Sí | Insuficiente sola: 7 días en el plan gratuito. Se mantiene como primera ayuda |
| Fichero diario en R2 | 0 hasta 10 GB, pero exige suscripción | Sí | Descartada: abre la puerta a un cobro |
| **Segunda base de datos D1, en la UE** | **0** | **Sí** | **Propuesta** |
| Copia en GitHub | 0 | Sí | Descartada: el repositorio es público y los datos pasarían por sus servidores |
| Descarga manual de Juan | 0 | No | Descartada: no es automática |

En el plan gratuito, D1 permite 10 bases de datos, 500 MB cada una y 5 GB en total. Si se pasa el límite diario, da error: no cobra.

## Cómo funciona

1. **Cada madrugada**, el servidor lee las tablas, las comprime, las cifra enteras y las guarda en `la-palabra-copias` (jurisdicción UE), en trozos de menos de 1 MB (el máximo por fila es 2 MB). Los datos no salen de Cloudflare ni pasan por GitHub.
2. **Clave:** derivada de `TEXTO_CLAVE`, con un uso distinto (`copia-v1`). No hay una clave nueva que guardar.
3. **No se copia** lo que no hace falta: sesiones, suscripciones de avisos, avisos en espera y topes. Tras una recuperación, cada uno vuelve a entrar y a activar sus avisos.
4. **Se comprueba al momento:** se vuelve a leer, se descifra y se cuentan las filas. Solo entonces vale.
5. **Se guardan 21 días.** Con los 7 de vuelta atrás de la propia base de copias, lo borrado desaparece del todo a los 28 días.
6. **Si falla**, o pasan 36 horas sin una copia buena, Juan recibe un aviso al móvil (uno al día como mucho). En su panel, una línea: «Última copia: hoy, 4:47. Todo bien.»

## Recuperar

- La recuperación la hace un servidor aparte, que solo se despliega cuando hace falta. La app no tiene ningún botón ni dirección para recuperar: sería una puerta peligrosa.
- Antes de tocar la base real se anota el punto de vuelta atrás, para poder deshacerlo.
- **Lo borrado no reaparece.** Cada baja, petición retirada, grupo, novedad o intención borrados se anota en la base de copias: tipo, número y fecha de creación, sin nombres ni textos. Al recuperar, se vuelve a borrar. La fecha es necesaria porque la base puede reutilizar un número. Las anotaciones se borran a los 28 días.
- Si anotar falla, el borrado se hace igualmente y la anotación se reintenta.

## Pruebas

- Automáticas, en cada publicación: copiar, recuperar y comparar; copia dañada; clave equivocada; bajas y retiradas que no reaparecen; aviso si falla; una tabla nueva sin decidir si se copia hace fallar la prueba.
- Un ensayo real en una base vacía de prueba, que se borra al terminar. Hasta entonces no se da por buena.

## Privacidad

Añadir en «Cuánto tiempo»: «Cada noche se guarda además una copia cifrada, en la Unión Europea. Lo que borras puede seguir en las copias hasta 28 días.» Que lo vea jurídico.

## Lo que no cubre

- Perder la cuenta de Cloudflare: las dos bases están en ella. Conviene la verificación en dos pasos.
- Perder `TEXTO_CLAVE`: ni las copias ni la base real se podrían leer.

## Por confirmar antes de programar

- Que la cuenta está en el plan gratuito de Workers. Con el de pago, la vuelta atrás es de 30 días y habría que rehacer el cálculo de los 28.
- Que la copia cabe en el tiempo de proceso gratuito (10 ms por ejecución). Se mide con datos inventados; si no cabe, se reparte por tablas en varias ejecuciones.

## Al publicar

La rama de trabajo contiene el borrador `data/meditaciones/2027-02.json`, que Juan no quiere usar: se quita antes de abrir la pull request.

Fuentes: [límites de D1](https://developers.cloudflare.com/d1/platform/limits/), [precios de D1](https://developers.cloudflare.com/d1/platform/pricing/), [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/), [alta de R2](https://developers.cloudflare.com/r2/get-started/).

## Lo que cambió al construirla (27 dic 2026)

- **No se comprime, y guardar y comprobar van en tareas separadas.** Medido con datos inventados, comprimir gastaba más de la mitad del tiempo gratuito. La tarea se ejecuta a las 3:47, 3:48, 3:49 y 3:50 UTC: una guarda, otra comprueba y las otras dos repiten si algo salió mal.
- **Los borrados se anotan primero en la base principal**, en la misma operación que el borrado, y la tarea horaria los lleva a la de copias. Si la base principal se pierde del todo, se pierden también las anotaciones de la última hora.
- **Solo se anota lo que se borra desde la app.** Si alguien vacía una tabla por error desde fuera, no cuenta como borrado a propósito y se recupera.
