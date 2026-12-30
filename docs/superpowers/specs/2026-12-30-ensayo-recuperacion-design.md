# Ensayar la recuperación de la copia (T36)

**Estado:** propuesta del 30 de diciembre de 2026. Espera a que Juan elija cómo hacer el ensayo en Cloudflare. No hay nada construido.

## Lo que ya se ha comprobado (30 dic 2026)

En un ordenador de pruebas, con personas y textos inventados (40 personas, 300 peticiones, 2.400 velas), con la app de la versión 157 y el programa de recuperación de verdad (`recuperar/`), siguiendo los pasos del README:

| Prueba | Resultado |
|---|---|
| Hacer la copia y recuperarla en una base vacía | Igual en las tres tablas con datos: personas, peticiones y velas |
| Leer una petición recuperada | Se lee bien |
| Base de origen | No cambia |
| Sin la clave del programa | No contesta (404) |
| Con otra `TEXTO_CLAVE` | No abre la copia y no cambia nada |
| Base nueva sin tablas | **Falla.** El README no decía que hay que crear antes las tablas: ya lo dice |

## Lo que solo se sabrá en Cloudflare

- Que la copia **de verdad** se abre con la clave que Juan tiene en su gestor de contraseñas (T88).
- Que la recuperación cabe en el tiempo de proceso gratuito de Cloudflare.

Desde las sesiones de Claude no se llega a Cloudflare, y `TEXTO_CLAVE` solo la tiene Juan.

## Propuesta: dos pasos en GitHub y la clave, puesta por Juan

Un flujo manual, «Ensayar la recuperación», que solo se lanza a mano:

1. **Preparar.** Crea la base `la-palabra-ensayo` en la Unión Europea, con sus tablas y vacía, y despliega `la-palabra-recuperar` apuntando a ella, sin claves.
2. **Juan** pega `TEXTO_CLAVE` en ese programa, en Cloudflare, desde su gestor de contraseñas. No pasa por GitHub ni por Claude.
3. **Ensayar.** Crea la clave de un solo uso, recupera la última copia, compara y borra siempre el programa y la base, también si algo falla.

Condiciones:

- **La base de verdad no se conecta** al programa del ensayo. Si el identificador es el de `la-palabra`, el flujo se para. Tampoco sigue si la base de destino tiene ya alguna persona.
- **El registro solo dice sí o no**: se abre, las cifras cuadran, los textos se leen. Ni cifras, ni nombres, ni textos.
- **La base de copias** solo se lee: en el ensayo se salta `llevarBorrados`, que borra allí las anotaciones de más de 28 días.
- La comparación descuenta lo que se borró a propósito después de la copia.
- Antes de darlo por hecho se comprueba que el programa y la base ya no existen.

Hace falta que el fichero esté en `main`, así que entra con una versión y con el permiso de Juan. Lo miran Versiono, Segurio y Privadio.

## Lo que ha pedido Privadio (30 dic 2026)

Nada que lo impida, si se construye con estas condiciones:

- **Configuración propia** para el ensayo; no se reutiliza `recuperar/wrangler.jsonc`, que apunta a la base de verdad.
- El registro no enseña la respuesta del programa (lleva fecha y cifras) ni la clave de un solo uso. Los textos se comprueban dentro del programa, que contesta sí o no.
- **Caducidad:** si a la hora no se ha hecho el paso 3, el programa y la base se borran solos. Si no se puede, se avisa a Juan.
- Las bajas se llevan a la base de copias cada hora (minuto 3): se ensaya justo después, para que nadie que acabe de darse de baja aparezca.
- Confirmar si Cloudflare conserva algo de una base borrada.

Página de privacidad: a su juicio encaja, pero propone añadir «A veces comprobamos que la copia se puede recuperar, en una base temporal que se borra al terminar». Pregunta para el jurista (T25): «¿Basta la información actual para este ensayo con datos religiosos, o hay que avisar antes?»

## Alternativas

- **Hacerlo juntos en el ordenador de Juan**, sin tocar el proyecto. Exige instalar programas y dar acceso a su Cloudflare, y no queda preparado para otra vez.
- **Darse por satisfechos con la prueba de datos inventados.** No comprueba la clave de Juan, que es lo que más importa.
