import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['node_modules', 'dist', '.next', 'e2e'],
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
      '@/components': new URL('./src/components', import.meta.url).pathname,
      '@/lib': new URL('./src/lib', import.meta.url).pathname,
      '@whisper-cpp/wasm': new URL('./src/test/__mocks__/whisper-cpp-wasm.ts', import.meta.url).pathname,
      'piper-tts-wasm': new URL('./src/test/__mocks__/piper-tts-wasm.ts', import.meta.url).pathname,
      'kokoro-tts-wasm': new URL('./src/test/__mocks__/kokoro-tts-wasm.ts', import.meta.url).pathname,
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        '.next/',
        'src/test/',
        '**/*.d.ts',
      ],
    },
  },
});
