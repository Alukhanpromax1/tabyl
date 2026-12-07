import { describe, expect, it } from 'vitest';
import {
  RINGS,
  destination,
  distanceM,
  inSector,
  nextSector,
  rankWater,
  sectorOf,
  sectorPolygon,
  sectorPriority,
  type WaterFeature,
} from './index';

const C = { lat: 42.3417, lng: 69.5901 };

describe('rings', () => {
  it('has the research radii 0.4 / 0.9 / 2.3 km with 25 / 50 / 75 %', () => {
    expect(RINGS.map((r) => r.radiusM)).toEqual([400, 900, 2300]);
    expect(RINGS.map((r) => r.percent)).toEqual([25, 50, 75]);
  });
});

describe('distance & destination', () => {
  it('round-trips a point 900 m away within 1 m', () => {
    for (const b of [0, 45, 133, 270, 359]) {
      const p = destination(C, 900, b);
      expect(Math.abs(distanceM(C, p) - 900)).toBeLessThan(1);
    }
  });
  it('one degree of latitude is ~111 km', () => {
    expect(distanceM({ lat: 42, lng: 69 }, { lat: 43, lng: 69 }) / 1000).toBeCloseTo(111.2, 0);
  });
});

describe('sectors', () => {
  it('splits the 0.9 km ring into 6 sectors of 60°, clockwise from north', () => {
    expect(sectorOf(C, destination(C, 500, 10))).toBe(0);
    expect(sectorOf(C, destination(C, 500, 70))).toBe(1);
    expect(sectorOf(C, destination(C, 500, 179))).toBe(2);
    expect(sectorOf(C, destination(C, 500, 200))).toBe(3);
    expect(sectorOf(C, destination(C, 500, 250))).toBe(4);
    expect(sectorOf(C, destination(C, 500, 350))).toBe(5);
  });
  it('every point of the disk is in exactly one sector', () => {
    for (let b = 0; b < 360; b += 7) {
      const p = destination(C, 600, b);
      const hits = [0, 1, 2, 3, 4, 5].filter((i) => inSector(C, p, i));
      expect(hits).toHaveLength(1);
    }
    expect([0, 1, 2, 3, 4, 5].some((i) => inSector(C, destination(C, 1200, 30), i))).toBe(false);
  });
  it('sector polygons are closed wedges on the 0.9 km radius', () => {
    const poly = sectorPolygon(C, 2);
    expect(poly[0]).toEqual(C);
    expect(poly[poly.length - 1]).toEqual(C);
    expect(Math.abs(distanceM(C, poly[1]) - 900)).toBeLessThan(1);
  });
});

describe('nearest water ranking', () => {
  const fountain: WaterFeature = { id: 'f', kind: 'fountain', name: 'Фонтан', points: [destination(C, 300, 90)] };
  const canal: WaterFeature = {
    id: 'c',
    kind: 'canal',
    name: null,
    points: [destination(C, 1500, 180), destination(C, 700, 200), destination(C, 2000, 220)],
  };
  const far: WaterFeature = { id: 'x', kind: 'pond', name: 'Алыс', points: [destination(C, 5000, 0)] };

  it('sorts by nearest vertex, flags the first, drops features beyond 2.3 km', () => {
    const r = rankWater(C, [canal, far, fountain]);
    expect(r.map((w) => w.id)).toEqual(['f', 'c']);
    expect(r[0].first).toBe(true);
    expect(r[1].first).toBe(false);
    expect(r[1].distanceM).toBeGreaterThan(690);
    expect(r[1].distanceM).toBeLessThan(710);
    expect(r[0].sector).toBe(1);
  });
  it('returns an empty list when nothing is near', () => {
    expect(rankWater(C, [far])).toEqual([]);
  });
  it('gives water sectors to helpers first, then round-robin', () => {
    const r = rankWater(C, [fountain, canal]);
    const prio = sectorPriority(r);
    expect(prio.slice(0, 2)).toEqual([1, 3]);
    expect(prio).toHaveLength(6);
    expect(nextSector([], prio)).toBe(1);
    expect(nextSector([1], prio)).toBe(3);
    expect(nextSector([0, 1, 2, 3, 4, 5], prio)).toBe(prio[0]);
  });
});
