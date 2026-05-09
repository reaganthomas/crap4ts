import { readFileSync } from 'node:fs';
import path from 'node:path';

export interface LineCoverage {
  covered: number;
  total: number;
}

export type LineCoverageMap = Map<number, LineCoverage>;

export type LcovData = Map<string, LineCoverageMap>;

const LCOV_SF_PREFIX = 'SF:';
const LCOV_DA_PATTERN = /^DA:(\d+),(\d+)/;
const LCOV_END = 'end_of_record';

export function parseLcov(text: string): LcovData {
  const out: LcovData = new Map();
  let currentFile: string | null = null;
  let currentLines: LineCoverageMap = new Map();

  const finalize = (): void => {
    if (currentFile !== null) {
      out.set(currentFile, currentLines);
      currentFile = null;
      currentLines = new Map();
    }
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith(LCOV_SF_PREFIX)) {
      finalize();
      currentFile = line.slice(LCOV_SF_PREFIX.length);
      currentLines = new Map();
      continue;
    }
    if (line === LCOV_END) {
      finalize();
      continue;
    }
    if (currentFile !== null) {
      const m = LCOV_DA_PATTERN.exec(line);
      if (m) {
        const ln = Number.parseInt(m[1]!, 10);
        const hits = Number.parseInt(m[2]!, 10);
        currentLines.set(ln, { covered: hits > 0 ? 1 : 0, total: 1 });
      }
    }
  }
  finalize();
  return out;
}

export function loadLcov(filePath: string): LcovData | null {
  try {
    const text = readFileSync(filePath, 'utf8');
    return parseLcov(text);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

function normalizePath(p: string): string {
  let decoded = p;
  try {
    decoded = decodeURIComponent(p);
  } catch {
    // Leave as-is if it's not valid percent-encoding.
  }
  return decoded
    .replace(/\\/g, '/')
    .replace(/^file:\/\//, '')
    .replace(/^file:/, '')
    .replace(/^\.\//, '')
    .replace(/\/+/g, '/');
}

function pathSegments(p: string): string[] {
  return normalizePath(p).split('/').filter(Boolean);
}

function suffixSegmentsMatch(candidate: string, suffix: string): boolean {
  const c = pathSegments(candidate);
  const s = pathSegments(suffix);
  if (s.length === 0 || s.length > c.length) return false;
  const offset = c.length - s.length;
  for (let i = 0; i < s.length; i++) {
    if (c[offset + i] !== s[i]) return false;
  }
  return true;
}

function sourcePathCandidates(sourcePath: string): string[] {
  const relative = normalizePath(sourcePath);
  const absolute = normalizePath(path.resolve(sourcePath));
  const candidates = [
    relative,
    absolute,
    relative.replace(/^src\//, ''),
    absolute.replace(/\/src\//, '/'),
  ];
  return Array.from(new Set(candidates.filter(Boolean)));
}

export function lcovCoverageForSource(
  lcov: LcovData | null,
  sourcePath: string,
): LineCoverageMap | null {
  if (!lcov) return null;
  const candidates = sourcePathCandidates(sourcePath);
  const byKey = new Map<string, LineCoverageMap>();
  for (const [k, v] of lcov) byKey.set(normalizePath(k), v);

  for (const c of candidates) {
    const direct = byKey.get(c);
    if (direct) return direct;
  }

  for (const [k, v] of byKey) {
    if (candidates.some((c) => suffixSegmentsMatch(k, c))) return v;
  }
  return null;
}

export function coverageForRange(
  lineCov: LineCoverageMap | null,
  startLine: number,
  endLine: number,
): number | null {
  if (!lineCov) return null;
  let totalCovered = 0;
  let totalForms = 0;
  for (let ln = startLine; ln <= endLine; ln++) {
    const entry = lineCov.get(ln);
    if (entry) {
      totalCovered += entry.covered;
      totalForms += entry.total;
    }
  }
  if (totalForms === 0) return 0;
  return (100 * totalCovered) / totalForms;
}

function commonSuffixLength(a: string, b: string): number {
  const xs = pathSegments(a).reverse();
  const ys = pathSegments(b).reverse();
  let n = 0;
  while (n < xs.length && n < ys.length && xs[n] === ys[n]) n += 1;
  return n;
}

export interface LcovDiagnostics {
  sourcePath: string;
  sourceCandidates: string[];
  sfCount: number;
  closestSf: { sf: string; score: number }[];
}

export function lcovDiagnostics(
  lcov: LcovData | null,
  sourcePath: string,
): LcovDiagnostics | null {
  if (!lcov) return null;
  const candidates = sourcePathCandidates(sourcePath);
  const normalizedKeys = Array.from(new Set(Array.from(lcov.keys()).map(normalizePath)));
  const scored = normalizedKeys.map((k) => ({
    sf: k,
    score: Math.max(0, ...candidates.map((c) => commonSuffixLength(k, c))),
  }));
  const closest = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => (b.score - a.score) || a.sf.localeCompare(b.sf))
    .slice(0, 5);
  return {
    sourcePath: normalizePath(sourcePath),
    sourceCandidates: candidates,
    sfCount: normalizedKeys.length,
    closestSf: closest,
  };
}

export function sourceToNamespace(sourcePath: string, sourceRoot = 'src'): string {
  const normalized = normalizePath(sourcePath);
  const prefix = normalizePath(sourceRoot).replace(/\/$/, '') + '/';
  const trimmed = normalized.startsWith(prefix) ? normalized.slice(prefix.length) : normalized;
  return trimmed.replace(/\.(tsx?|jsx?|mjs|cjs)$/, '').replace(/\//g, '.');
}
