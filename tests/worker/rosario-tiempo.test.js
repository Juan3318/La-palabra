// Rosario viviente: plazos en los que la noche no cuenta (solo corre de 8:00 a 22:00 de Madrid).
import { describe, expect, it } from 'vitest';
import { sumarHorasDeDia, horasDeDiaEntre, cierreDeFecha, plazoDe, instanteMadrid } from '../../worker/rosario-tiempo.js';

const m = instanteMadrid;
const iso = d => d.toISOString();

describe('tiempo de día', () => {
  it('suma solo las horas de 8:00 a 22:00', () => {
    expect(iso(sumarHorasDeDia(m('2027-01-11T10:00'), 24))).toBe(iso(m('2027-01-12T20:00')));
    expect(iso(sumarHorasDeDia(m('2027-01-11T23:00'), 24))).toBe(iso(m('2027-01-13T18:00')));
    expect(iso(sumarHorasDeDia(m('2027-01-11T05:00'), 2))).toBe(iso(m('2027-01-11T10:00')));
    expect(iso(sumarHorasDeDia(m('2027-01-11T21:00'), 1))).toBe(iso(m('2027-01-11T22:00')));
    expect(iso(sumarHorasDeDia(m('2027-01-11T21:30'), 1))).toBe(iso(m('2027-01-12T08:30')));
  });

  it('el cambio de hora no gana ni pierde una hora', () => {
    expect(iso(sumarHorasDeDia(m('2027-03-27T20:00'), 4))).toBe(iso(m('2027-03-28T10:00')));
    expect(iso(sumarHorasDeDia(m('2027-10-30T20:00'), 4))).toBe(iso(m('2027-10-31T10:00')));
    expect(m('2027-03-28T10:00').getTime() - m('2027-03-27T20:00').getTime()).toBe(13 * 36e5);   // la noche tiene una hora menos
  });

  it('cuenta las horas de día entre dos instantes', () => {
    expect(horasDeDiaEntre(m('2027-01-11T10:00'), m('2027-01-12T20:00'))).toBe(24);
    expect(horasDeDiaEntre(m('2027-03-27T20:00'), m('2027-03-28T10:00'))).toBe(4);
  });

  it('el cierre de una fecha es a las 22:00 de Madrid', () => {
    expect(iso(cierreDeFecha('2027-01-13'))).toBe(iso(m('2027-01-13T22:00')));
    expect(iso(cierreDeFecha('2027-07-13'))).toBe('2027-07-13T20:00:00.000Z');
  });

  it('el plazo da el cierre y la mitad, y rechaza lo que no vale', () => {
    const ahora = m('2027-01-11T10:00');
    expect(plazoDe({ horas: 24 }, ahora)).toEqual({ cierre: m('2027-01-12T20:00'), libera: m('2027-01-11T22:00') });
    const f = plazoDe({ fecha: '2027-01-13' }, ahora);
    expect(iso(f.cierre)).toBe(iso(m('2027-01-13T22:00')));
    expect(iso(f.libera)).toBe(iso(sumarHorasDeDia(ahora, horasDeDiaEntre(ahora, f.cierre) / 2)));
    expect(plazoDe({ fecha: '2027-02-10' }, ahora)).not.toBeNull();   // a 30 días
    for (const malo of [{ horas: 48 }, { fecha: '2027-01-11' }, { fecha: '2027-02-11' }, { fecha: '2027-02-30' }, {}, null, { horas: 24, fecha: '2027-01-13' }])
      expect(plazoDe(malo, ahora)).toBeNull();
  });
});
