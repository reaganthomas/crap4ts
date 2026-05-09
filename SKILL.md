---
name: crap4ts
description: Use when the user asks for a CRAP report, cyclomatic complexity analysis, or code quality metrics on a TypeScript or JavaScript project
---

# crap4ts — CRAP Metric for TypeScript / JavaScript

Computes the **CRAP** (Change Risk Anti-Pattern) score for every named function, arrow, and class method in a TypeScript or JavaScript project. CRAP combines cyclomatic complexity with test coverage to identify functions that are both complex and under-tested.

## Setup

Install as a dev dependency:

```bash
npm install --save-dev crap4ts
```

Configure your test runner to emit LCOV at `coverage/lcov.info`.

**Vitest** (`vitest.config.ts`):

```ts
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

**Jest** (`jest.config.js`):

```js
module.exports = {
  collectCoverage: true,
  coverageReporters: ['text', 'lcov'],
  coverageDirectory: 'coverage',
};
```

Add a script to `package.json`:

```json
{
  "scripts": {
    "crap": "crap4ts"
  }
}
```

## Usage

```bash
# Run tests with coverage and report
npx crap4ts

# Reuse an existing LCOV file
npx crap4ts --no-run

# Filter to specific modules
npx crap4ts combat movement

# Use a different test runner
npx crap4ts --coverage-cmd "pnpm test -- --coverage"
```

### Output

A table sorted by CRAP score (worst first):

```
CRAP Report
===========
Function                       Namespace                             CC    Cov%     CRAP
----------------------------------------------------------------------------------------
complexFn                      my.module                             12   45.0%    130.2
simpleFn                       my.module                              1  100.0%      1.0
```

## Interpreting Scores

| CRAP Score | Meaning |
| ---------- | ------- |
| 1–5        | Clean — low complexity, well tested |
| 5–30       | Moderate — consider refactoring or adding tests |
| 30+        | Crappy — high complexity with poor coverage |

## How It Works

1. Deletes the coverage directory and runs your test command (`npm test -- --coverage` by default)
2. Walks `src/` for `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs` (skipping declarations, tests, `node_modules`, `dist`)
3. Parses each file with the TypeScript compiler API and extracts every named function-like node
4. Computes cyclomatic complexity per function (`if`, `?:`, `&&`/`||`/`??`, loops, `case`, `catch`)
5. Reads `coverage/lcov.info` for per-line coverage
6. Applies CRAP formula: `CC² × (1 − cov)³ + CC`
7. Sorts by CRAP score descending and prints the report

## Configuration Cheatsheet

| Flag | Default |
| ---- | ------- |
| `--src` | `src` |
| `--lcov` | `coverage/lcov.info` |
| `--coverage-dir` | `coverage` |
| `--coverage-cmd` | `npm test -- --coverage` |
| `--no-run` | (off) |

Set `CRAP4TS_DEBUG_LCOV=1` to diagnose LCOV path matching when coverage shows up as `N/A`.
