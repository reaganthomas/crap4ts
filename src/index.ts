#!/usr/bin/env node
import { parseArgs } from './cli.js';
import { run } from './core.js';

function main(argv: readonly string[]): number {
  try {
    const options = parseArgs(argv);
    return run(options);
  } catch (err) {
    process.stderr.write(`${(err as Error).message}\n`);
    return 1;
  }
}

process.exit(main(process.argv.slice(2)));
