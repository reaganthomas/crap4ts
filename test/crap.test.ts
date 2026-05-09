import { describe, it, expect } from 'vitest';
import { crapScore, sortByCrap, formatReport, type CrapEntry } from '../src/crap.js';

describe('crapScore', () => {
  it('returns null for null coverage', () => {
    expect(crapScore(5, null)).toBeNull();
  });

  it('returns CC for fully covered code', () => {
    expect(crapScore(5, 100)).toBe(5);
  });

  it('applies CC^2 * (1 - cov)^3 + CC for partial coverage', () => {
    // CC=10, cov=50% => 100 * 0.5^3 + 10 = 100 * 0.125 + 10 = 22.5
    expect(crapScore(10, 50)).toBeCloseTo(22.5, 6);
  });

  it('returns CC^2 + CC for fully uncovered code', () => {
    expect(crapScore(4, 0)).toBe(16 + 4);
  });
});

describe('sortByCrap', () => {
  it('sorts numeric scores worst-first', () => {
    const entries: CrapEntry[] = [
      { name: 'a', namespace: 'x', complexity: 1, coverage: 100, crap: 1 },
      { name: 'b', namespace: 'x', complexity: 5, coverage: 0, crap: 130 },
      { name: 'c', namespace: 'x', complexity: 3, coverage: 50, crap: 6.375 },
    ];
    const sorted = sortByCrap(entries);
    expect(sorted.map((e) => e.name)).toEqual(['b', 'c', 'a']);
  });

  it('places null-CRAP entries last', () => {
    const entries: CrapEntry[] = [
      { name: 'a', namespace: 'x', complexity: 1, coverage: null, crap: null },
      { name: 'b', namespace: 'x', complexity: 5, coverage: 0, crap: 130 },
    ];
    expect(sortByCrap(entries).map((e) => e.name)).toEqual(['b', 'a']);
  });
});

describe('formatReport', () => {
  it('produces header, separator, rows, and trailing blank line', () => {
    const out = formatReport([
      { name: 'foo', namespace: 'my.ns', complexity: 12, coverage: 45, crap: 130.2 },
      { name: 'bar', namespace: 'my.ns', complexity: 1, coverage: 100, crap: 1 },
      { name: 'baz', namespace: 'my.ns', complexity: 2, coverage: null, crap: null },
    ]);
    const lines = out.split('\n');
    expect(lines[0]).toBe('CRAP Report');
    expect(lines[1]).toBe('===========');
    expect(lines[2]).toContain('Function');
    expect(lines[2]).toContain('Namespace');
    expect(lines[2]).toContain('CC');
    expect(lines[2]).toContain('Cov%');
    expect(lines[2]).toContain('CRAP');
    expect(lines[3]).toMatch(/^-+$/);
    const fooRow = lines.find((l) => l.startsWith('foo'))!;
    expect(fooRow).toContain('45.0%');
    expect(fooRow).toContain('130.2');
    const bazRow = lines.find((l) => l.startsWith('baz'))!;
    expect(bazRow).toContain('N/A');
    expect(lines[lines.length - 1]).toBe('');
  });
});
