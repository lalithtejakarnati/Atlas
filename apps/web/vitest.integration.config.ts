import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.integration.test.{ts,tsx}'],
    exclude: ['node_modules', 'dist', '.next', 'e2e'],
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
      '@/components': new URL('./src/components', import.meta.url).pathname,
      '@/lib': new URL('./src/lib', import.meta.url).pathname,
    },
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});