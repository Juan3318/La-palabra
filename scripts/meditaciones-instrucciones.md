# Cómo escribir las meditaciones de «Orar»

Instrucciones para el agente que prepara cada mes `data/meditaciones/AAAA-MM.json`.
Las meditaciones **no se publican hasta que Juan las lee y las aprueba** en el panel (28 dic 2026). La IA prepara; una persona responde de lo que se reza.

## De dónde salen

1. Saca las lecturas del mes con el mismo lector de la app:
   `node scripts/lecturas-mes.js AAAA-MM > /tmp/lecturas.json`
2. Escribe una meditación por cada día del mes que tenga lecturas, **a partir del Evangelio de ese día**
   (si un día tiene varias misas, la primera). Lee el Evangelio entero antes de escribir.
3. Si el fichero del mes ya existe, **no reescribas los días que ya están**: añade solo los que faltan.

## Formato (igual que `data/meditaciones/2026-12.json`)

```json
"AAAA-MM-DD": {
  "frase": "frase literal del Evangelio del día, tal como viene en el PDF (2 a 25 palabras)",
  "cita": "Libro capítulo, versículo  (p. ej. «Marcos 1, 3»)",
  "meditacion": ["5 párrafos de 25 a 70 palabras: 2 min usa el 1.º, 5 min los tres primeros, 10 min todos"],
  "pregunta": "¿Una pregunta breve para llevar durante el día?",
  "temas": {
    "trabajo": "…", "estudios": "…", "salud": "…", "familia": "…", "amigos": "…",
    "decision": "…", "preocupa": "…", "gracias": "…", "duelo": "…"
  },
  "oracion": "Oración final breve, en segunda persona, que termina en «Amén.»",
  "noche": "¿Pregunta para cerrar el día, que retoma la de la mañana?"
}
```

Cada texto de `temas` (20 a 60 palabras) une el Evangelio del día con esa preocupación:
trabajo, estudios (pensando también en niños y jóvenes), salud, familia, amigos, una decisión, algo que preocupa, dar gracias,
y alguien que ya no está (duelo).

## Tono

- Español de España, sencillo y cálido, en segunda persona («tú»). Frases cortas.
- Fiel al Evangelio del día y a la doctrina de la Iglesia católica. Nada de opiniones políticas ni polémicas.
- Que ayude a rezar, no que sermonee: invita, no riñe. Sin «debes» ni «tienes que».
- La pregunta de la noche (`noche`) ayuda a descansar en Dios, no a examinarse (Juan, 29 dic 2026, A95). No se contesta
  con sí o no, ni pregunta si se ha cumplido algo. Nada de «¿Has rezado hoy?»; mejor «¿Qué quieres contarle hoy a Dios antes de dormir?».
- El primer párrafo debe tener sentido por sí solo (es la meditación de 2 minutos).
- Usa el tiempo litúrgico (Adviento, Navidad, Cuaresma, Pascua) y las fiestas cuando corresponda.
- No inventes datos históricos ni citas. Si citas el Evangelio, que sea literal.

## Cuidado especial

- **Salud** y **duelo**: nunca prometas curaciones ni digas que el sufrimiento es un castigo o una prueba enviada.
  Acompaña, consuela y, cuando encaje, anima a apoyarse en otros (sacerdote, médico, amigos).
- **Preocupa**: no minimices la preocupación. Invita a ponerla en manos de Dios y a hacer lo que esté en tu mano.
- Nada de consejos médicos, legales o económicos.

## Reglas nuevas, por la encíclica «Magnifica humanitas» (Juan, A132, 31 dic 2026)

Los textos de salud y duelo se siguen preparando con IA cada día, pero con estas reglas. Valen para toda la meditación
y para todos los `temas`, en lo que se escriba desde ahora:

1. **No afirmes qué siente la persona ni dónde está su difunto.** Nada de «sé que te duele» ni «ya goza del descanso eterno».
   La esperanza se dice como esperanza y como oración: «confiamos a Dios a quien echas de menos».
2. **No presentes la enfermedad, la vejez o el cansancio como algo que superar.** El límite no es un defecto.
3. **Lleva al Evangelio y deja una pregunta abierta**, no una conclusión cerrada.
4. **Una vez por semana, un gesto con alguien de verdad**: comer juntos, visitar, llamar. Va dentro de la meditación, como invitación,
   nunca como tarea.

## Antes de publicar

`npx playwright test` debe pasar. La prueba «meditaciones de AAAA-MM.json» comprueba que estén todos
los campos y que la longitud sea la adecuada. Si no pasa, corrige y vuelve a probar; no publiques un mes a medias.
