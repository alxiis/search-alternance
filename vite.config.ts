import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base './' : les chemins relatifs fonctionnent sur GitHub Pages quel que soit le nom du dépôt.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Les tests qui affichent des composants demandent jsdom en tête de fichier (`@vitest-environment jsdom`).
    environment: 'node',
  },
})
