# Auditoría: datos de uso y cuadro de mando (16 dic 2026)

## 1. Conclusión

Se puede tener un cuadro de mando útil con muy poco: un **resumen semanal de totales** guardado en el servidor, el **recuento anónimo** que ya existe (GoatCounter) y una pantalla **«Panel»** en la administración de Juan. No hace falta una herramienta externa de *business intelligence*: para 20 personas sobra, y obligaría a sacar datos sobre creencias a otro proveedor.

Hay una decisión del modelo de datos que conviene tomar ya: hoy, cuando alguien se da de baja o retira una petición, se borra todo lo suyo, como se prometió. Si las cifras se calculan sobre los datos vivos, **cada baja borra también parte del histórico**. La solución es guardar cada semana unos totales que no identifican a nadie y que sobreviven a las bajas.

La regla que lo ordena todo: **el panel mide si la app cumple su propósito, nunca a las personas.**

## 2. Principios

1. **Nunca datos por persona**, tampoco para el administrador. Ni «Ana no ha encendido una vela», ni rankings, ni «última vez que entró». Choca con el criterio de la app (nunca se señala lo que falta ni quién falta) y convierte la oración en una métrica.
2. **Solo totales por semana o por mes.** Con 20 personas, una cifra diaria o un cruce fino («peticiones anónimas de los Hermanos el martes») puede delatar a alguien.
3. **Nunca textos.** El panel no lee peticiones ni acciones de gracias; los resúmenes se calculan sin descifrar nada.
4. **Umbral mínimo.** Cualquier cifra que dependa de menos de 3 personas se muestra como «menos de 3».
5. **Preguntas antes que datos.** Solo se guarda lo que responde a una pregunta del apartado 5.
6. **Lo personal del móvil no se explota.** Intenciones, eventos, guardadas y Rosarios rezados viven solo en cada móvil; de ellos solo llega, si acaso, el recuento anónimo de que una acción ocurrió.

## 3. Fuentes de datos que hay hoy

| Fuente | Qué contiene | Quién | ¿Sirve para el panel? |
|---|---|---|---|
| Móvil de cada persona (`localStorage`) | Intenciones, eventos, guardadas, Rosarios rezados, preferencias | Solo esa persona | No: es personal por diseño |
| GoatCounter | Visitas (instalada o navegador) y acciones de una lista fija, sin cookies ni nombres | Anónimo | Sí: uso de la app |
| Base de datos D1 (Cloudflare, UE) | Miembros, sesiones, peticiones (texto cifrado), velas, grupos, «te tengo presente» | Por persona | Sí, pero **solo agregado** |
| Registros de Cloudflare | Peticiones al servidor, errores, tiempos | Técnico | Sí: salud técnica |

## 4. Revisión del modelo de datos

| # | Hallazgo | Efecto | Propuesta |
|---|---|---|---|
| D1 | Todo cuelga de `usuarios` con borrado en cascada: una baja borra sus peticiones, velas y avisos | El histórico de cifras se pierde con cada baja o petición retirada | Tabla `resumen_semanal` con totales, sin ningún identificador |
| D2 | Las bajas solo quedan 30 días en `avisos_admin` (con nombre) | No se puede saber cuántas bajas hubo el año pasado | Sumar la baja a un contador del resumen en el momento de producirse, sin nombre |
| D3 | Las peticiones retiradas desaparecen sin rastro | No se sabe cuántas se pidieron en total | Contar «peticiones nuevas» al publicar, no al resumir |
| D4 | No hay «actividad» por persona, y está bien así | No hay forma directa de contar miembros activos | Contar, al resumir, cuántas personas distintas hicieron algo esa semana y guardar solo el número |
| D5 | `velas` guarda día y hora, y `peticiones`, `creada_en` y `gracias_en` | Se puede calcular cuánto tarda la primera vela y cuántas peticiones acaban en gracias | Usarlo en el resumen; no hace falta cambiar nada |
| D6 | Las fechas se guardan en UTC | Una semana «de Madrid» empieza el lunes a las 00:00 de Madrid | El resumen corta las semanas en hora de Madrid, como ya hacen las velas |
| D7 | El recuento de uso solo contaba en la dirección antigua desde la mudanza | No hay datos de uso desde que la familia usa la dirección nueva | **Corregido el 16 dic (v59)**: cuenta en `lapalabradehoy.org` y añade las acciones de La capilla |
| D8 | El nombre del grupo va sin cifrar en cada petición (S6 de la auditoría anterior) | Un resumen nunca debe agrupar por nombre de grupo | El resumen no usa grupos; S6 sigue pendiente |

## 5. Catálogo de indicadores

| Pregunta | Indicador | Fuente | Periodo |
|---|---|---|---|
| ¿La familia vuelve a la app o la abandona? | Visitas por semana; instalada frente a navegador | GoatCounter | Semana |
| ¿Qué ayuda más a rezar? | Veces que se usa leer, escuchar, Orar (2, 5, 10 min), Rosario, letanías | GoatCounter | Mes |
| ¿Se reza hasta el final? | Orar y Rosario terminados frente a empezados | GoatCounter | Mes |
| ¿Se comparte? | Compartir y WhatsApp | GoatCounter | Mes |
| ¿La capilla está viva? | Peticiones, acciones de gracias, velas y «te tengo presente» nuevos | Resumen semanal | Semana |
| ¿Nadie se queda solo? | % de peticiones con al menos una vela; mediana de horas hasta la primera vela | Resumen semanal | Semana |
| ¿Llegan respuestas? | Peticiones que pasan a acción de gracias | Resumen semanal | Mes |
| ¿Cuántos acompañan? | Personas distintas que han hecho algo (solo el número, con umbral) | Resumen semanal | Semana |
| ¿Crece o se vacía? | Miembros, altas y bajas | Resumen semanal | Mes |
| ¿Funciona bien? | Errores del servidor, fallos al entrar con Google, PDF que no se leen | Cloudflare y avisos de la app | Semana |

**Indicadores que no se calcularán** (descartados por los principios): racha de días, quién reza más, quién no ha entrado, tiempo de uso por persona, temas de las peticiones.

## 6. Cómo se construiría

1. **Tabla `resumen_semanal`**: una fila por semana (lunes de Madrid), solo con números: peticiones, gracias, respuestas, velas, presentes, peticiones con vela, mediana de horas hasta la primera vela, personas activas, miembros, altas y bajas.
2. **Contadores en el momento**: al publicar, al dar de alta y al dar de baja se suma 1 a la semana en curso. Así lo que luego se borra ya está contado.
3. **Tarea programada semanal** del servidor (Cloudflare Cron), cada lunes de madrugada: calcula lo que depende de la semana entera (velas, personas activas, mediana) y cierra la fila. Si un lunes falla, se recalcula al siguiente.
4. **`GET /api/admin/panel`**: solo para el administrador; devuelve las últimas 12 semanas, con el umbral de «menos de 3» aplicado en el servidor.
5. **Pantalla «Panel»** en «Administrar La capilla»: cuatro cifras grandes de la semana, una gráfica sencilla de 12 semanas y un enlace al panel de GoatCounter para el uso de la app.
6. **Exportar a CSV**, si algún día se quiere en una hoja de cálculo, desde la misma pantalla.

**Coste:** 2 o 3 sesiones, con sus pruebas. El resumen y los contadores son lo urgente (1 sesión), porque el histórico solo empieza a contar desde que existen; el panel puede llegar después.

## 7. Encaje legal (criterio, no análisis jurídico)

- Los totales sin identificadores, con umbral mínimo, se acercan a datos anónimos, que quedan fuera del RGPD. Con un grupo tan pequeño, el riesgo de reidentificación no es nulo: por eso el umbral y el periodo semanal.
- El texto legal dice que los datos se usan «solo para que La capilla funcione». Conviene añadir una frase: «También contamos totales sin nombres (cuántas peticiones o velas hay cada semana) para saber si La capilla ayuda».
- La página de privacidad ya nombra GoatCounter desde la v59.
- **Conviene que el jurista lo vea con el resto del texto legal pendiente.**

## 8. Riesgos

- **Convertir la oración en números.** Un panel puede empujar a buscar «más velas». Por eso no hay objetivos, comparaciones entre personas ni avisos de «esta semana ha bajado».
- **Cifras pequeñas.** Con 20 personas, los cambios de una semana a otra son ruido; el panel mira tendencias de varias semanas.
- **GoatCounter cuenta visitas, no personas.** Sin cookies no se puede saber cuántas personas distintas usan la app, y es una renuncia deliberada.

## 9. Decisiones de Juan (16 dic 2026)

1. **Aprobado:** nunca datos por persona y umbral de «menos de 3».
2. **Comparaciones** con el periodo anterior, con el mismo periodo del año anterior o con otro que elija. Sustituye a lo dicho en el apartado 8 sobre no comparar. Se presentan de forma neutra: la cifra de antes y la diferencia, sin colores de «bien» o «mal» ni flechas de alarma; el porcentaje solo cuando la cifra de antes es 10 o más (con números pequeños, pasar de 1 a 2 sería «+100 %» y no diría nada).
3. **Periodos a elegir:** semana, mes, trimestre, año o unas fechas concretas.
4. **Exportar a PDF** el panel tal como se está viendo, con el periodo y la comparación elegidos.

## 10. Cómo cambia el diseño con esas decisiones

- **Se guardan totales por día**, no por semana, para que cualquier mes, trimestre o rango de fechas se pueda sumar exacto. Siguen sin llevar ningún identificador. **El panel nunca muestra menos de 7 días**: un rango más corto no se puede elegir, porque una cifra de un día podría delatar quién hizo algo.
- **«Personas que han acompañado»** no se puede sumar día a día (la misma persona contaría varias veces). Se calcula al cerrar cada semana, mes, trimestre y año naturales y se guarda solo el número. En un rango de fechas a medida esa cifra no aparece.
- **Lo que depende del periodo entero** (peticiones con al menos una vela, horas hasta la primera vela, miembros) también se calcula al cerrar cada periodo natural, con una tarea programada del servidor cada madrugada.
- **El histórico empieza el día que se construya.** Las comparaciones con el año anterior solo tendrán datos a partir del mismo mes de 2027; hasta entonces el panel dice «sin datos de entonces».
- **Exportar a PDF** usa la impresión del móvil («Guardar como PDF» en iPhone y Android), con una versión para papel de la pantalla: cabecera con periodo y comparación, fecha de la exportación y sin botones. No necesita bibliotecas nuevas. Hay que probarlo en un iPhone real con la app instalada.
- **El uso de la app** (leer, Orar, Rosario) está en GoatCounter. Para traerlo al panel con los mismos periodos y comparaciones hace falta su clave de acceso, guardada como secreto en Cloudflare. Primera versión: enlace al panel de GoatCounter; segunda: integrado.

**Coste revisado:** captura de totales diarios y cierres de periodo, 1 sesión (lo urgente); panel con periodos, comparaciones y PDF, 2 sesiones; uso de GoatCounter integrado, 1 sesión.

## 11. Revisión del panel (25 dic 2026)

**Fase 1, que diga la verdad (aprobada por Juan):**

- Un periodo en curso se compara con **los mismos días** del otro periodo («hasta el 20 de noviembre»), no con el otro entero. Con menos de 7 días no se compara.
- Si alguno de los dos periodos empezó antes de que hubiera datos, se enseña la cifra pero **no la diferencia**.
- La gráfica no pinta semanas anteriores a los datos ni semanas que no han llegado, y dice si la última está sin terminar.
- Horas y días, con un decimal como mucho (también en el PDF y en la hoja de cálculo).
- Se cuentan «convocar un Rosario viviente» y «activar los avisos», que se perdían por no estar en la lista de `js/uso.js`. Una prueba comprueba ahora que no vuelva a pasar.

**Fase 2, tres preguntas (boceto aprobado por Juan el 25 dic):**

- **¿Se acompaña a quien pide?**, **¿Está viva La capilla?** y **¿Cómo está la familia?** Lo demás, velas incluidas, en «Ver más detalle». Los filtros se recogen tras «Cambiar».
- **48 horas de margen** antes de contar una petición como «sin vela»; las recientes se dicen aparte. Por eso un periodo se cierra dos días después de terminar, y las velas se miran hasta 48 horas después del periodo. Lo que se cerró antes de este cambio se queda como estaba.
- **Rosarios vivientes y novenas por una intención**, aparte de las peticiones (`rosarios` y `novenas` en `resumen_dia`; también siguen dentro de `peticiones`, que es el total pedido). Los anteriores se recuperan en la migración 0013, salvo los ya retirados.
- «Han acompañado» pasa a decir **«han pedido, dado gracias o acompañado»**, que es lo que siempre ha contado.
- «Menos de 3» también en «sin nombre» y «retiradas».

**Descartado:** objetivos, semáforos y alertas de «ha bajado»; medir «Un rato por todos».
