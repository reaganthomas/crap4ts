import { describe, it, expect } from 'vitest';
import { extractFunctions } from '../src/complexity.js';

const cc = (source: string): number => {
  const fns = extractFunctions(`function __wrap__() {\n${source}\n}\n`);
  const wrap = fns.find((f) => f.name === '__wrap__');
  expect(wrap).toBeDefined();
  return wrap!.complexity;
};

describe('cyclomatic complexity', () => {
  describe('base complexity', () => {
    it('returns 1 for an empty function', () => {
      expect(cc('')).toBe(1);
    });

    it('returns 1 for a function with no branches', () => {
      expect(cc('return x + 1;')).toBe(1);
    });
  });

  describe('if forms', () => {
    it('counts if as 1 decision point', () => {
      expect(cc('if (x) return 1; return 0;')).toBe(2);
    });

    it('counts each if/else if as a decision point', () => {
      expect(cc('if (x) {} else if (y) {} else {}')).toBe(3);
    });

    it('does not count else as a decision point', () => {
      expect(cc('if (x) {} else {}')).toBe(2);
    });
  });

  describe('ternary', () => {
    it('counts ?: as 1 decision point', () => {
      expect(cc('return x ? 1 : 0;')).toBe(2);
    });
  });

  describe('logical operators', () => {
    it('counts && as 1 decision point', () => {
      expect(cc('return x && y;')).toBe(2);
    });

    it('counts || as 1 decision point', () => {
      expect(cc('return x || y;')).toBe(2);
    });

    it('counts ?? as 1 decision point', () => {
      expect(cc('return x ?? y;')).toBe(2);
    });

    it('counts logical assignments', () => {
      expect(cc('let a = 0; a ||= 1; a &&= 2; a ??= 3;')).toBe(4);
    });
  });

  describe('loops', () => {
    it('counts while', () => {
      expect(cc('while (x) {}')).toBe(2);
    });

    it('counts do-while', () => {
      expect(cc('do {} while (x);')).toBe(2);
    });

    it('counts for', () => {
      expect(cc('for (let i = 0; i < 10; i++) {}')).toBe(2);
    });

    it('counts for-in', () => {
      expect(cc('for (const k in obj) {}')).toBe(2);
    });

    it('counts for-of', () => {
      expect(cc('for (const x of arr) {}')).toBe(2);
    });
  });

  describe('switch', () => {
    it('counts each case (excluding default)', () => {
      expect(cc('switch (x) { case 1: break; case 2: break; default: break; }')).toBe(3);
    });
  });

  describe('catch', () => {
    it('counts each catch as 1 decision point', () => {
      expect(cc('try { foo(); } catch (e) {}')).toBe(2);
    });
  });

  describe('combined', () => {
    it('counts multiple decision points', () => {
      expect(
        cc('if (x) { while (y) { if (x && y) return 1; } } return 0;'),
      ).toBe(5);
    });

    it('ignores decision words in comments', () => {
      expect(cc('// if while && ||\nreturn x;')).toBe(1);
    });

    it('ignores decision words in strings', () => {
      expect(cc('return "if while && ||";')).toBe(1);
    });

    it('does not count nested function bodies', () => {
      // The wrapping function's complexity is 1 because the nested arrow's
      // ternary is attributed to `inner`, not to the outer `__wrap__`.
      expect(cc('const inner = function () { return 0 ? 1 : 0; }; return 0;')).toBe(1);
    });
  });
});

describe('extractFunctions', () => {
  it('extracts function declarations with line ranges', () => {
    const source = [
      '// header',
      'function bar(x: number) {',
      '  if (x > 0) return 1;',
      '  return 0;',
      '}',
      '',
      'function baz(y: number) {',
      '  return y;',
      '}',
    ].join('\n');
    const fns = extractFunctions(source);
    expect(fns.map((f) => f.name)).toEqual(['bar', 'baz']);
    expect(fns[0]!.startLine).toBe(2);
    expect(fns[0]!.endLine).toBe(5);
    expect(fns[0]!.complexity).toBe(2);
    expect(fns[1]!.complexity).toBe(1);
  });

  it('extracts arrow functions assigned to const', () => {
    const fns = extractFunctions('const helper = (x: number) => (x ? 1 : 0);');
    expect(fns).toHaveLength(1);
    expect(fns[0]!.name).toBe('helper');
    expect(fns[0]!.complexity).toBe(2);
  });

  it('extracts class methods with class qualifier', () => {
    const source = [
      'class Greeter {',
      '  greet(name: string) {',
      '    if (name) return `hi ${name}`;',
      '    return "hi";',
      '  }',
      '  get full() { return "Greeter"; }',
      '  set name(value: string) { this._n = value; }',
      '  constructor() {}',
      '  private _n = "";',
      '}',
    ].join('\n');
    const fns = extractFunctions(source);
    const names = fns.map((f) => f.name);
    expect(names).toContain('Greeter.greet');
    expect(names).toContain('Greeter.get full');
    expect(names).toContain('Greeter.set name');
    expect(names).toContain('Greeter.constructor');
    const greet = fns.find((f) => f.name === 'Greeter.greet')!;
    expect(greet.complexity).toBe(2);
  });

  it('skips anonymous callbacks', () => {
    const source = 'const xs = [1, 2, 3].map((n) => n * 2);';
    expect(extractFunctions(source)).toEqual([]);
  });

  it('does not include nested arrow complexity in outer function', () => {
    const source = [
      'function outer(x: number) {',
      '  const inner = (a: number) => (a ? 1 : 0);',
      '  return inner(x);',
      '}',
    ].join('\n');
    const fns = extractFunctions(source);
    const outer = fns.find((f) => f.name === 'outer')!;
    expect(outer.complexity).toBe(1);
  });

  it('handles export default function', () => {
    const fns = extractFunctions('export default function add(a: number, b: number) { return a + b; }');
    expect(fns).toHaveLength(1);
    expect(fns[0]!.name).toBe('add');
  });
});
