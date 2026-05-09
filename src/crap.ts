export interface CrapEntry {
  name: string;
  namespace: string;
  complexity: number;
  coverage: number | null;
  crap: number | null;
}

export function crapScore(complexity: number, coveragePct: number | null): number | null {
  if (coveragePct === null || Number.isNaN(coveragePct)) return null;
  const cc = complexity;
  const uncov = 1 - coveragePct / 100;
  return cc * cc * uncov * uncov * uncov + cc;
}

export function sortByCrap(entries: CrapEntry[]): CrapEntry[] {
  return [...entries].sort((a, b) => {
    const aNull = a.crap === null ? 1 : 0;
    const bNull = b.crap === null ? 1 : 0;
    if (aNull !== bNull) return aNull - bNull;
    const av = a.crap ?? 0;
    const bv = b.crap ?? 0;
    return bv - av;
  });
}

function padRight(s: string, width: number): string {
  return s.length >= width ? s : s + ' '.repeat(width - s.length);
}

function padLeft(s: string, width: number): string {
  return s.length >= width ? s : ' '.repeat(width - s.length) + s;
}

function formatCov(cov: number | null): string {
  if (cov === null || Number.isNaN(cov)) return '  N/A ';
  return padLeft(`${cov.toFixed(1)}%`, 6);
}

function formatCrap(score: number | null): string {
  if (score === null || Number.isNaN(score)) return '     N/A';
  return padLeft(score.toFixed(1), 8);
}

const NAME_WIDTH = 30;
const NS_WIDTH = 35;
const CC_WIDTH = 4;
const COV_WIDTH = 7;
const CRAP_WIDTH = 8;

function formatRow(name: string, ns: string, cc: string, cov: string, crap: string): string {
  return [
    padRight(name, NAME_WIDTH),
    padRight(ns, NS_WIDTH),
    padLeft(cc, CC_WIDTH),
    padLeft(cov, COV_WIDTH),
    padLeft(crap, CRAP_WIDTH),
  ].join(' ');
}

export function formatReport(entries: CrapEntry[]): string {
  const header = formatRow('Function', 'Namespace', 'CC', 'Cov%', 'CRAP');
  const sep = '-'.repeat(header.length);
  const rows = entries.map((e) =>
    formatRow(
      e.name,
      e.namespace,
      String(e.complexity),
      formatCov(e.coverage),
      formatCrap(e.crap),
    ),
  );
  return ['CRAP Report', '===========', header, sep, ...rows, ''].join('\n');
}
