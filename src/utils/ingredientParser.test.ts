import { describe, expect, it } from 'vitest';
import { SEED_CATALOG } from '../data/seedData';
import { searchCatalog } from './fuzzySearch';
import {
  parseMultilineIngredients,
  parseSingleIngredientLine,
} from './ingredientParser';

describe('ingredientParser + fuzzySearch', () => {
  it('parsea unidades peruanas comunes (g, kg, und, paq, atado, L, ml, botella) y sus alias', () => {
    const p1 = parseSingleIngredientLine('400g pollo', SEED_CATALOG);
    expect(p1?.quantity).toBe(400);
    expect(p1?.unit).toBe('g');
    expect(p1?.ingredientId).toBe('cat-pechuga-pollo');

    const p2 = parseSingleIngredientLine('400 g de pechuga de pollo', SEED_CATALOG);
    expect(p2?.quantity).toBe(400);
    expect(p2?.unit).toBe('g');
    expect(p2?.name).toBe('Pechuga de pollo');
    expect(p2?.ingredientId).toBe('cat-pechuga-pollo');

    const p3 = parseSingleIngredientLine('2 cebollas rojas', SEED_CATALOG);
    expect(p3?.quantity).toBe(2);
    expect(p3?.unit).toBe('und');
    expect(p3?.ingredientId).toBe('cat-cebolla-roja');

    const p4 = parseSingleIngredientLine('1 atado culantro', SEED_CATALOG);
    expect(p4?.quantity).toBe(1);
    expect(p4?.unit).toBe('atado');
    expect(p4?.ingredientId).toBe('cat-culantro');

    const p5 = parseSingleIngredientLine('2 paq fideos', SEED_CATALOG);
    expect(p5?.quantity).toBe(2);
    expect(p5?.unit).toBe('paq');
    expect(p5?.ingredientId).toBe('cat-fideos-largos');

    const p6 = parseSingleIngredientLine('2 litros de leche', SEED_CATALOG);
    expect(p6?.quantity).toBe(2);
    expect(p6?.unit).toBe('L');
    expect(p6?.ingredientId).toBe('cat-leche');

    const p7 = parseSingleIngredientLine('500 ml crema de leche', SEED_CATALOG);
    expect(p7?.quantity).toBe(500);
    expect(p7?.unit).toBe('ml');
    expect(p7?.ingredientId).toBe('cat-crema-leche');

    const p8 = parseSingleIngredientLine('2 botellas vino', SEED_CATALOG);
    expect(p8?.quantity).toBe(2);
    expect(p8?.unit).toBe('botella');
    expect(p8?.ingredientId).toBe('cat-vino');
  });

  it('soporta decimales con punto y coma', () => {
    const dot = parseSingleIngredientLine('1.5 kg papa amarilla', SEED_CATALOG);
    expect(dot?.quantity).toBe(1.5);
    expect(dot?.unit).toBe('kg');
    expect(dot?.ingredientId).toBe('cat-papa-amarilla');

    const comma = parseSingleIngredientLine('2,5 kilos camote', SEED_CATALOG);
    expect(comma?.quantity).toBe(2.5);
    expect(comma?.unit).toBe('kg');
    expect(comma?.ingredientId).toBe('cat-camote');
  });

  it('parsea ítems sin cantidad vinculándolos al catálogo', () => {
    const hielo = parseSingleIngredientLine('hielo', SEED_CATALOG);
    expect(hielo?.quantity).toBeUndefined();
    expect(hielo?.unit).toBeUndefined();
    expect(hielo?.ingredientId).toBe('cat-bolsa-hielo');
    expect(hielo?.category).toBe('Bebidas y hielo');
  });

  it('extrae notas entre paréntesis y con guion', () => {
    const paren = parseSingleIngredientLine('3 paltas (maduras)', SEED_CATALOG);
    expect(paren?.quantity).toBe(3);
    expect(paren?.unit).toBe('und');
    expect(paren?.ingredientId).toBe('cat-palta');
    expect(paren?.note).toBe('maduras');

    const dash = parseSingleIngredientLine('palta - no muy verde', SEED_CATALOG);
    expect(dash?.quantity).toBeUndefined();
    expect(dash?.ingredientId).toBe('cat-palta');
    expect(dash?.note).toBe('no muy verde');
  });

  it('parsea pegado multilínea de WhatsApp con viñetas, numeración y encabezados', () => {
    const whatsappPaste = `
🛒 *Compras — Finde*
*Verduras y frutas*
- 1.5 kg papa amarilla
• 3 paltas (maduras)
* 1 atado culantro
1. 400g pollo
2. hielo
    `;

    const parsed = parseMultilineIngredients(whatsappPaste, SEED_CATALOG);
    expect(parsed).toHaveLength(5);
    expect(parsed[0].ingredientId).toBe('cat-papa-amarilla');
    expect(parsed[0].quantity).toBe(1.5);
    expect(parsed[0].unit).toBe('kg');

    expect(parsed[1].ingredientId).toBe('cat-palta');
    expect(parsed[1].quantity).toBe(3);
    expect(parsed[1].note).toBe('maduras');

    expect(parsed[2].ingredientId).toBe('cat-culantro');
    expect(parsed[2].unit).toBe('atado');

    expect(parsed[3].ingredientId).toBe('cat-pechuga-pollo');
    expect(parsed[3].quantity).toBe(400);
    expect(parsed[3].unit).toBe('g');

    expect(parsed[4].ingredientId).toBe('cat-bolsa-hielo');
    expect(parsed[4].quantity).toBeUndefined();
  });

  it('vincula errores de dedo y ausencia de tildes usando fuse.js ("plyo", "limon", "aji", "ceboya")', () => {
    const plyoResults = searchCatalog(SEED_CATALOG, 'plyo', 5);
    expect(plyoResults.some((item) => item.id === 'cat-pechuga-pollo')).toBe(true);

    const parsedPlyo = parseSingleIngredientLine('500g plyo', SEED_CATALOG);
    expect(parsedPlyo?.ingredientId).toBe('cat-pechuga-pollo');
    expect(parsedPlyo?.category).toBe('Carnes y aves');

    const parsedLimon = parseSingleIngredientLine('6 limon', SEED_CATALOG);
    expect(parsedLimon?.ingredientId).toBe('cat-limon');
    expect(parsedLimon?.name).toBe('Limón');

    const ajiResults = searchCatalog(SEED_CATALOG, 'aji', 5);
    expect(ajiResults.some((item) => item.id === 'cat-aji-amarillo')).toBe(true);

    const ceboyaResults = searchCatalog(SEED_CATALOG, 'ceboya', 5);
    expect(ceboyaResults.some((item) => item.id === 'cat-cebolla-roja')).toBe(true);

    // Custom unknown ingredient should NOT falsely link to an unrelated catalog item
    const custom = parseSingleIngredientLine('1 frasco salsa teriyaki artesanal', SEED_CATALOG);
    expect(custom?.matchedCatalog).toBe(false);
    expect(custom?.ingredientId).toBeUndefined();
  });
});
