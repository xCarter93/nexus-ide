import { describe, it, expect } from 'vitest';
import { computeIsolateBounds, getNextLinearPosition } from '../isolate-bounds';

// Minimal node shape for testing
const makeNode = (
  id: string,
  x: number,
  y: number,
  measuredW: number,
  measuredH: number,
  parentId?: string
) => ({
  id,
  position: { x, y },
  measured: { width: measuredW, height: measuredH },
  parentId,
  data: {},
});

describe('computeIsolateBounds', () => {
  it('returns minimum size for empty children array', () => {
    expect(computeIsolateBounds([])).toEqual({ width: 260, height: 160 });
  });

  it('computes bounds for single child with 24px padding', () => {
    const children = [makeNode('c1', 24, 30, 200, 80)];
    const result = computeIsolateBounds(children);
    // x: 24+200+24=248 -> min 260 applies; y: 30+80+24=134 -> min 160 applies
    expect(result).toEqual({ width: 260, height: 160 });
  });

  it('computes bounds for two children in linear layout', () => {
    const children = [
      makeNode('c1', 24, 30, 200, 80),
      makeNode('c2', 248, 30, 200, 80),
    ];
    const result = computeIsolateBounds(children);
    // x: 248+200+24=472; y: 30+80+24=134 -> min 160
    expect(result).toEqual({ width: 472, height: 160 });
  });

  it('expands for child moved far right and down', () => {
    const children = [makeNode('c1', 500, 200, 200, 80)];
    const result = computeIsolateBounds(children);
    // x: 500+200+24=724; y: 200+80+24=304
    expect(result).toEqual({ width: 724, height: 304 });
  });

  it('uses fallback dimensions when measured is undefined', () => {
    const child = { id: 'c1', position: { x: 24, y: 30 }, data: {} };
    const result = computeIsolateBounds([child as any]);
    // fallback 200x80: 24+200+24=248 -> min 260; 30+80+24=134 -> min 160
    expect(result).toEqual({ width: 260, height: 160 });
  });
});

describe('getNextLinearPosition', () => {
  it('returns first position for empty children', () => {
    expect(getNextLinearPosition([])).toEqual({ x: 24, y: 30 });
  });

  it('places next node to the right of single child', () => {
    const children = [makeNode('c1', 24, 30, 200, 80)];
    // 24+200+24=248
    expect(getNextLinearPosition(children)).toEqual({ x: 248, y: 30 });
  });

  it('places next node to the right of rightmost child', () => {
    const children = [
      makeNode('c1', 24, 30, 200, 80),
      makeNode('c2', 248, 30, 200, 80),
    ];
    // 248+200+24=472
    expect(getNextLinearPosition(children)).toEqual({ x: 472, y: 30 });
  });
});
