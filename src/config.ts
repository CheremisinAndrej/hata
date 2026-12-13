import { existsSync, readFileSync } from 'node:fs';
import { z } from 'zod';

// Load .env if present (Node >= 21.7). Real environment variables take precedence.
try {
  process.loadEnvFile('.env');
} catch {
  /* no .env */
}

/**
 * What to search for: where you commute to, the flat you want and where to look. Read from the HATA_CONFIG
 * environment variable (the whole JSON, e.g. a GitHub secret), else from hata.config.json (not committed), on top
 * of hata.config.example.json, which documents every field.
 */
const Settings = z.strictObject({ // strict: a misspelt field is an error, not a silent fallback to the example
  destination: z.strictObject({
    name: z.string(), // shown on the map
    to: z.string(), // Russian genitive for "N мин до …": "школы", "работы", "центра"
    emoji: z.string(),
    lat: z.number().nullable(), // null: geocode `address` on the first run
    lon: z.number().nullable(),
    address: z.string(),
  }),
  criteria: z.strictObject({
    minBedrooms: z.number().int().min(0), // 3 = T3 and bigger
    minBathrooms: z.number().int().min(0),
    minAreaM2: z.number().min(0),
    requireGarage: z.boolean(),
    rejectUnknownGarage: z.boolean().default(false), // with requireGarage: no garage in the listing = reject, not "check manually"
    minPrice: z.number().min(0).default(0), // cheaper flats are skipped (0 = no lower limit)
    maxPrice: z.number().positive(),
    maxPriceNegotiable: z.number().positive(), // up to here a flat is shown as "needs negotiation"
    preferredCommuteMin: z.number().positive(),
    hardCommuteMin: z.number().positive(), // beyond this a listing is dropped
  }).refine((c) => c.maxPriceNegotiable >= c.maxPrice, { path: ['maxPriceNegotiable'], message: 'must not be below maxPrice' }),
  // Municipalities / parishes / localities we accept (accent- and case-insensitive substring match).
  // A municipality name covers all of it; distance is then decided by the commute filter, not by names.
  areas: z.array(z.string()).min(1),
  // Search pages per portal (their own URL slugs); listings are then filtered by `areas` and `criteria`.
  searches: z.strictObject({
    imovirtual: z.array(z.string()), // "district/municipality", e.g. "lisboa/amadora"
    casasapo: z.array(z.string()), // municipality, e.g. "amadora"
    trovit: z.array(z.string()), // path, e.g. "/t3-municipio-amadora"
  }),
  morningTrafficFactor: z.number().positive(), // free-flow OSRM time × factor ≈ morning peak (unused with Google Routes)
  imtJovem: z.boolean(), // purchase costs: IMT Jovem exemption (buyers up to 35, first own home)
  contact: z.string(), // goes into the User-Agent so a site owner can reach you
});
export type Settings = z.infer<typeof Settings>;

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
/** `over` on top of `base`, field by field; lists and null replace the base value. */
const merge = (base: Json, over: Json): Json => Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(over)])]
  .map((k) => [k, !(k in over) ? base[k] : isObject(base[k]) && isObject(over[k]) ? merge(base[k], over[k]) : over[k]]));

function parseOwn(text: string, where: string): Json {
  let v: unknown;
  // The parser's own message quotes the text around the mistake: keep it out of (public) logs.
  try { v = JSON.parse(text); } catch { throw new Error(`settings: ${where} is not valid JSON (check commas, quotes and brackets, e.g. on jsonlint.com)`); }
  if (!isObject(v)) throw new Error(`settings: ${where} must be a JSON object: { "destination": …, "criteria": … }`);
  return v;
}

export function loadSettings(env = process.env.HATA_CONFIG, file = process.env.HATA_CONFIG_FILE ?? 'hata.config.json', onGithub = process.env.GITHUB_ACTIONS === 'true'): Settings {
  const example = JSON.parse(readFileSync(new URL('../hata.config.example.json', import.meta.url), 'utf8')) as Json;
  const own = env?.trim() ? parseOwn(env, 'HATA_CONFIG') : existsSync(file) ? parseOwn(readFileSync(file, 'utf8'), file) : null;
  // On GitHub a missing secret must not quietly search for the example flat and post it to your chat.
  if (!own && onGithub) throw new Error('settings: add the HATA_CONFIG repository secret (README, step 5)');
  if (!own) console.warn('no HATA_CONFIG and no hata.config.json: using the example settings (see README, step 4)');
  // Your own address without coordinates: geocode it, never fall back to the example's point.
  if (own && isObject(own.destination) && 'address' in own.destination && !('lat' in own.destination)) Object.assign(own.destination, { lat: null, lon: null });
  // On GitHub the repository itself is a fair default contact for the User-Agent.
  if (own && !('contact' in own) && process.env.GITHUB_REPOSITORY) own.contact = `https://github.com/${process.env.GITHUB_REPOSITORY}`;
  const parsed = Settings.safeParse(own ? merge(example, own) : example);
  if (!parsed.success) throw new Error(`settings: ${parsed.error.issues.map((i) => `${i.path.join('.') || 'top level'}: ${i.message}`).join('; ')}`);
  return parsed.data;
}

const settings = loadSettings();

export const config = {
  ...settings,
  userAgent: `HataMonitor/0.1 (+${settings.contact}; personal apartment search, low rate)`,
  rateLimitMs: { min: 6000, max: 10000 }, // per host
  cacheTtlHours: 12,
  maxRetries: 3,

  telegram: {
    token: process.env.TELEGRAM_BOT_TOKEN ?? '',
    // One or more recipients, comma-separated (each person must press Start in the bot first).
    // Any separator works: "1,2", "1, 2", "1 2", "1;2" or one per line.
    // Words ("Id:") and the bot's own id (the token prefix: a bot can't message itself) are ignored.
    chatIds: (process.env.TELEGRAM_CHAT_ID ?? '').split(/[^-\w@]+/)
      .filter((s) => /^(-?\d+|@\w+)$/.test(s) && s !== (process.env.TELEGRAM_BOT_TOKEN ?? '').split(':')[0]),
    maxItemsPerMessage: 15,
    maxManualItems: Number(process.env.MAX_MANUAL_ITEMS ?? Infinity), // "check manually": all by default
  },

  anthropic: {
    model: 'claude-sonnet-4-6',
    enabled: Boolean(process.env.ANTHROPIC_API_KEY),
  },

  googleMapsKey: process.env.GOOGLE_MAPS_API_KEY ?? '',
  dataDir: process.env.HATA_DATA_DIR ?? 'data',
  logDir: process.env.HATA_LOG_DIR ?? 'logs',
};

/** Portal typology slugs from the smallest wanted flat up: typologies(3, 3) = ['t3', 't4', 't5']. */
export const typologies = (count: number, from = config.criteria.minBedrooms) => Array.from({ length: count }, (_, i) => `t${from + i}`);

export const norm = (s: string | null | undefined) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** No location at all (e.g. some e-mail alerts): treat as unknown, not as outside. */
export const locationUnknown = (...parts: (string | null | undefined)[]) => !norm(parts.join(' '));

export const inTargetArea = (...parts: (string | null | undefined)[]) => {
  const hay = norm(parts.join(' '));
  return config.areas.some((a) => hay.includes(norm(a)));
};
