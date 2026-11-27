# Developer Infrastructure, Tools & Automation

This document outlines the development tools, quality assurance suites, automated test scripts, and deployment pipelines used in this repository.

---

## 1. Fast Linting: Oxlint

Instead of traditional, slow Node-based ESLint setups, the project uses [Oxlint](https://oxc.rs/docs/guide/usage/linter), a high-performance linter written in Rust.

### Features & Advantages
- **Performance**: Scans the entire codebase (68+ files, 103 rules) in **<30 milliseconds**.
- **Zero Config Overhead**: Configured via `.oxlintrc.json`.
- **Command**:
  ```bash
  npm run lint
  ```

---

## 2. Unit Testing: Vitest

Unit tests are powered by **Vitest**, a Vite-native test runner that reuses Vite's transformation pipeline for instant execution.

### Test Suites (`tests/unit/evaluator.test.ts`)
The test suite validates the mathematical engine core:
- **Constant & Arithmetic Parsing**: Verifies correct AST construction for arithmetic operations.
- **Implicit Equation Handling**: Tests `Equal` translation to `==` for implicit curves like $x^2 + y^2 = 1$.
- **Matrix Detection**: Validates 2x2 matrix detection (`res.isMatrix === true`).
- **Logarithm Base Parsing**: Ensures $\log_2(x)$ correctly outputs `log(x, 2)` in MathJS strings.
- **GLSL Compiler Outputs**: Verifies power sign preservation and logarithm base division in GLSL strings.

### Executing Tests
```bash
# Run tests once
npm run test

# Run tests in watch mode during active development
npm run test:watch
```

---

## 3. Component & Hook Tests (happy-dom)

Most unit tests run in plain Node. Tests that need to mount a React component
or hook opt into a DOM with a docblock on the first line:

```ts
// @vitest-environment happy-dom
```

They render with `react-dom/client` and `act` directly (no Testing Library).
Examples: `tests/unit/cellFocus.test.tsx` (cell focus and caret behaviour) and
`tests/unit/useExpressions.test.ts` (drives the real `useExpressions` hook
under `StrictMode`).

MathLive's `<math-field>` is not fully defined under happy-dom, so logic that
must be tested is kept out of the component where possible (for example
`src/hooks/flushableDebounce.ts` and `src/engine/autoPair.ts`). Behaviour that
depends on MathLive's shadow DOM, such as the integral-bound Backspace handling
in `MathInput.tsx`, is checked by hand in the running app.

---

## 4. Continuous Integration & Deployment (CI/CD)

Deployments to GitHub Pages are automated with **GitHub Actions**
(`.github/workflows/deploy.yml`). On every push to `main` the workflow:

1. Installs dependencies with `npm ci` on Node 24 (LTS).
2. Runs `npm run lint`, `npx tsc -b` and `npm test`. Any failure stops the deploy.
3. Builds with `npm run build` (typecheck, Vite build, SPA `404.html` fallback).
4. Uploads `dist/` and publishes it with `actions/deploy-pages`.

---

## 5. Related Documentation

- **[architecture.md](./architecture.md)**: Overall application system architecture.
- **[react-vite.md](./react-vite.md)**: Web application foundation and Vite configuration.
- **[mathlive-latex.md](./mathlive-latex.md)**: MathLive shadow DOM testing and mechanics.
