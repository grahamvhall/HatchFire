import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // Dependency rule: the simulation is pure logic. It must not import the
    // renderer, the view, the audio or the input code, and must not use the DOM.
    files: ['src/sim/**/*.ts', 'src/config/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*'], message: 'src/sim must not import three.js.' },
            {
              group: ['**/view/**', '**/audio/**', '**/input/**'],
              message: 'src/sim must not import from view, audio or input.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'src/sim must not use browser APIs.' },
        { name: 'document', message: 'src/sim must not use browser APIs.' },
        { name: 'navigator', message: 'src/sim must not use browser APIs.' },
        { name: 'localStorage', message: 'src/sim must not use browser APIs.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded generator in sim/rng.ts.' },
      ],
    },
  },
  {
    // The service worker is plain JavaScript that runs in the worker scope.
    files: ['public/sw.js'],
    languageOptions: {
      globals: {
        self: 'readonly',
        caches: 'readonly',
        fetch: 'readonly',
        Response: 'readonly',
      },
    },
  },
  prettier,
);
