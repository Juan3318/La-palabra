# Quitar una novena o un Rosario viviente (T75)

Estado: boceto aprobado por Juan (A100, 29 dic 2026). Los tres añadidos del final esperan su respuesta (A101). Sin programar.

## Lo acordado (A100)

- Quien propuso la novena o el Rosario viviente puede quitarlo, también si lo ofreció por lo que pide otra persona.
- Abajo del todo, solo para esa persona: «Ver la petición» y «Quitar esta novena». Se pregunta antes de quitar.
- La petición sigue, con sus velas, y la app deja a la persona en ella.
- A quienes se han unido les llega un aviso, sin nombre ni motivo. Si se retira la petición entera, también.

## Lo que han visto Sesento, Tormento y Fidelio

Falta que lo miren Ventio, Nuevo y Paz, y que Experiencio lo compruebe.

| Qué | Quién | Qué hacemos |
|---|---|---|
| El aviso no dice qué novena es: con dos, no se sabe cuál | Sesento | Nombrarla (A101) |
| Si la petición es de otro y esa persona no se unió, no se entera | Tormento | Avisarla siempre (A101) |
| Quien va por el día 5 no puede terminarla | Fidelio | Que pueda, a solas (A101) |
| Un misterio ya rezado desaparece de «Rosarios ya rezados» | Fidelio | Cerrar el Rosario, no borrarlo (A101) |
| «Tu petición» no es verdad si es de otra persona | Los tres | Decir «La petición» |
| Si se retira la petición, el aviso no puede decir que sigue | Los tres | El aviso acaba antes de esa frase |
| «Cancelar» se confunde con cancelar la novena | Sesento | «No, dejarla» y «Quitarla» |
| Los dos botones de abajo están muy juntos | Sesento | Uno debajo del otro, a todo lo ancho |

## Cómo está hoy el código

- `worker/novenas.js` no tiene ruta para quitar la novena. `proponer` solo une a quien la propone, no a quien escribió la petición.
- `novenas` y `rosarios` cuelgan de la petición: al borrar esta, desaparecen con ellas las intenciones y lo rezado.
- El modelo a seguir es el Rosario a una hora: `quitar` y `alQuitar` en `worker/horas.js`, y la retirada en `worker/peticiones.js`.

## Propuesta técnica, si Juan aprueba la A101

- Novena: una marca de quitada (fecha) en lugar de borrar la fila. Desde entonces solo la ven quienes se unieron, hasta el último día, y cada uno solo su propia intención.
- `ya-hay` y el tope de dos abiertas no cuentan las quitadas. Ojo: la clave es `int-<petición>`, única; para proponer otra por la misma petición hace falta otra clave.
- Rosario viviente: con algún misterio rezado, se cierra; sin ninguno, se borra. El cierre no debe mandar el aviso normal de «Rosario completo».
- Si se retira la petición entera, su texto se borra como hoy, y nada de lo que quede puede enseñarlo. Por decidir al construir: si la novena sobrevive sin petición o si los textos se abren desde el móvil.
- Un solo aviso por persona, aunque haya pedido oración y también se haya unido.
- Hace falta una migración nueva: la miran Versiono, Privadio y Segurio.

## Pruebas

- Solo puede quitarla quien la propuso; los demás reciben 404 y no ven el botón.
- Avisos: a los unidos y a quien pidió, uno por persona, nunca a quien la quita; sin nombre ni motivo.
- La petición y sus velas siguen. Retirada la petición, su texto no aparece en ningún sitio.
- Quien se unió reza el día que toca después de quitada, y no ve intenciones ajenas.
- En claro y de noche, a 360 px y con la letra al máximo.

![Boceto de los añadidos](img/boceto-quitar-novena-2.jpg)
