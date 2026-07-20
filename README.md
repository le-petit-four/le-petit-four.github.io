# Peter Hunt's Personal Website

Welcome to the source repository for my personal website, hosted on GitHub Pages at [peter-hunt.github.io](https://peter-hunt.github.io).

This repository is primarily a single-page application (SPA) built with React and Vite. It serves as my personal portfolio and a sandbox for interactive web experiments.

## 🚀 Features

- **Modern & Responsive Design**: Built with Tailwind CSS v4 for a premium, sleek aesthetic (dark mode, glassmorphism, dynamic gradients).
- **Manifold**: An advanced, interactive mathematical scratchpad application embedded directly in the site.
  - Interactive LaTeX math input using [MathLive](https://cortexjs.io/mathlive/).
  - Symbolic computation and mathematical expression parsing using [CortexJS Compute Engine](https://cortexjs.io/compute-engine/).
  - Draggable, interactive formula blocks using `@dnd-kit`.
  - Built-in 2D graphing and plotting engine using raw HTML5 Canvas.
  - Context-aware variables and dynamic equation evaluation.

## 🛠️ Technology Stack

- **Core**: [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Tool**: [Vite](https://vitejs.dev/) for lightning-fast HMR and optimized production builds.
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Routing**: [React Router](https://reactrouter.com/) (using `HashRouter` for GitHub Pages compatibility).
- **Math & Parsing**: `mathlive`, `@cortex-js/compute-engine`, `mathjs`
- **Linting**: [Oxlint](https://oxc.rs/docs/guide/usage/linter)

## 💻 Local Development

To run this project locally on your machine:

1. **Clone the repository**:
   ```bash
   git clone https://github.com/peter-hunt/peter-hunt.github.io.git
   cd peter-hunt.github.io
   ```

2. **Install dependencies**:
   Make sure you have [Node.js](https://nodejs.org/) installed, then run:
   ```bash
   npm install
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```
   The site will be available locally at `http://localhost:5173`.

4. **Lint and Build**:
   To verify the project builds perfectly before committing:
   ```bash
   npm run lint
   npm run build
   ```

## 🌐 Deployment

This project uses **GitHub Actions** for continuous deployment. 

Whenever code is pushed to the `main` or `master` branch, the `.github/workflows/deploy.yml` action automatically triggers. It installs dependencies, builds the Vite project (outputting to the `dist/` directory), and publishes the static files directly to GitHub Pages.

No manual build process is required for deployment!

## 📂 Project Structure

- `/src/pages/` - Top-level page views (e.g., Landing page, Manifold app).
- `/src/components/` - Reusable UI components.
  - `/src/components/manifold/` - Components specific to the math scratchpad.
  - `/src/components/ui/` - Generic interactive elements (buttons, cards).
- `/src/engine/` - Mathematical evaluation logic and graph plotting systems.
- `/src/hooks/` - Custom React hooks for managing state and drag-and-drop logic.

## 📄 License

This project is licensed under the **GNU General Public License v3.0**. 

See the [LICENSE](./LICENSE) file for more details. Any use, modification, or distribution of this code must comply with the terms of the GPLv3, which requires derivative works to also be open-sourced under the same license and to provide attribution.
