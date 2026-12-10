// CommonJS on purpose: package.json has no "type": "module", and an ESM config file triggers a
// Node MODULE_TYPELESS_PACKAGE_JSON warning on every run.
const js = require('@eslint/js');
const globals = require('globals');
const reactHooks = require('eslint-plugin-react-hooks');
const reactRefreshModule = require('eslint-plugin-react-refresh');

const reactRefresh = reactRefreshModule.default || reactRefreshModule;

module.exports = [
  {
    ignores: ['dist/**', 'node_modules/**', 'audit/**', 'public/**', 'coverage/**', '.vercel/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx,mjs,cjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // ESLint 10 tracks JSX references; `React` imports are unused under the automatic JSX runtime.
      'no-unused-vars': ['warn', { varsIgnorePattern: '^(_|React$)', argsIgnorePattern: '^_', caughtErrors: 'none' }],
    },
  },
  {
    files: ['**/*.cjs', 'eslint.config.js', 'tailwind.config.js', 'postcss.config.js'],
    languageOptions: { sourceType: 'commonjs' },
  },
  {
    files: ['tests/**', '**/*.test.{js,jsx,mjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.vitest } },
  },
];
