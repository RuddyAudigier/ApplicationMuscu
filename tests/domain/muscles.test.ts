import { describe, expect, it } from 'vitest';
import { BODY_SLUGS, MUSCLE_CATALOG, bodySlugsFor, muscleKey, muscleKeys, normalizeMuscleGroups } from '@/domain/muscles';

describe('catalog', () => {
  it('has 15 entries, each resolving to a distinct key', () => {
    expect(MUSCLE_CATALOG).toHaveLength(15);
    for (const m of MUSCLE_CATALOG) expect(muscleKey(m)).not.toBeNull();
    expect(new Set(MUSCLE_CATALOG.map((m) => muscleKey(m))).size).toBe(15);
  });

  it('uses display names with accents, not aliases', () => {
    expect(MUSCLE_CATALOG).toContain('Pectoraux');
    expect(MUSCLE_CATALOG).toContain('Trapèzes');
    expect(MUSCLE_CATALOG).toContain('Ischio-jambiers');
    expect(MUSCLE_CATALOG).not.toContain('Pecs');
    expect(MUSCLE_CATALOG).not.toContain('Trapeze');
  });
});

describe('normalizeMuscleGroups', () => {
  it('trims, dedupes keeping first casing, ignores non strings', () => {
    expect(normalizeMuscleGroups([' Pecs', 'pecs', 3, '', 'Épaules', 'ÉPAULES'])).toEqual(['Pecs', 'Épaules']);
    expect(normalizeMuscleGroups('x')).toEqual([]);
  });
});

describe('muscleKey', () => {
  it('resolves aliases', () => {
    expect(muscleKey('Pectoraux')).toBe('pecs');
    expect(muscleKey('Épaules')).toBe('epaules');
    expect(muscleKey('Bas du dos')).toBe('bas du dos');
    expect(muscleKey('Grand dorsal')).toBe('grand dorsal');
    expect(muscleKey('Libre')).toBeNull();
    expect(muscleKeys('Psoas')).toEqual(['psoas']);
    expect(muscleKeys('dos lombaires')).toEqual(['grand dorsal', 'bas du dos']);
  });
});

describe('body slugs', () => {
  it('maps labels to slugs', () => {
    expect(bodySlugsFor(['Abdominaux'])).toEqual(['abs', 'obliques']);
    expect(bodySlugsFor(['Pectoraux', 'Pecs', 'Psoas', 'Libre'])).toEqual(['chest']);
    expect(bodySlugsFor(['Abducteurs'])).toEqual(['adductors']);
    expect(BODY_SLUGS['pecs']).toEqual(['chest']);
    expect(BODY_SLUGS['psoas']).toBeUndefined();
  });
});
