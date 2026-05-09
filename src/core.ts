import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

import type { AnalyzeOptions, Options } from './cli.js';
import { extractFunctions, type FunctionInfo } from './complexity.js';
import {
  coverageForRange,
  lcovCoverageForSource,
  lcovDiagnostics,
  loadLcov,
  sourceToNamespace,
  type LcovData,
  type LineCoverageMap,
} from './coverage.js';
import { crapScore, formatReport, sortByCrap, type CrapEntry } from './crap.js';

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const TEST_FILE_PATTERN = /\.(test|spec)\.(tsx?|jsx?|mjs|cjs)$/;
const DECLARATION_PATTERN = /\.d\.ts$/;
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', 'coverage', '.git']);

export function deleteCoverageDir(dirPath: string): void {
  if (existsSync(dirPath)) {
    rmSync(dirPath, { recursive: true, force: true });
  }
}

export function runCoverage(command: string): number {
  const result = spawnSync(command, { shell: true, stdio: 'inherit' });
  if (result.error) {
    process.stderr.write(`Failed to run coverage command: ${result.error.message}\n`);
    return 1;
  }
  return result.status ?? 1;
}

export function findSourceFiles(rootDir: string): string[] {
  const out: string[] = [];

  const walk = (dir: string): void => {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      if (SKIP_DIRS.has(entry)) continue;
      const full = path.join(dir, entry);
      let st;
      try {
        st = statSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        walk(full);
      } else if (st.isFile()) {
        const ext = path.extname(full);
        if (!SOURCE_EXTENSIONS.has(ext)) continue;
        if (DECLARATION_PATTERN.test(full)) continue;
        if (TEST_FILE_PATTERN.test(full)) continue;
        out.push(full);
      }
    }
  };

  walk(rootDir);
  return out.sort();
}

export function filterSources(files: string[], moduleFilters: readonly string[]): string[] {
  if (moduleFilters.length === 0) return files;
  return files.filter((f) => moduleFilters.some((m) => f.includes(m)));
}

export function buildEntries(
  fns: FunctionInfo[],
  lineCov: LineCoverageMap | null,
  namespace: string,
): CrapEntry[] {
  return fns.map((f) => {
    const cov = coverageForRange(lineCov, f.startLine, f.endLine);
    const score = crapScore(f.complexity, cov);
    return {
      name: f.name,
      namespace,
      complexity: f.complexity,
      coverage: cov,
      crap: score,
    };
  });
}

function envTrue(s: string | undefined): boolean {
  if (!s) return false;
  return ['1', 'true', 'yes', 'on'].includes(s.toLowerCase());
}

function debugLcovMismatch(sourcePath: string, lcov: LcovData): void {
  if (!envTrue(process.env.CRAP4TS_DEBUG_LCOV)) return;
  const diag = lcovDiagnostics(lcov, sourcePath);
  if (!diag) return;
  process.stderr.write(
    `LCOV debug: no SF match for ${sourcePath} (SF entries: ${diag.sfCount})\n`,
  );
  process.stderr.write(`LCOV debug: source candidates: ${diag.sourceCandidates.join(', ')}\n`);
  if (diag.closestSf.length === 0) {
    process.stderr.write('LCOV debug: no close SF candidates.\n');
    return;
  }
  process.stderr.write('LCOV debug: closest SF candidates:\n');
  for (const { sf, score } of diag.closestSf) {
    process.stderr.write(`  score=${score} sf=${sf}\n`);
  }
}

export function analyzeFile(
  sourcePath: string,
  lcov: LcovData | null = null,
  sourceDir = 'src',
): CrapEntry[] {
  const source = readFileSync(sourcePath, 'utf8');
  const fns = extractFunctions(source, sourcePath);
  const lineCov = lcovCoverageForSource(lcov, sourcePath);
  const namespace = sourceToNamespace(sourcePath, sourceDir);
  if (lcov && !lineCov) debugLcovMismatch(sourcePath, lcov);
  return buildEntries(fns, lineCov, namespace);
}

function sortedEntries(options: AnalyzeOptions, lcov: LcovData | null): CrapEntry[] {
  const sources = findSourceFiles(options.sourceDir);
  const filtered = filterSources(sources, options.moduleFilters);
  const all: CrapEntry[] = [];
  for (const f of filtered) all.push(...analyzeFile(f, lcov, options.sourceDir));
  return sortByCrap(all);
}

export function run(options: Options): number {
  if (options.action === 'help') {
    process.stdout.write(`${options.message}\n`);
    return 0;
  }

  if (!options.skipCoverageRun && options.coverageCommand) {
    deleteCoverageDir(options.coverageDir);
    const exit = runCoverage(options.coverageCommand);
    if (exit !== 0) {
      process.stderr.write(`Coverage failed (exit ${exit})\n`);
      return 1;
    }
  }

  const lcov = loadLcov(options.lcovPath);
  if (!lcov) {
    process.stderr.write(
      `Warning: no LCOV data at ${options.lcovPath}; coverage will be reported as N/A.\n`,
    );
  }
  const sorted = sortedEntries(options, lcov);
  process.stdout.write(`${formatReport(sorted)}\n`);
  return 0;
}
