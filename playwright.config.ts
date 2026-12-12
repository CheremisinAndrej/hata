import { defineConfig } from '@playwright/test';

// Adapter/unit tests run on saved HTML fixtures; no browser is launched.
// Tests use their own search settings, whatever hata.config.json or HATA_CONFIG the machine has.
process.env.HATA_CONFIG = '';
process.env.HATA_CONFIG_FILE = 'tests/fixtures/hata.config.json';
export default defineConfig({
  testDir: 'tests',
  reporter: [['list']],
  use: { headless: true },
});
