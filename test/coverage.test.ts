import { describe, it, expect } from 'vitest';
import {
  parseLcov,
  coverageForRange,
  lcovCoverageForSource,
  lcovDiagnostics,
  sourceToNamespace,
} from '../src/coverage.js';

const SAMPLE_LCOV = [
  'TN:',
  'SF:src/foo/bar.ts',
  'DA:1,1',
  'DA:2,0',
  'DA:3,5',
  'end_of_record',
  'SF:/abs/path/to/project/src/baz.ts',
  'DA:10,1',
  'DA:11,1',
  'end_of_record',
].join('\n');

describe('parseLcov', () => {
  it('parses SF and DA lines into per-file coverage maps', () => {
    const data = parseLcov(SAMPLE_LCOV);
    expect(Array.from(data.keys())).toEqual([
      'src/foo/bar.ts',
      '/abs/path/to/project/src/baz.ts',
    ]);
    const bar = data.get('src/foo/bar.ts')!;
    expect(bar.get(1)).toEqual({ covered: 1, total: 1 });
    expect(bar.get(2)).toEqual({ covered: 0, total: 1 });
    expect(bar.get(3)).toEqual({ covered: 1, total: 1 });
  });

  it('finalizes the last record without end_of_record', () => {
    const data = parseLcov('SF:src/x.ts\nDA:1,1\n');
    expect(data.get('src/x.ts')!.get(1)).toEqual({ covered: 1, total: 1 });
  });
});

describe('coverageForRange', () => {
  it('returns null when no line coverage map', () => {
    expect(coverageForRange(null, 1, 5)).toBeNull();
  });

  it('returns 0 when no covered forms in range', () => {
    const map = new Map([
      [1, { covered: 0, total: 1 }],
      [2, { covered: 0, total: 1 }],
    ]);
    expect(coverageForRange(map, 1, 2)).toBe(0);
  });

  it('returns percentage for partial coverage', () => {
    const map = new Map([
      [1, { covered: 1, total: 1 }],
      [2, { covered: 0, total: 1 }],
      [3, { covered: 1, total: 1 }],
      [4, { covered: 1, total: 1 }],
    ]);
    expect(coverageForRange(map, 1, 4)).toBe(75);
  });

  it('returns 0 when range has no recorded lines', () => {
    const map = new Map([[1, { covered: 1, total: 1 }]]);
    expect(coverageForRange(map, 100, 200)).toBe(0);
  });
});

describe('lcovCoverageForSource', () => {
  it('returns null for null lcov data', () => {
    expect(lcovCoverageForSource(null, 'src/foo.ts')).toBeNull();
  });

  it('matches direct relative path', () => {
    const data = parseLcov(SAMPLE_LCOV);
    const cov = lcovCoverageForSource(data, 'src/foo/bar.ts');
    expect(cov).not.toBeNull();
    expect(cov!.get(1)).toEqual({ covered: 1, total: 1 });
  });

  it('matches by suffix when LCOV uses absolute paths', () => {
    const data = parseLcov(SAMPLE_LCOV);
    const cov = lcovCoverageForSource(data, 'src/baz.ts');
    expect(cov).not.toBeNull();
    expect(cov!.get(10)).toEqual({ covered: 1, total: 1 });
  });
});

describe('lcovDiagnostics', () => {
  it('reports candidates and SF count', () => {
    const data = parseLcov(SAMPLE_LCOV);
    const diag = lcovDiagnostics(data, 'src/missing.ts')!;
    expect(diag.sfCount).toBe(2);
    expect(diag.sourceCandidates).toContain('src/missing.ts');
  });
});

describe('sourceToNamespace', () => {
  it('strips src prefix and extension, converts slashes to dots', () => {
    expect(sourceToNamespace('src/foo/bar.ts')).toBe('foo.bar');
    expect(sourceToNamespace('src/foo/bar.tsx')).toBe('foo.bar');
    expect(sourceToNamespace('src/foo.js')).toBe('foo');
  });

  it('handles non-src roots', () => {
    expect(sourceToNamespace('lib/foo/bar.ts', 'lib')).toBe('foo.bar');
  });
});
