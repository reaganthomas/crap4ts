import { describe, it, expect } from 'vitest';
import { parseArgs, DEFAULTS } from '../src/cli.js';

describe('parseArgs', () => {
  it('returns help action for -h', () => {
    const opts = parseArgs(['-h']);
    expect(opts.action).toBe('help');
    if (opts.action === 'help') expect(opts.message).toContain('Usage');
  });

  it('returns help action for --help', () => {
    expect(parseArgs(['--help']).action).toBe('help');
  });

  it('returns analyze with defaults when no args', () => {
    const opts = parseArgs([]);
    expect(opts.action).toBe('analyze');
    if (opts.action === 'analyze') {
      expect(opts.sourceDir).toBe(DEFAULTS.sourceDir);
      expect(opts.lcovPath).toBe(DEFAULTS.lcovPath);
      expect(opts.coverageDir).toBe(DEFAULTS.coverageDir);
      expect(opts.coverageCommand).toBe(DEFAULTS.coverageCommand);
      expect(opts.skipCoverageRun).toBe(false);
      expect(opts.moduleFilters).toEqual([]);
    }
  });

  it('accepts module filter args', () => {
    const opts = parseArgs(['combat', 'movement']);
    if (opts.action === 'analyze') {
      expect(opts.moduleFilters).toEqual(['combat', 'movement']);
    }
  });

  it('accepts --src, --lcov, --coverage-dir, --coverage-cmd, --no-run', () => {
    const opts = parseArgs([
      '--src', 'lib',
      '--lcov', 'cov/lcov.info',
      '--coverage-dir', 'cov',
      '--coverage-cmd', 'pnpm test',
      '--no-run',
      'foo',
    ]);
    if (opts.action === 'analyze') {
      expect(opts.sourceDir).toBe('lib');
      expect(opts.lcovPath).toBe('cov/lcov.info');
      expect(opts.coverageDir).toBe('cov');
      expect(opts.coverageCommand).toBe('pnpm test');
      expect(opts.skipCoverageRun).toBe(true);
      expect(opts.moduleFilters).toEqual(['foo']);
    }
  });

  it('throws for unknown option', () => {
    expect(() => parseArgs(['--bogus'])).toThrow(/Unknown option/);
  });

  it('throws when option requires a value', () => {
    expect(() => parseArgs(['--src'])).toThrow(/--src/);
  });
});
