import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  analyzeFile,
  buildEntries,
  filterSources,
  findSourceFiles,
} from '../src/core.js';
import { parseLcov } from '../src/coverage.js';

let tmp: string;

beforeEach(() => {
  tmp = mkdtempSync(path.join(tmpdir(), 'crap4ts-'));
});

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});

describe('findSourceFiles', () => {
  it('returns ts/tsx/js/jsx files but skips test, declaration, and ignored dirs', () => {
    mkdirSync(path.join(tmp, 'src/sub'), { recursive: true });
    mkdirSync(path.join(tmp, 'node_modules/pkg'), { recursive: true });
    mkdirSync(path.join(tmp, 'dist'), { recursive: true });
    writeFileSync(path.join(tmp, 'src/a.ts'), 'export const a = 1;');
    writeFileSync(path.join(tmp, 'src/sub/b.tsx'), 'export const b = 1;');
    writeFileSync(path.join(tmp, 'src/c.js'), 'module.exports = {};');
    writeFileSync(path.join(tmp, 'src/d.test.ts'), 'test("noop", () => {});');
    writeFileSync(path.join(tmp, 'src/types.d.ts'), 'export type T = string;');
    writeFileSync(path.join(tmp, 'node_modules/pkg/index.ts'), 'export {};');
    writeFileSync(path.join(tmp, 'dist/built.js'), '');

    const files = findSourceFiles(path.join(tmp, 'src')).map((f) =>
      path.relative(tmp, f).replace(/\\/g, '/'),
    );
    expect(files).toEqual([
      'src/a.ts',
      'src/c.js',
      'src/sub/b.tsx',
    ]);
  });
});

describe('filterSources', () => {
  it('returns all files when no filters', () => {
    expect(filterSources(['src/a.ts', 'src/b.ts'], [])).toEqual([
      'src/a.ts',
      'src/b.ts',
    ]);
  });

  it('filters by substring match', () => {
    expect(
      filterSources(['src/combat/x.ts', 'src/movement/y.ts', 'src/util/z.ts'], ['combat', 'movement']),
    ).toEqual(['src/combat/x.ts', 'src/movement/y.ts']);
  });
});

describe('buildEntries', () => {
  it('attaches coverage and CRAP score to each function', () => {
    const lineCov = new Map([
      [1, { covered: 1, total: 1 }],
      [2, { covered: 0, total: 1 }],
      [3, { covered: 1, total: 1 }],
    ]);
    const fns = [
      { name: 'foo', startLine: 1, endLine: 3, complexity: 4 },
    ];
    const entries = buildEntries(fns, lineCov, 'demo');
    expect(entries[0]!.coverage).toBeCloseTo(66.6666, 2);
    expect(entries[0]!.crap).not.toBeNull();
  });

  it('reports null coverage when no LCOV map is available', () => {
    const fns = [{ name: 'foo', startLine: 1, endLine: 3, complexity: 4 }];
    const entries = buildEntries(fns, null, 'demo');
    expect(entries[0]!.coverage).toBeNull();
    expect(entries[0]!.crap).toBeNull();
  });
});

describe('analyzeFile', () => {
  it('reads a source file, extracts functions, and returns entries', () => {
    mkdirSync(path.join(tmp, 'src'), { recursive: true });
    const filePath = path.join(tmp, 'src/sample.ts');
    writeFileSync(
      filePath,
      [
        'export function add(a: number, b: number) {',
        '  return a + b;',
        '}',
        '',
        'export function risky(x: number) {',
        '  if (x > 0) return 1;',
        '  if (x < 0) return -1;',
        '  return 0;',
        '}',
      ].join('\n'),
    );
    const lcovText = [
      `SF:${filePath}`,
      'DA:1,1',
      'DA:2,1',
      'DA:5,0',
      'DA:6,0',
      'DA:7,0',
      'DA:8,0',
      'end_of_record',
    ].join('\n');
    const lcov = parseLcov(lcovText);
    const entries = analyzeFile(filePath, lcov, path.join(tmp, 'src'));
    expect(entries.map((e) => e.name)).toEqual(['add', 'risky']);
    const add = entries.find((e) => e.name === 'add')!;
    const risky = entries.find((e) => e.name === 'risky')!;
    expect(add.complexity).toBe(1);
    expect(risky.complexity).toBe(3);
    expect(add.coverage).toBe(100);
    expect(risky.coverage).toBe(0);
    expect(risky.crap).toBe(3 * 3 * 1 + 3);
  });
});
