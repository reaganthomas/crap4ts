# crap4ts

**CRAP** (Change Risk Anti-Pattern) metric for TypeScript and JavaScript projects.

Combines cyclomatic complexity with test coverage to identify functions that are both complex and under-tested — the riskiest code to change.

A TypeScript port of [crap4clj](https://github.com/unclebob/crap4clj) by Robert C. Martin.

## Quick Start

Install:

```bash
npm install --save-dev crap4ts
```

Make sure your test runner emits LCOV coverage at `coverage/lcov.info`. With Vitest:

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
    },
  },
});
```

With Jest:

```js
// jest.config.js
module.exports = {
  collectCoverage: true,
  coverageReporters: ['text', 'lcov'],
  coverageDirectory: 'coverage',
};
```

Then run:

```bash
npx crap4ts                          # delete old coverage, run tests, report
npx crap4ts --no-run                 # use existing coverage/lcov.info
npx crap4ts combat movement          # filter to files containing "combat" or "movement"
npx crap4ts --coverage-cmd "pnpm test -- --coverage"
```

## Output

```
CRAP Report
===========
Function                       Namespace                             CC    Cov%     CRAP
----------------------------------------------------------------------------------------
complexFn                      my.module                             12   45.0%    130.2
simpleFn                       my.module                              1  100.0%      1.0
```

The "Namespace" column is the source path with the source root stripped, the file extension dropped, and slashes replaced with dots — analogous to how Clojure namespaces map to file paths.

## CLI Options

| Flag                   | Default                       | Description                                       |
| ---------------------- | ----------------------------- | ------------------------------------------------- |
| `-h`, `--help`         |                               | Print help and exit.                              |
| `--src <dir>`          | `src`                         | Source directory to analyze.                     |
| `--lcov <file>`        | `coverage/lcov.info`          | Path to LCOV input.                              |
| `--coverage-dir <dir>` | `coverage`                    | Cleared before running coverage.                 |
| `--coverage-cmd <cmd>` | `npm test -- --coverage`      | Command that produces the LCOV file.             |
| `--no-run`             |                               | Skip running coverage; use the existing LCOV.    |

Set `CRAP4TS_DEBUG_LCOV=1` to print diagnostics for source files that fail to match an LCOV record.

## CRAP Formula

```
CRAP(fn) = CC² × (1 - coverage)³ + CC
```

- **CC** = cyclomatic complexity (decision points + 1)
- **coverage** = fraction of lines covered (from LCOV)

| Score | Risk |
| ----- | ---- |
| 1–5   | Low — clean code |
| 5–30  | Moderate — refactor or add tests |
| 30+   | High — complex and under-tested |

## What Counts as a Decision Point

| Construct | Counted as |
| --- | --- |
| `if` (each `if` and `else if`) | 1 each |
| `?:` ternary | 1 each |
| `&&`, `\|\|`, `??` | 1 each |
| `&&=`, `\|\|=`, `??=` | 1 each |
| `while`, `do…while`, `for`, `for…in`, `for…of` | 1 each |
| `case` clause in `switch` (excluding `default`) | 1 each |
| `catch` clause | 1 each |

Decision points are counted only within a function's own body — nested function and method bodies get their own CRAP entries.

## Function Discovery

crap4ts walks the source directory and parses each `.ts` / `.tsx` / `.js` / `.jsx` / `.mjs` / `.cjs` file with the TypeScript compiler API. It emits one entry for each named function-like node:

- top-level `function` declarations
- arrow functions and function expressions assigned to a `const`/`let`/`var`
- class methods, getters, setters, and constructors (qualified with the class name, e.g. `Greeter.greet`)
- properties on object literals where the value is a function/arrow

It skips:

- declaration files (`*.d.ts`)
- test files (`*.test.*`, `*.spec.*`)
- `node_modules`, `dist`, `build`, `coverage`, `.git`
- anonymous callbacks (e.g. `arr.map((x) => x * 2)`)

## Programmatic API

```ts
import { extractFunctions } from 'crap4ts/dist/complexity.js';
import { parseLcov, lcovCoverageForSource } from 'crap4ts/dist/coverage.js';
import { crapScore, sortByCrap, formatReport } from 'crap4ts/dist/crap.js';
import { analyzeFile, findSourceFiles } from 'crap4ts/dist/core.js';
```

## Development

```bash
npm install
npm test                # run vitest suite
npm run coverage        # produce coverage/lcov.info
npm run crap            # run crap4ts on its own source
npm run build           # build dist/
```

## License

MIT — port of [crap4clj](https://github.com/unclebob/crap4clj) by Robert C. Martin.
