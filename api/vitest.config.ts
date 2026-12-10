import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig(async () => ({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          MIGRATIONS: await readD1Migrations('./migrations'),
          SESSION_SECRET: 'test-secret-test-secret-test-secret-1234',
          OPENROUTER_API_KEY: 'test-key',
          STT_API_KEY: 'test-key',
          TTS_API_KEY: 'test-key',
          PICTURES_API_KEY: 'test-key',
          TURNS_PER_DAY: '5',
          VOICE_REPLIES_PER_MONTH: '3',
        },
      },
    }),
  ],
  test: { setupFiles: ['./test/setup.ts'] },
}));
