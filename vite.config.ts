/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

// Configuración de Vite + Vitest para NÚCLEO.
// La simulación es pura, pero los tests de app/render necesitan jsdom.
export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    // Los tests de app (jsdom + React Testing Library + canvas/sims de batalla)
    // filtran memoria entre archivos cuando el worker se reutiliza: el heap crecía
    // sin tope y `npm test` moría por OOM (problema preexistente, enmascarado antes
    // por pipes `| tail` que ocultaban el exit real). `vmThreads` corre cada archivo
    // en un contexto VM fresco y RECICLA el worker al superar el límite de memoria,
    // manteniendo el heap acotado. Determinista e independiente del contenido.
    pool: 'vmThreads',
    poolOptions: {
      vmThreads: {
        memoryLimit: 0.7,
      },
    },
  },
});
