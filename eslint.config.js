import js from '@eslint/js';
import globals from 'globals';
export default [
  { ignores: ['dist/**', 'offline/**', 'artifacts/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    rules: {
      'no-unused-vars': [
        'error',
        { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true, varsIgnorePattern: '^_' }
      ],
      'no-empty': ['error', { allowEmptyCatch: true }]
    }
  },
  {
    files: ['src/**/*.js'],
    languageOptions: {
      globals: { ...globals.browser, TERRAIN_SOURCE: 'readonly', BAKE_REFLECTION: 'readonly' }
    }
  },
  {
    files: ['tools/*.mjs', 'tests/*.js', 'eslint.config.js'],
    languageOptions: { globals: { ...globals.node } }
  },
  {
    files: [
      'tools/measure.mjs',
      'tools/smoke.mjs',
      'tools/check-radio.mjs',
      'tools/bake.mjs',
      'tools/views.mjs',
      'tests/*.js'
    ],
    languageOptions: { globals: { ...globals.browser } }
  }
];
