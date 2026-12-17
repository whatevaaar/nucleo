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
  },
});
