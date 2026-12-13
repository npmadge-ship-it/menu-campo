import { describe, expect, it, vi } from 'vitest';
import { SEED_CATALOG, createInitialAppData } from '../data/seedData';
import { aggregateShoppingList } from '../utils/shoppingAggregator';
import {
  AiPlannerError,
  applyMappedAiPlanToTrip,
  generateMenuPlanFromText,
  matchCatalogStrict,
  testGeminiApiKey,
} from './aiMenuPlanner';

function makeFetchResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('aiMenuPlanner (Gemini gemini-3.5-flash-lite)', () => {
  it('parses valid Gemini JSON, sends x-goog-api-key header, and omits all forbidden sampling params', async () => {
    const initial = createInitialAppData();
    const trip = initial.trips[0];

    const geminiPayload = {
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  days: [
                    {
                      label: 'Día 1',
                      almuerzo: {
                        title: 'Parrilla de entraña con choclo',
                        tags: ['Parrilla'],
                        ingredients: [
                          {
                            name: 'entraña',
                            quantity: 500,
                            unit: 'g',
                            category: 'Carnes y aves',
                          },
                          {
                            name: 'choclo',
                            quantity: 2,
                            unit: 'und',
                            category: 'Verduras y frutas',
                          },
                        ],
                      },
                    },
                  ],
                  extras: [
                    {
                      name: 'Salsa criolla especial',
                      quantity: 1,
                      unit: 'paq',
                      category: 'Abarrotes y granos',
                    },
                  ],
                }),
              },
            ],
          },
        },
      ],
    };

    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeFetchResponse(200, geminiPayload)
    );

    const mapped = await generateMenuPlanFromText({
      text: 'Parrilla de entraña con choclo y salsa criolla especial',
      apiKey: 'AIzaTestFakeKeyOnlyForUnitTest',
      catalog: SEED_CATALOG,
      existingTrip: trip,
      mode: 'append',
      fetchFn: mockFetch,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(String(url)).toContain('gemini-3.5-flash-lite:generateContent');
    // Key must NEVER be in URL query string
    expect(String(url)).not.toContain('key=');
    expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'AIzaTestFakeKeyOnlyForUnitTest'
    );

    // Strictly verify NO forbidden sampling params are sent to gemini-3.5-flash-lite
    const sentBody = JSON.parse(String(init?.body));
    expect(sentBody.generationConfig).toBeDefined();
    expect(sentBody.generationConfig.temperature).toBeUndefined();
    expect(sentBody.generationConfig.topP).toBeUndefined();
    expect(sentBody.generationConfig.topK).toBeUndefined();
    expect(sentBody.generationConfig.frequencyPenalty).toBeUndefined();
    expect(sentBody.generationConfig.presencePenalty).toBeUndefined();
    expect(sentBody.generationConfig.responseMimeType).toBe('application/json');
    expect(sentBody.generationConfig.responseSchema).toBeDefined();

    expect(mapped.days).toHaveLength(1);
    expect(mapped.days[0].almuerzo.tag).toBe('Parrilla · Parrilla de entraña con choclo');
    // Matched existing catalog items
    expect(mapped.days[0].almuerzo.ingredients[0].ingredientId).toBe('cat-entrana');
    expect(mapped.days[0].almuerzo.ingredients[1].ingredientId).toBe('cat-choclo');
    // Created new catalog item for unknown ingredient
    expect(mapped.newCatalogItems).toHaveLength(1);
    expect(mapped.newCatalogItems[0].name).toBe('Salsa criolla especial');
    expect(mapped.newCatalogItems[0].category).toBe('Abarrotes y granos');
  });

  it('uses strict fuzzy matching (score <= 0.25) to reject false positives like salmón -> limón', () => {
    // Catalog without Salmón so we can verify "salmón" does NOT falsely match "Limón"
    const catalogWithoutSalmon = SEED_CATALOG.filter((c) => c.id !== 'cat-salmon');
    const falseHit = matchCatalogStrict('salmón', catalogWithoutSalmon);
    expect(falseHit).toBeNull();

    // Exact/close matches still succeed
    const goodHit = matchCatalogStrict('pechuga de pollo', SEED_CATALOG);
    expect(goodHit?.id).toBe('cat-pechuga-pollo');
  });

  it('throws invalid_json on corrupt Gemini JSON', async () => {
    const initial = createInitialAppData();
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeFetchResponse(200, {
        candidates: [{ content: { parts: [{ text: '{not valid json' }] } }],
      })
    );

    await expect(
      generateMenuPlanFromText({
        text: 'Pollo y papas',
        apiKey: 'AIzaTestFake',
        catalog: SEED_CATALOG,
        existingTrip: initial.trips[0],
        mode: 'append',
        fetchFn: mockFetch,
      })
    ).rejects.toMatchObject({ code: 'invalid_json' });
  });

  it('handles 401 invalid key, 429 rate limit, and AbortError timeout cleanly', async () => {
    const initial = createInitialAppData();

    const fetch401 = vi.fn<typeof fetch>().mockResolvedValue(
      makeFetchResponse(401, { error: { message: 'API key not valid' } })
    );
    await expect(
      generateMenuPlanFromText({
        text: 'Pollo',
        apiKey: 'bad-key',
        catalog: SEED_CATALOG,
        existingTrip: initial.trips[0],
        mode: 'append',
        fetchFn: fetch401,
      })
    ).rejects.toMatchObject({ code: 'invalid_key' });

    const fetch429 = vi.fn<typeof fetch>().mockResolvedValue(
      makeFetchResponse(429, { error: { message: 'Quota exceeded' } })
    );
    await expect(
      generateMenuPlanFromText({
        text: 'Pollo',
        apiKey: 'valid-key',
        catalog: SEED_CATALOG,
        existingTrip: initial.trips[0],
        mode: 'append',
        fetchFn: fetch429,
      })
    ).rejects.toMatchObject({ code: 'rate_limited' });

    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    const fetchTimeout = vi.fn<typeof fetch>().mockRejectedValue(abortErr);
    await expect(
      generateMenuPlanFromText({
        text: 'Pollo',
        apiKey: 'valid-key',
        catalog: SEED_CATALOG,
        existingTrip: initial.trips[0],
        mode: 'append',
        fetchFn: fetchTimeout,
      })
    ).rejects.toMatchObject({ code: 'timeout' });
  });

  it('preserves Delta-Safe shoppingState when appending AI plan days so increased items uncheck & flag Actualizado', async () => {
    const initial = createInitialAppData();
    const baseTrip = initial.trips[0];

    // Check off Pechuga de pollo (currently 1600g)
    const beforeItems = aggregateShoppingList(baseTrip, initial.basics, SEED_CATALOG);
    const polloBefore = beforeItems.find((i) => i.ingredientId === 'cat-pechuga-pollo')!;
    const tripWithCheckedPollo = {
      ...baseTrip,
      shoppingState: {
        ...baseTrip.shoppingState,
        [polloBefore.key]: {
          checked: true,
          checkedQuantitySnapshot: polloBefore.quantitySignature,
          checkedAt: '2026-12-13T10:00:00Z',
        },
      },
    };

    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeFetchResponse(200, {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    days: [
                      {
                        almuerzo: {
                          title: 'Pollo saltado',
                          ingredients: [
                            {
                              name: 'pechuga de pollo',
                              quantity: 400,
                              unit: 'g',
                              category: 'Carnes y aves',
                            },
                          ],
                        },
                      },
                    ],
                    extras: [],
                  }),
                },
              ],
            },
          },
        ],
      })
    );

    const mapped = await generateMenuPlanFromText({
      text: 'Agregar un día más de pollo saltado',
      apiKey: 'AIzaTestFake',
      catalog: SEED_CATALOG,
      existingTrip: tripWithCheckedPollo,
      mode: 'append',
      fetchFn: mockFetch,
    });

    const updatedTrip = applyMappedAiPlanToTrip(
      tripWithCheckedPollo,
      mapped,
      'append'
    );
    expect(updatedTrip.days).toHaveLength(baseTrip.days.length + 1);

    const afterItems = aggregateShoppingList(updatedTrip, initial.basics, SEED_CATALOG);
    const polloAfter = afterItems.find((i) => i.ingredientId === 'cat-pechuga-pollo')!;
    expect(polloAfter.displayQuantity).toBe('2 kg');
    expect(polloAfter.checked).toBe(false);
    expect(polloAfter.isUpdated).toBe(true);
    expect(polloAfter.previouslyBoughtDisplay).toBe('1.6 kg');
    expect(polloAfter.deltaRemainingDisplay).toBe('+400 g');
  });

  it('validates Gemini API key with zero-cost GET endpoint', async () => {
    const okFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeFetchResponse(200, { name: 'models/gemini-3.5-flash-lite' })
    );
    const ok = await testGeminiApiKey('AIzaFakeOk', okFetch);
    expect(ok.status).toBe('valid');
    expect(okFetch.mock.calls[0][1]?.method).toBe('GET');

    const badFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeFetchResponse(403, {})
    );
    const bad = await testGeminiApiKey('AIzaFakeBad', badFetch);
    expect(bad.status).toBe('invalid_key');

    const rateFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeFetchResponse(429, {})
    );
    const rate = await testGeminiApiKey('AIzaFakeRate', rateFetch);
    expect(rate.status).toBe('rate_limited');

    // Ensure AiPlannerError class works as Error
    const err = new AiPlannerError('error', 'boom');
    expect(err instanceof Error).toBe(true);
  });
});
