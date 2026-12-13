import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'test-results/**', 'playwright-report/**', '.wrangler/**', 'dev-dist/**'],
  },
  ...tseslint.configs.recommended,
  {
    files: ['src/core/**'],
    rules: {
      // MATLAB output names are kept for traceability (THEORY_MAP.md)
      '@typescript-eslint/naming-convention': 'off',
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['tests/**', 'tools/**', '*.config.ts', 'playwright.config.ts'],
    rules: {
      'no-console': 'off',
    },
  },
);