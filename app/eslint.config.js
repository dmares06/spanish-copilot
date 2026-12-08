const expo = require('eslint-config-expo/flat');
const { defineConfig } = require('eslint/config');

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', '.expo/*'] },
  // Apostrophes in text are fine in React Native; the rule exists for HTML.
  { rules: { 'react/no-unescaped-entities': 'off' } },
]);
