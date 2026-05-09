export interface HelpOptions {
  action: 'help';
  message: string;
}

export interface AnalyzeOptions {
  action: 'analyze';
  moduleFilters: string[];
  sourceDir: string;
  lcovPath: string;
  coverageDir: string;
  coverageCommand: string | null;
  skipCoverageRun: boolean;
}

export type Options = HelpOptions | AnalyzeOptions;

export const DEFAULTS = {
  sourceDir: 'src',
  lcovPath: 'coverage/lcov.info',
  coverageDir: 'coverage',
  coverageCommand: 'npm test -- --coverage',
} as const;

export const HELP_MESSAGE = [
  'Usage: crap4ts [options] [module-filter ...]',
  '',
  'Runs your test suite with coverage, computes CRAP scores, and prints a report sorted worst first.',
  '',
  'Options:',
  '  -h, --help                Print this help message and exit.',
  '  --src <dir>               Source directory to analyze (default: src).',
  '  --lcov <file>             Path to LCOV file (default: coverage/lcov.info).',
  '  --coverage-dir <dir>      Coverage directory to clean before running (default: coverage).',
  '  --coverage-cmd <cmd>      Command used to produce coverage (default: "npm test -- --coverage").',
  '  --no-run                  Skip running coverage; use existing LCOV file.',
  '',
  'Arguments:',
  '  module-filter             Optional source path fragment. When present, only matching',
  '                            source files under the source dir are analyzed.',
].join('\n');

function helpRequested(args: readonly string[]): boolean {
  return args.includes('--help') || args.includes('-h');
}

export function parseArgs(args: readonly string[]): Options {
  if (helpRequested(args)) {
    return { action: 'help', message: HELP_MESSAGE };
  }

  let sourceDir: string = DEFAULTS.sourceDir;
  let lcovPath: string = DEFAULTS.lcovPath;
  let coverageDir: string = DEFAULTS.coverageDir;
  let coverageCommand: string | null = DEFAULTS.coverageCommand;
  let skipCoverageRun = false;
  const moduleFilters: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    switch (a) {
      case '--src':
        sourceDir = requireValue(args, ++i, '--src');
        break;
      case '--lcov':
        lcovPath = requireValue(args, ++i, '--lcov');
        break;
      case '--coverage-dir':
        coverageDir = requireValue(args, ++i, '--coverage-dir');
        break;
      case '--coverage-cmd':
        coverageCommand = requireValue(args, ++i, '--coverage-cmd');
        break;
      case '--no-run':
        skipCoverageRun = true;
        break;
      default:
        if (a.startsWith('--')) {
          throw new Error(`Unknown option: ${a}`);
        }
        moduleFilters.push(a);
    }
  }

  return {
    action: 'analyze',
    moduleFilters,
    sourceDir,
    lcovPath,
    coverageDir,
    coverageCommand,
    skipCoverageRun,
  };
}

function requireValue(args: readonly string[], idx: number, flag: string): string {
  const v = args[idx];
  if (v === undefined) throw new Error(`${flag} requires a value`);
  return v;
}
