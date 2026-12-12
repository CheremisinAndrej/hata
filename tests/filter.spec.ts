import { expect, test } from '@playwright/test';
import { classify } from '../src/filter.ts';
import { mk } from './helpers.ts';

test.describe('criteria filter', () => {
  test('full match within budget', () => {
    expect(classify(mk()).verdict).toBe('match');
  });
  test('415k < price <= 430k is flagged for negotiation', () => {
    const c = classify(mk({ price: 425000 }));
    expect(c.verdict).toBe('negotiate');
  });
  test('price above 430k is rejected', () => {
    expect(classify(mk({ price: 430001 })).verdict).toBe('reject');
  });
  test('unknown garage goes to manual check, not reject', () => {
    const c = classify(mk({ garage: null }));
    expect(c.verdict).toBe('manual');
    expect(c.reasons).toContain('гараж');
  });
  test('known missing garage is rejected', () => {
    expect(classify(mk({ garage: false })).verdict).toBe('reject');
  });
  test('one bathroom is rejected, unknown bathrooms is manual', () => {
    expect(classify(mk({ bathrooms: 1 })).verdict).toBe('reject');
    expect(classify(mk({ bathrooms: null })).verdict).toBe('manual');
  });
  test('T3 and bigger pass, T2 is rejected', () => {
    expect(classify(mk({ bedrooms: 2 })).verdict).toBe('reject');
    expect(classify(mk({ bedrooms: 4 })).verdict).toBe('match');
    expect(classify(mk({ bedrooms: 6 })).verdict).toBe('match');
  });
  test('Odivelas is in the area, Cascais is not', () => {
    expect(classify(mk({ municipality: 'Odivelas', neighborhood: 'Pontinha' })).verdict).toBe('match');
    expect(classify(mk({ municipality: 'Cascais', neighborhood: 'Carcavelos' })).verdict).toBe('reject');
  });
  test('outside target area is rejected; accents do not matter', () => {
    expect(classify(mk({ neighborhood: 'Arroios', municipality: 'Lisboa' })).verdict).toBe('reject');
    expect(classify(mk({ neighborhood: 'Alges', municipality: 'Oeiras' })).verdict).toBe('match');
    expect(classify(mk({ neighborhood: 'Queluz e Belas', municipality: 'Sintra' })).verdict).toBe('match');
  });
  test('commute beyond hard limit is rejected', () => {
    expect(classify(mk({ commute_min: 40 })).verdict).toBe("reject");
  });
});

test.describe('area and commute thresholds', () => {
  test('area below 90 m2 is rejected, unknown area is manual', () => {
    expect(classify(mk({ area_m2: 89 })).verdict).toBe('reject');
    expect(classify(mk({ area_m2: 90 })).verdict).toBe('match');
    expect(classify(mk({ area_m2: null })).verdict).toBe('manual');
  });
  test('commute up to 20 min is not flagged as a minus', async () => {
    const { ruleBasedProsCons } = await import('../src/summarize.ts');
    expect(ruleBasedProsCons(mk({ commute_min: 19 }))).not.toContain('дорога');
    expect(ruleBasedProsCons(mk({ commute_min: 22 }))).toContain('дорога 22 мин');
  });
});

test.describe('location and listing age', () => {
  test('no location at all goes to manual check; Tercena and Benfica are in the area', () => {
    expect(classify(mk({ municipality: null, neighborhood: null, address: null })).verdict).toBe('manual');
    expect(classify(mk({ municipality: 'Oeiras', neighborhood: 'Tercena' })).verdict).toBe('match');
    expect(classify(mk({ municipality: 'Lisboa', neighborhood: 'Benfica' })).verdict).toBe('match');
    expect(classify(mk({ municipality: 'Lisboa', neighborhood: 'Parque das Nações' })).verdict).toBe('reject');
  });
  test('days on market: portal date first, else our first sighting', async () => {
    const { listedLine } = await import('../src/summarize.ts');
    const now = Date.parse('2026-10-07T08:00:00Z');
    expect(listedLine({ listed_since: '2026-09-07T10:00:00Z', first_seen: '2026-10-07T07:00:00Z' }, now)).toBe('📅 в продаже 29 дн.');
    expect(listedLine({ listed_since: '2026-06-01T00:00:00Z', first_seen: '2026-10-07T07:00:00Z' }, now)).toContain('повод торговаться');
    expect(listedLine({ listed_since: null, first_seen: '2026-10-01T07:00:00Z' }, now)).toBe('📅 в продаже ≥ 6 дн. (столько видим мы)');
  });
});

test('Sintra and Mem Martins are in the area; 30 min is allowed but flagged', async () => {
  expect(classify(mk({ municipality: 'Sintra', neighborhood: 'Algueirão-Mem Martins', commute_min: 30 })).verdict).toBe('match');
  expect(classify(mk({ municipality: 'Sintra', neighborhood: 'Sintra', commute_min: 34 })).verdict).toBe('match');
  const { ruleBasedProsCons } = await import('../src/summarize.ts');
  expect(ruleBasedProsCons(mk({ commute_min: 30 }))).toContain('дорога 30 мин');
});

test('houses from alerts are rejected, apartments with "casas de banho" are not', () => {
  expect(classify(mk({ title: 'Moradia T3 em Belas' })).verdict).toBe('reject');
  expect(classify(mk({ title: 'Apartamento T3 com 2 casas de banho' })).verdict).toBe('match');
});

test('✅ all criteria: lift, garage, T3+, 2+ bathrooms, under 20 min; unknown counts as no', async () => {
  const { allCriteria } = await import('../src/filter.ts');
  const ok = mk({ elevator: true, garage: true, bedrooms: 3, bathrooms: 2, commute_min: 19 });
  expect(allCriteria(ok)).toBe(true);
  expect(allCriteria({ ...ok, commute_min: 20 })).toBe(false);
  expect(allCriteria({ ...ok, elevator: null })).toBe(false);
  expect(allCriteria({ ...ok, bathrooms: 1 })).toBe(false);
  expect(allCriteria({ ...ok, bedrooms: 2 })).toBe(false);
  expect(allCriteria({ ...ok, garage: false })).toBe(false);
  expect(allCriteria({ ...ok, commute_min: null })).toBe(false);
});

test.describe('search settings', () => {
  const load = async (own: unknown, onGithub = false) => (await import('../src/config.ts')).loadSettings(typeof own === 'string' ? own : JSON.stringify(own), 'no-such-file.json', onGithub);

  test('own settings override the example field by field', async () => {
    const s = await load({ destination: { to: 'школы', lat: 1.5, lon: 2.5 }, criteria: { minBedrooms: 4 }, areas: ['Cascais'] });
    expect(s.destination).toMatchObject({ to: 'школы', lat: 1.5, lon: 2.5 });
    expect(s.destination.name).toBeTruthy(); // from hata.config.example.json
    expect(s.criteria.minBedrooms).toBe(4);
    expect(s.criteria.maxPrice).toBeGreaterThan(0);
    expect(s.areas).toEqual(['Cascais']); // lists are replaced, not merged
  });

  test('an own address is never paired with the example\'s coordinates', async () => {
    expect((await load({ destination: { address: 'Rua X 1, Porto' } })).destination).toMatchObject({ lat: null, lon: null });
    expect((await load({ destination: { address: 'Rua X 1, Porto', lat: null, lon: null } })).destination.lat).toBeNull();
    expect((await load({ destination: { address: 'Rua X 1, Porto', lat: 41.15, lon: -8.61 } })).destination.lat).toBe(41.15);
  });

  test('mistakes are errors that name the field and never quote the text', async () => {
    await expect(load({ criteria: { maxPrice: 'cheap' } })).rejects.toThrow(/criteria\.maxPrice/);
    await expect(load({ criteria: { maxprice: 900000 } })).rejects.toThrow(/criteria/); // misspelt field
    await expect(load({ area: ['Porto'] })).rejects.toThrow(/settings/);
    await expect(load({ criteria: { maxPrice: 500000 } })).rejects.toThrow(/maxPriceNegotiable/); // ceiling below the budget
    await expect(load(['Porto'])).rejects.toThrow(/JSON object/);
    const bad = await load('{"areas": ["Segredo",]}').catch((e: Error) => e.message);
    expect(bad).toContain('HATA_CONFIG is not valid JSON');
    expect(bad).not.toContain('Segredo');
  });

  test('on GitHub missing settings stop the run', async () => {
    const { loadSettings } = await import('../src/config.ts');
    expect(() => loadSettings('', 'no-such-file.json', true)).toThrow(/HATA_CONFIG repository secret/);
    expect(loadSettings('', 'no-such-file.json', false).areas.length).toBeGreaterThan(0); // locally: the example
  });

  test('portal searches follow the settings (these are the owner\'s old searches)', async () => {
    const { typologies } = await import('../src/config.ts');
    const { imovirtual } = await import('../src/adapters/imovirtual.ts');
    const { casasapo } = await import('../src/adapters/casasapo.ts');
    const { trovit, municipalityOf } = await import('../src/adapters/trovit.ts');
    expect(typologies(3)).toEqual(['t3', 't4', 't5']);
    expect(imovirtual.searchUrls()).toHaveLength(15);
    expect(imovirtual.searchUrls()[0]).toContain('/apartamento,t3/lisboa/amadora?priceMax=430000&');
    const sapo = casasapo.searchUrls();
    expect(sapo).toHaveLength(20);
    expect(sapo[0]).toContain('/comprar-apartamentos/t3/amadora/');
    expect(sapo.at(-1)).toContain('/t6-ou-superior/odivelas/');
    expect(trovit.searchUrls().map(municipalityOf)).toEqual(['Amadora', 'Oeiras', 'Sintra', 'Odivelas', 'Lisboa', 'Amadora', 'Oeiras', 'Sintra']);
    expect(municipalityOf('https://casa.trovit.pt/t3-benfica-lisboa/2')).toBe('Lisboa'); // the parish page belongs to Lisboa
    expect(municipalityOf('https://casa.trovit.pt/t2-municipio-vila-nova-de-gaia')).toBe('Vila Nova De Gaia');
  });

  test('the swipe app gets the destination and the ✅ rule in words', async () => {
    const { appMeta } = await import('../src/worker-sync.ts');
    expect(appMeta({ lat: 38.74, lon: -9.22 })).toEqual({ n: 'Test School', to: 'школы', e: '🏫', g: [38.74, -9.22],
      ok: 'лифт · гараж · T3 и больше · от 2 санузлов · до школы меньше 20 мин' });
    expect(appMeta(null).g).toBeNull(); // address not geocoded yet: no pin, the rest still shown
  });
});
