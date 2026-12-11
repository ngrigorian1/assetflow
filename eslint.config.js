const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: [
      '.claude/**',
      'dist/*',
      'design/*',
      '.expo/*',
      'coverage/*',
      'supabase/functions/*/index.ts',
      'supabase/functions/_shared/openai.ts',
      'supabase/functions/ingest-email/webhook.ts',
    ],
  },
]);
