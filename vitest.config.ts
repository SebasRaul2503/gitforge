import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'happy-dom',
    include: ['src/**/*.spec.ts'],
    setupFiles: ['src/test-setup.ts'],
    reporters: ['default'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/app/**/*.ts'],
      exclude: ['src/app/**/*.spec.ts', 'src/app/**/index.ts'],
    },
  },
  resolve: {
    alias: {
      '@core': '/src/app/core',
      '@features': '/src/app/features',
      '@graph': '/src/app/graph',
      '@models': '/src/app/models',
      '@services': '/src/app/services',
      '@shared': '/src/app/shared',
      '@simulation': '/src/app/simulation',
      '@utils': '/src/app/utils',
      '@validators': '/src/app/validators',
    },
  },
});
