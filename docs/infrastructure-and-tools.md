# Developer Infrastructure, Tools & Automation

This document outlines the development tools, quality assurance suites, automated test scripts, and deployment pipelines used in this repository.

---

## 1. Fast Linting: Oxlint

Instead of traditional, slow Node-based ESLint setups, the project uses [Oxlint](https://oxc.rs/docs/guide/usage/linter), a high-performance linter written in Rust.

### Features & Advantages
- **Performance**: Native Rust binary; far faster than a Node-based ESLint run, so it is cheap to run on every change and in CI.
- **Zero Config Overhead**: Configured via `.oxlintrc.json` (the `react`, `typescript` and `oxc` plugins, with `react/rules-of-hooks` as an error).
- **Command**:
  ```bash
  npm run lint
  ```

---

## 2. Unit Testing: Vitest

Unit tests are powered by **Vitest**, a Vite-native test runner that reuses Vite's transformation pipeline for instant execution.

### Test Suites (`tests/<app>/`)
Tests live in one folder per app. So far all of them are Croissant's, in `tests/croissant/`, grouped here by the area they cover:
- **Parsing & evaluation**: `evaluator.test.ts` (AST construction, `Equal` to `==` for implicit curves, 2x2 matrix and vector detection, logarithm bases, GLSL output, ghost brackets, vector scaling), `templatesAndFunctions.test.ts` (every math template parses; reciprocal, hyperbolic, rounding and extrema functions on both back ends), `latexUtils.test.ts`, `numberFormatter.test.ts`.
- **Algebra & classification**: `algebra.test.ts` (positive-factor cancellation, domain constraints, pipeline stage), `simplifierRegression.test.ts` (plain expressions keep their factors; implicit residuals are exact and reach the shader).
- **GLSL & scene building**: `glslPow.test.ts` (powers of negative bases), `graphScene.test.ts` (shader source is stable across unrelated edits; undrawable implicit curves are reported per cell).
- **Canvas plotting & sizing**: `holeMarker.test.ts` (domain-hole markers), `canvasSizing.test.ts` (backing-store size), `colorUtils.test.ts` (`resolveVisibleColor`).
- **Editor helpers**: `autoPair.test.ts` (Markdown auto-pairing), `flushableDebounce.test.ts` (a pending edit is never dropped).
- **Hooks & components** (happy-dom, see below): `useExpressions.test.ts`, `cellFocus.test.tsx`.
- **Conventions**: `computeEngineSingleton.test.ts` fails if any source file other than `src/apps/croissant/engine/computeEngine.ts` constructs a `ComputeEngine`.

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
Examples: `tests/croissant/cellFocus.test.tsx` (cell focus and caret behaviour) and
`tests/croissant/useExpressions.test.ts` (drives the real `useExpressions` hook
under `StrictMode`).

MathLive's `<math-field>` is not fully defined under happy-dom, so logic that
must be tested is kept out of the component where possible (for example
`src/apps/croissant/hooks/flushableDebounce.ts` and `src/apps/croissant/engine/autoPair.ts`). Behaviour that
depends on MathLive's shadow DOM, such as the integral-bound Backspace handling
in `MathInput.tsx`, is checked by hand in the running app.

---

## 4. Continuous Integration & Deployment (CI/CD)

Deployments to GitHub Pages are automated with **GitHub Actions**
(`.github/workflows/deploy.yml`). On every push to `main` (or `master`), and
on manual dispatch, the workflow:

1. Installs dependencies with `npm ci` on Node 24 (LTS).
2. Runs `npm run lint`, `npx tsc -b` and `npm test`. Any failure stops the deploy.
3. Builds with `npm run build` (typecheck, Vite build, then `scripts/spa-routes.mjs` copies `index.html` per route and to `404.html`).
4. Uploads `dist/` and publishes it with `actions/deploy-pages`.

---

## 5. Related Documentation

- **[architecture.md](./architecture.md)**: Overall application system architecture.
- **[react-vite.md](./react-vite.md)**: Web application foundation and Vite configuration.
- **[mathlive-latex.md](./mathlive-latex.md)**: MathLive shadow DOM testing and mechanics.
