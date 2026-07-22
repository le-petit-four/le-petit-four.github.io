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

## 3. Automation & Headless Scratchpad Testing

For complex UI components like MathLive's Web Component shadow DOM, unit tests alone are insufficient. The codebase includes automated E2E scratchpad test scripts in `scripts/tests/` and `tests/scratchpad/`.

### Headless E2E Scripts (`test-puppeteer.js`, `test-backspace.mjs`)
- **Puppeteer Browser Automation**: Launches a headless Chrome browser to interactively mount MathLive elements.
- **Keyboard Event Simulation**: Simulates typing math strings and pressing `Backspace` inside sub/superscript containers.
- **CortexJS Dictionary Exploration**: Validates raw MathJSON outputs from CortexJS across edge-case LaTeX commands.

---

## 4. Continuous Integration & Deployment (CI/CD)

Deployments to GitHub Pages are completely automated using **GitHub Actions** (`.github/workflows/deploy.yml`).

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [ main, master ]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
      - run: npm run lint
      - run: npm run test
      - run: npm run build
      - uses: JamesIves/github-pages-deploy-action@v4
        with:
          folder: dist
```

### Deployment Flow:
1. Triggered on push to `main`.
2. Installs dependencies (`npm ci`).
3. Executes code quality checks (`npm run lint`, `npm run test`).
4. Compiles TypeScript and builds production bundles into `dist/` via Vite (`npm run build`).
5. Publishes static build artifacts directly to `gh-pages`.

---

## 5. Related Documentation

- **[architecture.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/architecture.md)**: Overall application system architecture.
- **[react-vite.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/react-vite.md)**: Web application foundation and Vite configuration.
- **[mathlive-latex.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/mathlive-latex.md)**: MathLive shadow DOM testing and mechanics.
