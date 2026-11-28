/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/',
  test: {
    // Agent worktrees hold full copies of the repo; do not run their tests.
    exclude: ['**/node_modules/**', '**/dist/**', '.claude/**'],
  },
  build: {
    rolldownOptions: {
      output: {
        // Split the Croissant route's heavy math libraries into their own
        // vendor chunks. They are only reachable from the lazy-loaded
        // CroissantApp chunk, so the landing page never loads them.
        // `codeSplitting.groups` is Rolldown's replacement for the
        // deprecated `manualChunks` / `advancedChunks` options.
        codeSplitting: {
          groups: [
            {
              name: 'vendor-mathlive',
              test: /[\\/]node_modules[\\/]mathlive[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-compute-engine',
              test: /[\\/]node_modules[\\/](@cortex-js[\\/]compute-engine|@arnog[\\/]colors|complex-esm)[\\/]/,
              priority: 20,
            },
            {
              name: 'vendor-mathjs',
              test: /[\\/]node_modules[\\/](mathjs|@babel[\\/]runtime|complex\.js|decimal\.js|escape-latex|fraction\.js|javascript-natural-sort|seedrandom|tiny-emitter|typed-function)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
