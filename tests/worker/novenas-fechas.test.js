// Novenas: fechas del calendario (todas son los 9 días antes de su fiesta).
import { describe, expect, it } from 'vitest';
import { novenasDelAño, novenasDeHoy } from '../../worker/novenas-fechas.js';

const de = (año, id) => novenasDelAño(año).find(n => n.id === id);

describe('fechas de las novenas', () => {
  it('las fijas', () => {
    expect(de(2026, 'navidad')).toMatchObject({ desde: '2026-12-16', hasta: '2026-12-24', fiesta: '2026-12-25' });
    expect(de(2026, 'inmaculada')).toMatchObject({ desde: '2026-11-29', hasta: '2026-12-07' });
    expect(de(2027, 'san-jose')).toMatchObject({ desde: '2027-03-10', hasta: '2027-03-18', fiesta: '2027-03-19' });
    expect(de(2027, 'medjugorje')).toMatchObject({ desde: '2027-06-16', hasta: '2027-06-24' });
    expect(de(2027, 'carmen')).toMatchObject({ desde: '2027-07-07', hasta: '2027-07-15' });
    expect(de(2027, 'asuncion')).toMatchObject({ desde: '2027-08-06', hasta: '2027-08-14' });
  });
  it('las que dependen de la Pascua (2027: Pascua el 28 de marzo)', () => {
    expect(de(2027, 'misericordia')).toMatchObject({ desde: '2027-03-26', hasta: '2027-04-03', fiesta: '2027-04-04' });
    expect(de(2027, 'espiritu-santo')).toMatchObject({ desde: '2027-05-07', hasta: '2027-05-15', fiesta: '2027-05-16' });
    expect(de(2027, 'sagrado-corazon')).toMatchObject({ desde: '2027-05-26', hasta: '2027-06-03', fiesta: '2027-06-04' });
  });
  it('San José en Semana Santa se adelanta al sábado anterior al Domingo de Ramos (2035)', () => {
    expect(de(2035, 'san-jose')).toMatchObject({ desde: '2035-03-08', hasta: '2035-03-16', fiesta: '2035-03-17' });
    expect(de(2036, 'san-jose').fiesta).toBe('2036-03-19');
  });
  it('nueve novenas por año, ordenadas, cada una de nueve días', () => {
    for (let y = 2026; y <= 2050; y++) {
      const l = novenasDelAño(y);
      expect(l.length).toBe(9);
      expect([...l].sort((a, b) => a.desde.localeCompare(b.desde))).toEqual(l);
      for (const n of l) expect((Date.parse(n.hasta) - Date.parse(n.desde)) / 864e5).toBe(8);
    }
  });
  it('de hoy: víspera (día 0), días 1 a 9 y nada fuera', () => {
    expect(novenasDeHoy('2026-12-15')).toEqual([expect.objectContaining({ id: 'navidad', dia: 0 })]);
    expect(novenasDeHoy('2026-12-18')).toEqual([expect.objectContaining({ id: 'navidad', dia: 3 })]);
    expect(novenasDeHoy('2026-12-24')[0].dia).toBe(9);
    expect(novenasDeHoy('2026-12-25')).toEqual([]);
    expect(novenasDeHoy('2026-10-01')).toEqual([]);
    expect(novenasDeHoy('2026-11-28')).toEqual([expect.objectContaining({ id: 'inmaculada', dia: 0 })]);
  });
  it('dos novenas a la vez: Sagrado Corazón y Medjugorje en 2038 (Pascua el 25 de abril)', () => {
    expect(novenasDeHoy('2038-06-24').map(n => n.id).sort()).toEqual(['medjugorje', 'sagrado-corazon']);
  });
});
