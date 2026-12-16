import js from '@eslint/js';

export default [
  js.configs.recommended,
  {
    files: ['**/*.mjs'],
    languageOptions: { globals: {
      console: 'readonly', process: 'readonly', URL: 'readonly', fetch: 'readonly',
      Buffer: 'readonly', AbortSignal: 'readonly', crypto: 'readonly'
    }}
  }
];
