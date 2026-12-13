import type {
  AppData,
  CatalogItem,
  Combo,
  HouseBasic,
  MealRecipe,
  ShoppingPriceEstimate,
  Trip,
} from '../types';

export const LEGACY_SEED_TRIP_ID = 'trip-finde-campo';
export const SEED_TRIP_6D_ID = 'trip-semana-campo-6d';
export const CURRENT_DATA_VERSION = 4;

export const GENERAL_CHICKEN_NOTE =
  'Pechuga descongelada: descongelar en refrigeradora 24 h antes y secar con papel toalla antes de cocinar.';

export const IN_HOUSE_BASE_NOTES =
  'Papel aluminio, iniciador, fósforos, salsas base, aceite, sal, pimienta, vinagre y especias básicas.';

export const YOGURT_GRIEGO_CATALOG_ITEM: CatalogItem = {
  id: 'cat-yogurt-griego',
  name: 'Yogurt griego natural chico',
  category: 'Lácteos y huevos',
  defaultUnit: 'und',
  defaultEstimate: {
    purchaseFormat: '1 pote chico',
    checkoutPrice: 5.5,
    proratedPrice: 5.5,
    buyNote: 'Extra opcional para D3 cena y D6 almuerzo/cena.',
    optional: true,
  },
};

export const SEED_6D_SHOPPING_ESTIMATES: Record<string, ShoppingPriceEstimate> = {
  // Carnes y aves (Carnes y Embutidos)
  'id:cat-pechuga-pollo': {
    purchaseFormat: '1.6 kg (bandejas/granel)',
    checkoutPrice: 40.0,
    proratedPrice: 40.0,
    buyNote: 'Descongelada; porcionar al llegar.',
  },
  'id:cat-carne-molida': {
    purchaseFormat: '700 g (carnicería/granel)',
    checkoutPrice: 25.2,
    proratedPrice: 24.1,
    buyNote: '~S/ 36/kg (~20% grasa). Armar 2 burgers el D1 y congelar.',
  },
  'id:cat-hot-dog': {
    purchaseFormat: '1 paq 200–250 g (~5 und)',
    checkoutPrice: 9.5,
    proratedPrice: 7.6,
    buyNote: 'Sobra 1 und.',
  },
  'id:cat-chorizo-parrillero': {
    purchaseFormat: '1 paq ~400–500 g (4 und)',
    checkoutPrice: 21.0,
    proratedPrice: 21.0,
    buyNote: '2 almuerzo + 2 cena.',
  },
  'id:cat-tocino': {
    purchaseFormat: '1 paq 250 g (o al peso)',
    checkoutPrice: 21.0,
    proratedPrice: 21.0,
    buyNote: '100 g D4 + 80 g D2 + 70 g D5.',
  },

  // Verduras y frutas
  'id:cat-papa-blanca': {
    purchaseFormat: '1 kg',
    checkoutPrice: 4.5,
    proratedPrice: 4.05,
    volatile: true,
    buyNote: 'D1 sartén; D3 air fryer.',
  },
  'id:cat-lechuga': {
    purchaseFormat: '1 und',
    checkoutPrice: 4.5,
    proratedPrice: 4.5,
    buyNote: 'Lavar, secar y guardar en táper.',
  },
  'id:cat-tomate': {
    purchaseFormat: '1 kg',
    checkoutPrice: 6.0,
    proratedPrice: 6.0,
    volatile: true,
    buyNote: 'Maduración escalonada.',
  },
  'id:cat-cebolla-roja': {
    purchaseFormat: '0.9 kg',
    checkoutPrice: 4.5,
    proratedPrice: 4.5,
    volatile: true,
    buyNote: 'Cubre toda la semana.',
  },
  'id:cat-limon': {
    purchaseFormat: '0.5 kg (~12 und)',
    checkoutPrice: 4.0,
    proratedPrice: 4.0,
    volatile: true,
    buyNote: 'Refuerzo incluido para 6 días.',
  },
  'id:cat-aji-limo': {
    purchaseFormat: '~100 g (3–4 und)',
    checkoutPrice: 1.5,
    proratedPrice: 1.5,
    volatile: true,
    buyNote: 'Ají limo o amarillo. Para salsa criolla, tacu tacu y bowl.',
  },
  'id:cat-ajo': {
    purchaseFormat: '1 cabeza',
    checkoutPrice: 2.5,
    proratedPrice: 2.0,
    volatile: true,
    buyNote: 'Para sofrito y aderezos.',
  },
  'id:cat-palta': {
    purchaseFormat: '1.1 kg (4 und)',
    checkoutPrice: 13.2,
    proratedPrice: 13.2,
    volatile: true,
    buyNote: '1 madura (D3), 1 pintona (D4), 2 verdes (D6).',
  },
  'id:cat-pimiento': {
    purchaseFormat: '0.4 kg (2 und)',
    checkoutPrice: 4.0,
    proratedPrice: 4.0,
    volatile: true,
    buyNote: 'D3 y D6.',
  },
  'id:cat-choclo': {
    purchaseFormat: '2 und',
    checkoutPrice: 7.0,
    proratedPrice: 7.0,
    volatile: true,
    buyNote: 'Reservar 1 desgranado para D6.',
  },
  'id:cat-culantro': {
    purchaseFormat: '1 atado',
    checkoutPrice: 2.0,
    proratedPrice: 1.5,
    buyNote: 'Secar bien y usar en D3/D5/D6.',
  },

  // Lácteos y huevos
  'id:cat-huevos': {
    purchaseFormat: '1 caja x 6 und',
    checkoutPrice: 7.5,
    proratedPrice: 5.0,
    buyNote: 'Sobran 2 und.',
  },
  'id:cat-queso-edam': {
    purchaseFormat: '350 g al peso (fiambrería)',
    checkoutPrice: 20.5,
    proratedPrice: 20.5,
    buyNote: '~S/ 58.50/kg; cero merma.',
  },
  'id:cat-queso-parmesano': {
    purchaseFormat: '1 sobre 35–40 g',
    checkoutPrice: 6.5,
    proratedPrice: 6.5,
    buyNote: 'Uso completo en D2.',
  },
  'id:cat-mantequilla': {
    purchaseFormat: '1 barra 200 g',
    checkoutPrice: 11.5,
    proratedPrice: 5.75,
    buyNote: 'D1, D2, D3, D4.',
  },
  'id:cat-yogurt-griego': {
    purchaseFormat: '1 pote chico',
    checkoutPrice: 5.5,
    proratedPrice: 5.5,
    buyNote: 'Extra opcional para D3 cena y D6 almuerzo/cena.',
    optional: true,
  },

  // Abarrotes y granos
  'id:cat-frejol-canario': {
    purchaseFormat: '1 bolsa 500 g',
    checkoutPrice: 8.5,
    proratedPrice: 6.0,
    buyNote: 'Quedan 150 g secos sin abrir.',
  },
  'id:cat-arroz': {
    purchaseFormat: '1 bolsa 750 g',
    checkoutPrice: 4.5,
    proratedPrice: 3.0,
    buyNote: '300 g D4 + 200 g D6.',
  },
  'id:cat-fideos-largos': {
    purchaseFormat: '1 paq 500 g',
    checkoutPrice: 4.8,
    proratedPrice: 2.4,
    buyNote: 'Quedan 250 g secos.',
  },
  'id:cat-salsa-tomate': {
    purchaseFormat: '2 sobres ~200 g',
    checkoutPrice: 7.0,
    proratedPrice: 7.0,
    buyNote: 'Evita que la pasta quede seca en D2.',
  },
  'id:cat-chimichurri': {
    purchaseFormat: '1 frasco ~220 g',
    checkoutPrice: 12.0,
    proratedPrice: 6.0,
    buyNote: 'S/ 0 si ya está en tus salsas de casa.',
  },

  // Panadería y congelados
  'id:cat-pan-hot-dog': {
    purchaseFormat: '1 bolsa x 6 und',
    checkoutPrice: 8.5,
    proratedPrice: 8.5,
    buyNote: '4 en D1 + 2 en D5.',
  },
  'id:cat-pan-hamburguesa': {
    purchaseFormat: '1 bolsa x 4 und',
    checkoutPrice: 11.5,
    proratedPrice: 11.5,
    buyNote: '2 en D2 + 2 en D5.',
  },
  'id:cat-tortillas-wraps': {
    purchaseFormat: '1 paq x 8–10 und (XL)',
    checkoutPrice: 13.5,
    proratedPrice: 10.8,
    buyNote: 'Formato grande para burritos D6.',
  },

  // Básicos de casa / Parrilla
  'id:cat-palitos-brocheta': {
    purchaseFormat: '1 paq x 50–100 und',
    checkoutPrice: 5.0,
    proratedPrice: 0.5,
    buyNote: 'Remanente seco.',
  },
  'id:cat-carbon': {
    purchaseFormat: '1 bolsa 3 kg',
    checkoutPrice: 16.0,
    proratedPrice: 16.0,
    buyNote: 'Alcanza para ambas parrillas al ir papas al air fryer.',
  },
};

function withEstimate(item: CatalogItem): CatalogItem {
  const est = SEED_6D_SHOPPING_ESTIMATES[`id:${item.id}`];
  return est ? { ...item, defaultEstimate: { ...est } } : item;
}

const RAW_SEED_CATALOG: CatalogItem[] = [
  // Carnes y aves (15)
  { id: 'cat-pechuga-pollo', name: 'Pechuga de pollo', category: 'Carnes y aves', defaultUnit: 'g' },
  { id: 'cat-pierna-pollo', name: 'Pierna/encuentro de pollo', category: 'Carnes y aves', defaultUnit: 'g' },
  { id: 'cat-pollo-entero', name: 'Pollo entero', category: 'Carnes y aves', defaultUnit: 'und' },
  { id: 'cat-lomo-fino', name: 'Lomo fino', category: 'Carnes y aves', defaultUnit: 'g' },
  { id: 'cat-bife-ancho', name: 'Bife ancho', category: 'Carnes y aves', defaultUnit: 'g' },
  { id: 'cat-entrana', name: 'Entraña', category: 'Carnes y aves', defaultUnit: 'g' },
  { id: 'cat-picana', name: 'Picaña', category: 'Carnes y aves', defaultUnit: 'g' },
  { id: 'cat-carne-molida', name: 'Carne molida', category: 'Carnes y aves', defaultUnit: 'g' },
  { id: 'cat-chuleta-cerdo', name: 'Chuleta de cerdo', category: 'Carnes y aves', defaultUnit: 'g' },
  { id: 'cat-panceta', name: 'Panceta', category: 'Carnes y aves', defaultUnit: 'g' },
  { id: 'cat-chorizo-parrillero', name: 'Chorizo parrillero', category: 'Carnes y aves', defaultUnit: 'und' },
  { id: 'cat-morcilla', name: 'Morcilla', category: 'Carnes y aves', defaultUnit: 'paq' },
  { id: 'cat-hot-dog', name: 'Hot dog', category: 'Carnes y aves', defaultUnit: 'und' },
  { id: 'cat-jamon-ingles', name: 'Jamón inglés', category: 'Carnes y aves', defaultUnit: 'g' },
  { id: 'cat-tocino', name: 'Tocino', category: 'Carnes y aves', defaultUnit: 'g' },

  // Pescados y mariscos (5)
  { id: 'cat-pescado-blanco', name: 'Filete de pescado blanco', category: 'Pescados y mariscos', defaultUnit: 'g' },
  { id: 'cat-salmon', name: 'Salmón', category: 'Pescados y mariscos', defaultUnit: 'g' },
  { id: 'cat-atun-lata', name: 'Atún en lata', category: 'Pescados y mariscos', defaultUnit: 'und' },
  { id: 'cat-langostinos', name: 'Langostinos', category: 'Pescados y mariscos', defaultUnit: 'g' },
  { id: 'cat-pota-calamar', name: 'Pota/calamar', category: 'Pescados y mariscos', defaultUnit: 'g' },

  // Verduras y frutas (33)
  { id: 'cat-papa-amarilla', name: 'Papa amarilla', category: 'Verduras y frutas', defaultUnit: 'g' },
  { id: 'cat-papa-blanca', name: 'Papa blanca', category: 'Verduras y frutas', defaultUnit: 'g' },
  { id: 'cat-papa-coctel', name: 'Papa cóctel', category: 'Verduras y frutas', defaultUnit: 'kg' },
  { id: 'cat-camote', name: 'Camote', category: 'Verduras y frutas', defaultUnit: 'kg' },
  { id: 'cat-yuca', name: 'Yuca', category: 'Verduras y frutas', defaultUnit: 'kg' },
  { id: 'cat-choclo', name: 'Choclo', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-cebolla-roja', name: 'Cebolla roja', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-cebolla-blanca', name: 'Cebolla blanca', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-cebolla-china', name: 'Cebolla china', category: 'Verduras y frutas', defaultUnit: 'atado' },
  { id: 'cat-ajo', name: 'Ajo', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-tomate', name: 'Tomate', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-palta', name: 'Palta', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-limon', name: 'Limón', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-aji-amarillo', name: 'Ají amarillo', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-aji-limo', name: 'Ají limo', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-rocoto', name: 'Rocoto', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-culantro', name: 'Culantro', category: 'Verduras y frutas', defaultUnit: 'atado' },
  { id: 'cat-perejil', name: 'Perejil', category: 'Verduras y frutas', defaultUnit: 'atado' },
  { id: 'cat-kion', name: 'Kion', category: 'Verduras y frutas', defaultUnit: 'g' },
  { id: 'cat-lechuga', name: 'Lechuga', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-espinaca', name: 'Espinaca', category: 'Verduras y frutas', defaultUnit: 'atado' },
  { id: 'cat-brocoli', name: 'Brócoli', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-vainitas', name: 'Vainitas', category: 'Verduras y frutas', defaultUnit: 'g' },
  { id: 'cat-zanahoria', name: 'Zanahoria', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-pimiento', name: 'Pimiento', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-zapallo', name: 'Zapallo', category: 'Verduras y frutas', defaultUnit: 'g' },
  { id: 'cat-pepino', name: 'Pepino', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-champinones', name: 'Champiñones', category: 'Verduras y frutas', defaultUnit: 'g' },
  { id: 'cat-platano-seda', name: 'Plátano de seda', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-manzana', name: 'Manzana', category: 'Verduras y frutas', defaultUnit: 'und' },
  { id: 'cat-fresas', name: 'Fresas', category: 'Verduras y frutas', defaultUnit: 'g' },
  { id: 'cat-uvas', name: 'Uvas', category: 'Verduras y frutas', defaultUnit: 'g' },
  { id: 'cat-mango-fruta', name: 'Mango/fruta de estación', category: 'Verduras y frutas', defaultUnit: 'und' },

  // Lácteos y huevos (10)
  { id: 'cat-huevos', name: 'Huevos', category: 'Lácteos y huevos', defaultUnit: 'und' },
  { id: 'cat-leche', name: 'Leche', category: 'Lácteos y huevos', defaultUnit: 'L' },
  { id: 'cat-mantequilla', name: 'Mantequilla', category: 'Lácteos y huevos', defaultUnit: 'und' },
  { id: 'cat-queso-fresco', name: 'Queso fresco', category: 'Lácteos y huevos', defaultUnit: 'g' },
  { id: 'cat-queso-edam', name: 'Queso edam/gouda', category: 'Lácteos y huevos', defaultUnit: 'g' },
  { id: 'cat-queso-parmesano', name: 'Queso parmesano', category: 'Lácteos y huevos', defaultUnit: 'paq' },
  { id: 'cat-queso-crema', name: 'Queso crema', category: 'Lácteos y huevos', defaultUnit: 'und' },
  { id: 'cat-yogur', name: 'Yogur', category: 'Lácteos y huevos', defaultUnit: 'L' },
  YOGURT_GRIEGO_CATALOG_ITEM,
  { id: 'cat-crema-leche', name: 'Crema de leche', category: 'Lácteos y huevos', defaultUnit: 'ml' },

  // Abarrotes y granos (18)
  { id: 'cat-arroz', name: 'Arroz', category: 'Abarrotes y granos', defaultUnit: 'g' },
  { id: 'cat-fideos-largos', name: 'Fideos largos (spaghetti/tallarín)', category: 'Abarrotes y granos', defaultUnit: 'paq' },
  { id: 'cat-fideos-cortos', name: 'Fideos cortos', category: 'Abarrotes y granos', defaultUnit: 'paq' },
  { id: 'cat-quinua', name: 'Quinua', category: 'Abarrotes y granos', defaultUnit: 'g' },
  { id: 'cat-lentejas', name: 'Lentejas', category: 'Abarrotes y granos', defaultUnit: 'g' },
  { id: 'cat-frejol-canario', name: 'Frejol canario', category: 'Abarrotes y granos', defaultUnit: 'g' },
  { id: 'cat-salsa-tomate', name: 'Salsa de tomate/pomarola', category: 'Abarrotes y granos', defaultUnit: 'paq' },
  { id: 'cat-aceite-oliva', name: 'Aceite de oliva', category: 'Abarrotes y granos', defaultUnit: 'botella' },
  { id: 'cat-chimichurri', name: 'Chimichurri', category: 'Abarrotes y granos', defaultUnit: 'botella' },
  { id: 'cat-mayonesa', name: 'Mayonesa', category: 'Abarrotes y granos', defaultUnit: 'und' },
  { id: 'cat-mostaza', name: 'Mostaza', category: 'Abarrotes y granos', defaultUnit: 'und' },
  { id: 'cat-ketchup', name: 'Kétchup', category: 'Abarrotes y granos', defaultUnit: 'und' },
  { id: 'cat-aceitunas', name: 'Aceitunas', category: 'Abarrotes y granos', defaultUnit: 'g' },
  { id: 'cat-nueces-mani', name: 'Nueces/maní', category: 'Abarrotes y granos', defaultUnit: 'g' },
  { id: 'cat-tortillas-wraps', name: 'Tortillas/wraps grandes (XL)', category: 'Abarrotes y granos', defaultUnit: 'paq' },
  { id: 'cat-avena', name: 'Avena', category: 'Abarrotes y granos', defaultUnit: 'g' },
  { id: 'cat-galletas-saladas', name: 'Galletas saladas', category: 'Abarrotes y granos', defaultUnit: 'paq' },
  { id: 'cat-papas-piqueos', name: 'Papas fritas/piqueos', category: 'Abarrotes y granos', defaultUnit: 'paq' },

  // Panadería y congelados (7)
  { id: 'cat-pan-ciabatta', name: 'Pan ciabatta/francés', category: 'Panadería y congelados', defaultUnit: 'und' },
  { id: 'cat-pan-molde', name: 'Pan de molde', category: 'Panadería y congelados', defaultUnit: 'paq' },
  { id: 'cat-pan-hamburguesa', name: 'Pan de hamburguesa', category: 'Panadería y congelados', defaultUnit: 'paq' },
  { id: 'cat-pan-hot-dog', name: 'Pan de hot dog', category: 'Panadería y congelados', defaultUnit: 'paq' },
  { id: 'cat-hamburguesas-cong', name: 'Hamburguesas congeladas', category: 'Panadería y congelados', defaultUnit: 'und' },
  { id: 'cat-papas-cong', name: 'Papas congeladas', category: 'Panadería y congelados', defaultUnit: 'paq' },
  { id: 'cat-choclo-cong', name: 'Choclo desgranado congelado', category: 'Panadería y congelados', defaultUnit: 'paq' },

  // Bebidas y hielo (10)
  { id: 'cat-agua-sin-gas', name: 'Agua sin gas', category: 'Bebidas y hielo', defaultUnit: 'botella' },
  { id: 'cat-agua-con-gas', name: 'Agua con gas', category: 'Bebidas y hielo', defaultUnit: 'botella' },
  { id: 'cat-gaseosa-sin-azucar', name: 'Gaseosa sin azúcar', category: 'Bebidas y hielo', defaultUnit: 'botella' },
  { id: 'cat-cerveza', name: 'Cerveza', category: 'Bebidas y hielo', defaultUnit: 'paq' },
  { id: 'cat-vino', name: 'Vino', category: 'Bebidas y hielo', defaultUnit: 'botella' },
  { id: 'cat-pisco', name: 'Pisco', category: 'Bebidas y hielo', defaultUnit: 'botella' },
  { id: 'cat-gin-ron', name: 'Gin/ron', category: 'Bebidas y hielo', defaultUnit: 'botella' },
  { id: 'cat-tonica-ginger', name: 'Tónica/ginger ale', category: 'Bebidas y hielo', defaultUnit: 'botella' },
  { id: 'cat-jugo', name: 'Jugo', category: 'Bebidas y hielo', defaultUnit: 'L' },
  { id: 'cat-bolsa-hielo', name: 'Bolsa de hielo', category: 'Bebidas y hielo', defaultUnit: 'paq' },

  // Básicos de casa / Parrilla (2)
  { id: 'cat-palitos-brocheta', name: 'Palitos de brocheta', category: 'Básicos de casa / Parrilla', defaultUnit: 'paq' },
  { id: 'cat-carbon', name: 'Carbón', category: 'Básicos de casa / Parrilla', defaultUnit: 'paq' },
];

export const SEED_CATALOG: CatalogItem[] = RAW_SEED_CATALOG.map(withEstimate);

export const SEED_BASICS: HouseBasic[] = [
  { id: 'bas-aceite-vegetal', name: 'Aceite vegetal', needed: false },
  { id: 'bas-aceite-oliva', name: 'Aceite de oliva', needed: false },
  { id: 'bas-sal', name: 'Sal', needed: false },
  { id: 'bas-pimienta', name: 'Pimienta', needed: false },
  { id: 'bas-ajo-molido', name: 'Ajo molido', needed: false },
  { id: 'bas-oregano', name: 'Orégano', needed: false },
  { id: 'bas-comino', name: 'Comino', needed: false },
  { id: 'bas-aji-panca', name: 'Ají panca en pasta', needed: false },
  { id: 'bas-aji-amarillo-pasta', name: 'Ají amarillo en pasta', needed: false },
  { id: 'bas-sillao', name: 'Sillao', needed: false },
  { id: 'bas-vinagre', name: 'Vinagre', needed: false },
  { id: 'bas-azucar', name: 'Azúcar', needed: false },
  { id: 'bas-cafe', name: 'Café', needed: false },
  { id: 'bas-te-infusiones', name: 'Té / infusiones', needed: false },
  { id: 'bas-carbon', name: 'Carbón', needed: false, defaultQuantity: 1, defaultUnit: 'paq' },
  { id: 'bas-iniciador', name: 'Iniciador de fuego', needed: false },
  { id: 'bas-fosforos', name: 'Fósforos / encendedor', needed: false },
  { id: 'bas-papel-aluminio', name: 'Papel aluminio', needed: false, defaultQuantity: 1, defaultUnit: 'und' },
  { id: 'bas-papel-toalla', name: 'Papel toalla', needed: false },
  { id: 'bas-servilletas', name: 'Servilletas', needed: false },
  { id: 'bas-film-plastico', name: 'Film plástico', needed: false },
  { id: 'bas-bolsas-basura', name: 'Bolsas de basura', needed: false },
  { id: 'bas-lavavajillas', name: 'Lavavajillas', needed: false },
  { id: 'bas-esponja', name: 'Esponja', needed: false },
  { id: 'bas-bloqueador', name: 'Bloqueador solar', needed: false },
  { id: 'bas-repelente', name: 'Repelente de insectos', needed: false },
];

const RECIPE_POLLO_PLANCHA: MealRecipe = {
  generalNote: GENERAL_CHICKEN_NOTE,
  steps: [
    'Corta la papa blanca en cubos parejos, salpimenta y dóralos en sartén con aceite (y un toque de mantequilla al final) hasta que estén tiernos y dorados.',
    'Salpimenta los filetes de pechuga y séllalos en sartén/plancha caliente ~4–5 min por lado hasta cocer por dentro.',
    'Arma la ensalada con lechuga, tomate, cebolla roja, limón, sal y aceite.',
  ],
};

const RECIPE_HOT_DOG: MealRecipe = {
  steps: [
    'Cocina los 4 hot dogs en sartén con un chorrito de agua o a la plancha hasta dorar.',
    'Tibia los panes, coloca el hot dog y corona con tomate picado, cebolla roja, tiras de lechuga, limón y tus salsas.',
  ],
};

const RECIPE_FIDEOS_ROJA: MealRecipe = {
  steps: [
    'Hierve los fideos en agua con sal hasta que estén al dente; reserva ½ taza del agua de cocción antes de escurrir.',
    'En una sartén con aceite, dora la carne molida sin moverla los primeros 3 minutos para generar costra, luego rompe y suma la cebolla picada.',
    'Incorpora la salsa de tomate (los sobres/pasta) y un chorro del agua de cocción; cocina 5 min, mezcla con los fideos y termina con queso parmesano.',
  ],
};

const RECIPE_MELT_TOCINO: MealRecipe = {
  steps: [
    'Dora las láminas de tocino en sartén hasta que estén crujientes y retíralas sobre papel absorbente.',
    'Unta mantequilla por fuera de los panes de hamburguesa; arma por dentro con queso Edam, tocino y rodajas de tomate.',
    'Dóralos a fuego bajo-medio en sartén tapada ~2–3 min por lado hasta que el queso funda y el pan esté crocante.',
  ],
};

const RECIPE_BROCHETAS: MealRecipe = {
  generalNote: GENERAL_CHICKEN_NOTE,
  steps: [
    'Air Fryer: Corta las papas en gajos, mézclalas con aceite, sal y especias, y cocínalas a 200 °C por 18–20 min agitando a la mitad.',
    'Parrilla: Corta 400 g de pechuga en cubos de ~3 cm y ensártalos con pimiento y cebolla en los palitos; sazona. Deja los 250 g de pechuga para la cena en filetes enteros sazonados.',
    'Lleva brochetas, filetes de la cena y choclos a brasa media-alta; voltea hasta dorar y cocer sin secar. Retira 1 choclo (o desgrana) y guárdalo en táper para el Día 6. Sirve con chimichurri.',
  ],
};

const RECIPE_QUESADILLAS_POLLO: MealRecipe = {
  steps: [
    'Pica en el momento los 250 g de pollo asado al mediodía.',
    'En una tortilla XL, pon queso Edam, el pollo picado, tomate y palta (más yogurt griego opcional); dobla y dora en sartén o plancha ~2 min por lado.',
  ],
};

const RECIPE_FREJOLES: MealRecipe = {
  steps: [
    'Escurre los frejoles remojados y cuécelos en agua fresca hasta que estén suaves; reserva ~1 taza cocida para el Día 6.',
    'Cocina 300 g de arroz (reserva 200 g secos para el Día 6).',
    'Dora el tocino en cubos, retira parte para decorar y haz un sofrito con cebolla y ajo en la grasa restante; únelo a los frejoles y ajusta sal.',
    'Fríe los 2 huevos y sírvelos sobre el plato.',
  ],
};

const RECIPE_TACU_TACU: MealRecipe = {
  steps: [
    'Mezcla en sartén los frejoles sobrantes con el arroz cocido del mediodía (y un poco de sofrito/tocino).',
    'Compacta y dora a fuego medio hasta formar costra tostada por debajo; voltea y dora el otro lado.',
    'Sirve con 2 huevos fritos y láminas de palta con limón y sal.',
  ],
};

const RECIPE_HAMBURGUESAS_CASERAS: MealRecipe = {
  steps: [
    'Cocina las 2 hamburguesas caseras (descongeladas la noche previa) en brasa viva ~3–4 min por lado sin mover ni aplastar; coloca queso Edam en el último minuto para fundir por calor residual.',
    'Asa los 4 chorizos a fuego medio hasta que estén bien cocidos y dorados por fuera; aparta 2 para la cena.',
    'Arma las hamburguesas en el pan con tocino, queso, tomate, lechuga y cebolla roja (más chimichurri al gusto).',
  ],
  tips: {
    title: 'La ciencia de la hamburguesa casera y cero pegado',
    bullets: [
      'Emulsión y estructura: Usa la carne molida especial (~20% grasa) fría de refrigeradora. Si incorporas ~20 g de tocino picado a cuchillo muy fino (brunoise microscópica), actúa como bolsillo de grasa fundida; evita salar la masa cruda por dentro para no extraer miosina soluble antes de tiempo ni compactar la proteína en una pasta gomosa.',
      'Forma y tensión superficial: Forma 2 discos de ~160 g de unos 1.5–1.8 cm de grosor (ligeramente más anchos que el pan para compensar la contracción térmica de las fibras de colágeno y actomiosina). Haz una depresión central con el pulgar para contrarrestar el abombamiento térmico al centro.',
      'Reacción de Maillard y adherencia: La proteína de la carne se adhiere al metal caliente en los primeros segundos al desnaturalizarse y formar enlaces con los puntos microscópicos de la superficie. No despegues a la fuerza antes de tiempo: la propia deshidratación superficial y la formación de una costra de Maillard desprenden el disco de forma natural.',
      'Ejecución en brasa: Limpia y aceita la parrilla bien caliente (con papel absorbente o media cebolla en pinza). Salpimienta y pon un toque de ajo/especia solo en la cara superior de cada disco; colócalo boca abajo sobre la brasa viva. Espera 3 a 4 minutos sin mover ni aplastar (aplastar exprime jugo y grasa valiosa). Cuando se suelte con facilidad al levantar con espátula, voltea una sola vez, salpimienta la segunda cara, cocina 3 a 4 minutos más y coloca el queso Edam encima en el último minuto para fundir por calor residual.',
    ],
  },
};

const RECIPE_CHORIPAN: MealRecipe = {
  steps: [
    'Recalienta los 2 chorizos restantes en parrilla o sartén.',
    'Colócalos en los panes de hot dog con cebolla roja, limón, ají y tus salsas.',
  ],
};

const RECIPE_TEXMEX_BOWL: MealRecipe = {
  generalNote: GENERAL_CHICKEN_NOTE,
  steps: [
    'Cocina los 200 g de arroz seco reservados.',
    'Sella los filetes de pechuga (los 350 g del bowl y los 200 g de la cena) en sartén con sal, pimienta y comino/especias; reposa 5 min y corta en tiras.',
    'Arma el bowl con base de arroz, ~1 taza de frejol del Día 4, granos de choclo del Día 3, pimiento, cebolla, tomate, palta, queso Edam y culantro picado (más yogurt griego opcional y limón/ají).',
  ],
};

const RECIPE_BURRITOS_TEXMEX: MealRecipe = {
  steps: [
    'Mezcla los 200 g de pollo reservados con un poco de queso Edam o salsa de casa antes de calentar para que no se resequen.',
    'Rellena las tortillas XL con la mezcla de pollo, queso Edam y palta (más yogurt griego opcional); enrolla como burrito o dobla como quesadilla y tuesta en sartén/plancha hasta dorar.',
  ],
};

export function cloneRecipe(recipe?: MealRecipe): MealRecipe | undefined {
  if (!recipe) return undefined;
  return {
    steps: [...recipe.steps],
    generalNote: recipe.generalNote,
    tips: recipe.tips
      ? {
          title: recipe.tips.title,
          bullets: [...recipe.tips.bullets],
        }
      : undefined,
  };
}

export const PRESET_COMBOS: Combo[] = [
  {
    id: 'preset-pollo-plancha',
    name: 'Pollo a la plancha con papas doradas y ensalada',
    baseDiners: 2,
    items: [
      { ingredientId: 'cat-pechuga-pollo', name: 'Pechuga de pollo', category: 'Carnes y aves', quantity: 400, unit: 'g' },
      { ingredientId: 'cat-papa-blanca', name: 'Papa blanca', category: 'Verduras y frutas', quantity: 500, unit: 'g' },
      { ingredientId: 'cat-lechuga', name: 'Lechuga', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-tomate', name: 'Tomate', category: 'Verduras y frutas', quantity: 2, unit: 'und' },
      { ingredientId: 'cat-cebolla-roja', name: 'Cebolla roja', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-limon', name: 'Limón', category: 'Verduras y frutas', quantity: 3, unit: 'und' },
    ],
    recipe: RECIPE_POLLO_PLANCHA,
  },
  {
    id: 'preset-frejoles',
    name: 'Frejoles canarios con sofrito, arroz y huevo',
    baseDiners: 2,
    items: [
      { ingredientId: 'cat-frejol-canario', name: 'Frejol canario', category: 'Abarrotes y granos', quantity: 350, unit: 'g' },
      { ingredientId: 'cat-arroz', name: 'Arroz', category: 'Abarrotes y granos', quantity: 300, unit: 'g' },
      { ingredientId: 'cat-tocino', name: 'Tocino', category: 'Carnes y aves', quantity: 100, unit: 'g' },
      { ingredientId: 'cat-cebolla-roja', name: 'Cebolla roja', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-ajo', name: 'Ajo', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-huevos', name: 'Huevos', category: 'Lácteos y huevos', quantity: 2, unit: 'und' },
    ],
    recipe: RECIPE_FREJOLES,
  },
  {
    id: 'preset-brochetas',
    name: 'Brochetas de pollo, choclo y papas',
    tag: 'Parrilla',
    baseDiners: 2,
    items: [
      { ingredientId: 'cat-pechuga-pollo', name: 'Pechuga de pollo', category: 'Carnes y aves', quantity: 400, unit: 'g' },
      { ingredientId: 'cat-pimiento', name: 'Pimiento', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-cebolla-roja', name: 'Cebolla roja', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-choclo', name: 'Choclo', category: 'Verduras y frutas', quantity: 2, unit: 'und' },
      { ingredientId: 'cat-papa-blanca', name: 'Papa blanca', category: 'Verduras y frutas', quantity: 400, unit: 'g' },
      { ingredientId: 'cat-palitos-brocheta', name: 'Palitos de brocheta', category: 'Básicos de casa / Parrilla', quantity: 1, unit: 'paq' },
    ],
    recipe: RECIPE_BROCHETAS,
  },
  {
    id: 'preset-fideos-roja',
    name: 'Fideos con salsa roja y carne molida',
    baseDiners: 2,
    items: [
      { ingredientId: 'cat-fideos-largos', name: 'Fideos largos (spaghetti/tallarín)', category: 'Abarrotes y granos', quantity: 250, unit: 'g' },
      { ingredientId: 'cat-carne-molida', name: 'Carne molida', category: 'Carnes y aves', quantity: 350, unit: 'g' },
      { ingredientId: 'cat-salsa-tomate', name: 'Salsa de tomate/pomarola', category: 'Abarrotes y granos', quantity: 2, unit: 'paq' },
      { ingredientId: 'cat-cebolla-roja', name: 'Cebolla roja', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-queso-parmesano', name: 'Queso parmesano', category: 'Lácteos y huevos', quantity: 1, unit: 'paq' },
    ],
    recipe: RECIPE_FIDEOS_ROJA,
  },
  {
    id: 'preset-hamburguesas',
    name: 'Hamburguesas caseras y chorizos a la parrilla',
    tag: 'Parrilla',
    baseDiners: 2,
    items: [
      { ingredientId: 'cat-carne-molida', name: 'Carne molida', category: 'Carnes y aves', quantity: 320, unit: 'g', note: '2 burgers caseras 160 g' },
      { ingredientId: 'cat-pan-hamburguesa', name: 'Pan de hamburguesa', category: 'Panadería y congelados', quantity: 2, unit: 'und' },
      { ingredientId: 'cat-chorizo-parrillero', name: 'Chorizo parrillero', category: 'Carnes y aves', quantity: 2, unit: 'und' },
      { ingredientId: 'cat-tocino', name: 'Tocino', category: 'Carnes y aves', quantity: 70, unit: 'g' },
      { ingredientId: 'cat-queso-edam', name: 'Queso edam/gouda', category: 'Lácteos y huevos', quantity: 50, unit: 'g' },
      { ingredientId: 'cat-tomate', name: 'Tomate', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
    ],
    recipe: RECIPE_HAMBURGUESAS_CASERAS,
  },
  {
    id: 'preset-texmex-bowl',
    name: 'Tex-Mex Bowl de pollo',
    baseDiners: 2,
    items: [
      { ingredientId: 'cat-pechuga-pollo', name: 'Pechuga de pollo', category: 'Carnes y aves', quantity: 350, unit: 'g' },
      { ingredientId: 'cat-arroz', name: 'Arroz', category: 'Abarrotes y granos', quantity: 200, unit: 'g' },
      { ingredientId: 'cat-pimiento', name: 'Pimiento', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-cebolla-roja', name: 'Cebolla roja', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-tomate', name: 'Tomate', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-palta', name: 'Palta', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-queso-edam', name: 'Queso edam/gouda', category: 'Lácteos y huevos', quantity: 50, unit: 'g' },
      { ingredientId: 'cat-culantro', name: 'Culantro', category: 'Verduras y frutas', quantity: 1, unit: 'atado' },
    ],
    recipe: RECIPE_TEXMEX_BOWL,
  },
  {
    id: 'preset-quesadillas',
    name: 'Quesadillas de pollo a la parrilla',
    baseDiners: 2,
    items: [
      { ingredientId: 'cat-pechuga-pollo', name: 'Pechuga de pollo', category: 'Carnes y aves', quantity: 250, unit: 'g' },
      { ingredientId: 'cat-tortillas-wraps', name: 'Tortillas/wraps grandes (XL)', category: 'Abarrotes y granos', quantity: 1, unit: 'paq' },
      { ingredientId: 'cat-queso-edam', name: 'Queso edam/gouda', category: 'Lácteos y huevos', quantity: 100, unit: 'g' },
      { ingredientId: 'cat-tomate', name: 'Tomate', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
      { ingredientId: 'cat-palta', name: 'Palta', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
    ],
    recipe: RECIPE_QUESADILLAS_POLLO,
  },
  {
    id: 'preset-hotdog',
    name: 'Pan con hot dog armado',
    baseDiners: 2,
    items: [
      { ingredientId: 'cat-hot-dog', name: 'Hot dog', category: 'Carnes y aves', quantity: 4, unit: 'und' },
      { ingredientId: 'cat-pan-hot-dog', name: 'Pan de hot dog', category: 'Panadería y congelados', quantity: 1, unit: 'paq' },
    ],
    recipe: RECIPE_HOT_DOG,
  },
  {
    id: 'preset-melt',
    name: 'Melt de queso, tocino y tomate',
    baseDiners: 2,
    items: [
      { ingredientId: 'cat-pan-hamburguesa', name: 'Pan de hamburguesa', category: 'Panadería y congelados', quantity: 2, unit: 'und' },
      { ingredientId: 'cat-tocino', name: 'Tocino', category: 'Carnes y aves', quantity: 80, unit: 'g' },
      { ingredientId: 'cat-queso-edam', name: 'Queso edam/gouda', category: 'Lácteos y huevos', quantity: 80, unit: 'g' },
      { ingredientId: 'cat-tomate', name: 'Tomate', category: 'Verduras y frutas', quantity: 1, unit: 'und' },
    ],
    recipe: RECIPE_MELT_TOCINO,
  },
];

export const SEED_COMBOS: Combo[] = PRESET_COMBOS.map((combo) => ({
  ...combo,
  items: combo.items.map((item) => ({ ...item })),
  recipe: cloneRecipe(combo.recipe),
}));

export function createSeedTrip(): Trip {
  const now = new Date().toISOString();
  const clonedEstimates: Record<string, ShoppingPriceEstimate> = {};
  for (const [k, v] of Object.entries(SEED_6D_SHOPPING_ESTIMATES)) {
    clonedEstimates[k] = { ...v };
  }

  return {
    id: SEED_TRIP_6D_ID,
    name: 'Semana en el campo — 6 días',
    startDate: '2026-12-14',
    endDate: '2026-12-19',
    defaultDiners: 2,
    generalNotes: [GENERAL_CHICKEN_NOTE],
    inHouseNotes: IN_HOUSE_BASE_NOTES,
    shoppingEstimates: clonedEstimates,
    days: [
      // Día 1 (Llegada — Lunes 14)
      {
        date: '2026-12-14',
        prepTasks: [
          {
            id: 'prep-d1-1',
            text: 'Bajar pechuga D1 (400 g) a refri',
            timing: 'Llegada',
            done: false,
          },
          {
            id: 'prep-d1-2',
            text: 'Armar y congelar 2 burgers caseras (160 g c/u) con 320 g de carne molida',
            timing: 'Llegada',
            done: false,
          },
          {
            id: 'prep-d1-3',
            text: 'Lavar y secar lechuga y culantro',
            timing: 'Llegada',
            done: false,
          },
        ],
        almuerzo: {
          id: 'meal-d1-alm',
          type: 'almuerzo',
          enabled: true,
          diners: 2,
          tag: 'Pollo a la plancha, papas doradas en cubos y ensalada',
          recipe: cloneRecipe(RECIPE_POLLO_PLANCHA),
          ingredients: [
            {
              id: 'ing-d1-a1',
              ingredientId: 'cat-pechuga-pollo',
              name: 'Pechuga de pollo',
              category: 'Carnes y aves',
              quantity: 400,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d1-a2',
              ingredientId: 'cat-papa-blanca',
              name: 'Papa blanca',
              category: 'Verduras y frutas',
              quantity: 500,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d1-a3',
              ingredientId: 'cat-lechuga',
              name: 'Lechuga',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
              note: 'para la semana',
            },
            {
              id: 'ing-d1-a4',
              ingredientId: 'cat-tomate',
              name: 'Tomate',
              category: 'Verduras y frutas',
              quantity: 2,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d1-a5',
              ingredientId: 'cat-cebolla-roja',
              name: 'Cebolla roja',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d1-a6',
              ingredientId: 'cat-limon',
              name: 'Limón',
              category: 'Verduras y frutas',
              quantity: 12,
              unit: 'und',
              assignee: 'Sin asignar',
              note: 'para la semana',
            },
          ],
        },
        cena: {
          id: 'meal-d1-cen',
          type: 'cena',
          enabled: true,
          diners: 2,
          tag: 'Pan con hot dog armado',
          recipe: cloneRecipe(RECIPE_HOT_DOG),
          ingredients: [
            {
              id: 'ing-d1-c1',
              ingredientId: 'cat-hot-dog',
              name: 'Hot dog',
              category: 'Carnes y aves',
              quantity: 4,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d1-c2',
              ingredientId: 'cat-pan-hot-dog',
              name: 'Pan de hot dog',
              category: 'Panadería y congelados',
              quantity: 1,
              unit: 'paq',
              assignee: 'Sin asignar',
              note: 'bolsa x 6 und: 4 hoy + 2 Día 5',
            },
          ],
        },
      },

      // Día 2 (Martes 15 — intercambio S-02 con Día 4)
      {
        date: '2026-12-15',
        prepTasks: [
          {
            id: 'prep-d2-1',
            text: 'Bajar carne molida (350 g) a refri 24 h antes',
            timing: 'Previo',
            done: false,
          },
        ],
        almuerzo: {
          id: 'meal-d2-alm',
          type: 'almuerzo',
          enabled: true,
          diners: 2,
          tag: 'Fideos con salsa roja y carne molida',
          recipe: cloneRecipe(RECIPE_FIDEOS_ROJA),
          ingredients: [
            {
              id: 'ing-d2-a1',
              ingredientId: 'cat-fideos-largos',
              name: 'Fideos largos (spaghetti/tallarín)',
              category: 'Abarrotes y granos',
              quantity: 250,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d2-a2',
              ingredientId: 'cat-carne-molida',
              name: 'Carne molida',
              category: 'Carnes y aves',
              quantity: 350,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d2-a3',
              ingredientId: 'cat-salsa-tomate',
              name: 'Salsa de tomate/pomarola',
              category: 'Abarrotes y granos',
              quantity: 2,
              unit: 'paq',
              assignee: 'Sin asignar',
              note: '2 sobres ~200 g',
            },
            {
              id: 'ing-d2-a4',
              ingredientId: 'cat-cebolla-roja',
              name: 'Cebolla roja',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d2-a5',
              ingredientId: 'cat-queso-parmesano',
              name: 'Queso parmesano',
              category: 'Lácteos y huevos',
              quantity: 1,
              unit: 'paq',
              assignee: 'Sin asignar',
            },
          ],
        },
        cena: {
          id: 'meal-d2-cen',
          type: 'cena',
          enabled: true,
          diners: 2,
          tag: 'Melt de queso, tocino y tomate',
          recipe: cloneRecipe(RECIPE_MELT_TOCINO),
          ingredients: [
            {
              id: 'ing-d2-c1',
              ingredientId: 'cat-pan-hamburguesa',
              name: 'Pan de hamburguesa',
              category: 'Panadería y congelados',
              quantity: 1,
              unit: 'paq',
              assignee: 'Sin asignar',
              note: 'bolsa x 4 und: 2 hoy + 2 Día 5',
            },
            {
              id: 'ing-d2-c2',
              ingredientId: 'cat-tocino',
              name: 'Tocino',
              category: 'Carnes y aves',
              quantity: 80,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d2-c3',
              ingredientId: 'cat-queso-edam',
              name: 'Queso edam/gouda',
              category: 'Lácteos y huevos',
              quantity: 80,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d2-c4',
              ingredientId: 'cat-tomate',
              name: 'Tomate',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
          ],
        },
      },

      // Día 3 (Parrilla 1 — Miércoles 16)
      {
        date: '2026-12-16',
        prepTasks: [
          {
            id: 'prep-d3-1',
            text: 'Bajar pechuga D3 (650 g) a refri 24 h antes',
            timing: 'Previo',
            done: false,
          },
          {
            id: 'prep-d3-2',
            text: 'Noche: Remojar 350 g de frejol canario',
            timing: 'Noche',
            done: false,
          },
        ],
        almuerzo: {
          id: 'meal-d3-alm',
          type: 'almuerzo',
          enabled: true,
          diners: 2,
          tag: 'Parrilla · Brochetas + pollo extra, choclo y papas al Air Fryer',
          recipe: cloneRecipe(RECIPE_BROCHETAS),
          ingredients: [
            {
              id: 'ing-d3-a1',
              ingredientId: 'cat-pechuga-pollo',
              name: 'Pechuga de pollo',
              category: 'Carnes y aves',
              quantity: 650,
              unit: 'g',
              assignee: 'Sin asignar',
              note: '400 g brochetas + 250 g filete entero para cena',
            },
            {
              id: 'ing-d3-a2',
              ingredientId: 'cat-pimiento',
              name: 'Pimiento',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d3-a3',
              ingredientId: 'cat-cebolla-roja',
              name: 'Cebolla roja',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d3-a4',
              ingredientId: 'cat-choclo',
              name: 'Choclo',
              category: 'Verduras y frutas',
              quantity: 2,
              unit: 'und',
              assignee: 'Sin asignar',
              note: 'reservar 1 desgranado para Día 6',
            },
            {
              id: 'ing-d3-a5',
              ingredientId: 'cat-papa-blanca',
              name: 'Papa blanca',
              category: 'Verduras y frutas',
              quantity: 400,
              unit: 'g',
              assignee: 'Sin asignar',
              note: 'gajos en air fryer',
            },
            {
              id: 'ing-d3-a6',
              ingredientId: 'cat-palitos-brocheta',
              name: 'Palitos de brocheta',
              category: 'Básicos de casa / Parrilla',
              quantity: 1,
              unit: 'paq',
              assignee: 'Sin asignar',
            },
          ],
        },
        cena: {
          id: 'meal-d3-cen',
          type: 'cena',
          enabled: true,
          diners: 2,
          tag: 'Quesadillas de pollo a la parrilla',
          recipe: cloneRecipe(RECIPE_QUESADILLAS_POLLO),
          ingredients: [
            {
              id: 'ing-d3-c1',
              ingredientId: 'cat-tortillas-wraps',
              name: 'Tortillas/wraps grandes (XL)',
              category: 'Abarrotes y granos',
              quantity: 1,
              unit: 'paq',
              assignee: 'Sin asignar',
              note: '8–10 und XL para Día 3 y Día 6',
            },
            {
              id: 'ing-d3-c2',
              ingredientId: 'cat-queso-edam',
              name: 'Queso edam/gouda',
              category: 'Lácteos y huevos',
              quantity: 100,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d3-c3',
              ingredientId: 'cat-tomate',
              name: 'Tomate',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d3-c4',
              ingredientId: 'cat-palta',
              name: 'Palta',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
              note: 'madura',
            },
          ],
        },
      },

      // Día 4 (Jueves 17)
      {
        date: '2026-12-17',
        prepTasks: [
          {
            id: 'prep-d4-1',
            text: 'Verificar remojo de frejoles iniciado la noche anterior',
            timing: 'Mañana',
            done: false,
          },
          {
            id: 'prep-d4-2',
            text: 'Noche: Bajar 2 burgers caseras (D5) a refri',
            timing: 'Noche',
            done: false,
          },
        ],
        almuerzo: {
          id: 'meal-d4-alm',
          type: 'almuerzo',
          enabled: true,
          diners: 2,
          tag: 'Frejoles con sofrito, arroz y huevo',
          recipe: cloneRecipe(RECIPE_FREJOLES),
          ingredients: [
            {
              id: 'ing-d4-a1',
              ingredientId: 'cat-frejol-canario',
              name: 'Frejol canario',
              category: 'Abarrotes y granos',
              quantity: 350,
              unit: 'g',
              assignee: 'Sin asignar',
              note: 'dejar ~1 taza cocida para Día 6',
            },
            {
              id: 'ing-d4-a2',
              ingredientId: 'cat-arroz',
              name: 'Arroz',
              category: 'Abarrotes y granos',
              quantity: 300,
              unit: 'g',
              assignee: 'Sin asignar',
              note: 'guardar 200 g secos para Día 6',
            },
            {
              id: 'ing-d4-a3',
              ingredientId: 'cat-tocino',
              name: 'Tocino',
              category: 'Carnes y aves',
              quantity: 100,
              unit: 'g',
              assignee: 'Sin asignar',
              note: 'sofrito',
            },
            {
              id: 'ing-d4-a4',
              ingredientId: 'cat-cebolla-roja',
              name: 'Cebolla roja',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d4-a5',
              ingredientId: 'cat-ajo',
              name: 'Ajo',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d4-a6',
              ingredientId: 'cat-huevos',
              name: 'Huevos',
              category: 'Lácteos y huevos',
              quantity: 2,
              unit: 'und',
              assignee: 'Sin asignar',
            },
          ],
        },
        cena: {
          id: 'meal-d4-cen',
          type: 'cena',
          enabled: true,
          diners: 2,
          tag: 'Sobras · Tacu tacu con huevo y palta',
          recipe: cloneRecipe(RECIPE_TACU_TACU),
          ingredients: [
            {
              id: 'ing-d4-c1',
              ingredientId: 'cat-huevos',
              name: 'Huevos',
              category: 'Lácteos y huevos',
              quantity: 2,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d4-c2',
              ingredientId: 'cat-palta',
              name: 'Palta',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
              note: 'pintona',
            },
          ],
        },
      },

      // Día 5 (Parrilla 2 — Viernes 18)
      {
        date: '2026-12-18',
        prepTasks: [
          {
            id: 'prep-d5-1',
            text: 'Bajar pechuga D6 (550 g) a refri 24 h antes',
            timing: 'Previo',
            done: false,
          },
        ],
        almuerzo: {
          id: 'meal-d5-alm',
          type: 'almuerzo',
          enabled: true,
          diners: 2,
          tag: 'Parrilla · Burgers caseras y chorizos',
          recipe: cloneRecipe(RECIPE_HAMBURGUESAS_CASERAS),
          ingredients: [
            {
              id: 'ing-d5-a1',
              ingredientId: 'cat-carne-molida',
              name: 'Carne molida',
              category: 'Carnes y aves',
              quantity: 320,
              unit: 'g',
              assignee: 'Sin asignar',
              note: '2 burgers caseras 160 g armadas D1',
            },
            {
              id: 'ing-d5-a2',
              ingredientId: 'cat-chorizo-parrillero',
              name: 'Chorizo parrillero',
              category: 'Carnes y aves',
              quantity: 4,
              unit: 'und',
              assignee: 'Sin asignar',
              note: '2 almuerzo + 2 cena',
            },
            {
              id: 'ing-d5-a3',
              ingredientId: 'cat-tocino',
              name: 'Tocino',
              category: 'Carnes y aves',
              quantity: 70,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d5-a4',
              ingredientId: 'cat-queso-edam',
              name: 'Queso edam/gouda',
              category: 'Lácteos y huevos',
              quantity: 50,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d5-a5',
              ingredientId: 'cat-tomate',
              name: 'Tomate',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
          ],
        },
        cena: {
          id: 'meal-d5-cen',
          type: 'cena',
          enabled: true,
          diners: 2,
          tag: 'Sobras · Choripán con salsa criolla rápida',
          recipe: cloneRecipe(RECIPE_CHORIPAN),
          ingredients: [
            {
              id: 'ing-d5-c1',
              ingredientId: 'cat-aji-limo',
              name: 'Ají limo',
              category: 'Verduras y frutas',
              quantity: 4,
              unit: 'und',
              assignee: 'Sin asignar',
              note: 'limo o amarillo · salsa criolla, tacu tacu y bowl',
            },
          ],
        },
      },

      // Día 6 (Sábado 19)
      {
        date: '2026-12-19',
        prepTasks: [
          {
            id: 'prep-d6-1',
            text: 'Sacar arroz seco reservado (200 g) y frejol cocido reservado',
            timing: 'Mañana',
            done: false,
          },
        ],
        almuerzo: {
          id: 'meal-d6-alm',
          type: 'almuerzo',
          enabled: true,
          diners: 2,
          tag: 'Tex-Mex Bowl de pollo',
          recipe: cloneRecipe(RECIPE_TEXMEX_BOWL),
          ingredients: [
            {
              id: 'ing-d6-a1',
              ingredientId: 'cat-pechuga-pollo',
              name: 'Pechuga de pollo',
              category: 'Carnes y aves',
              quantity: 550,
              unit: 'g',
              assignee: 'Sin asignar',
              note: '350 g bowl + 200 g extra para cena',
            },
            {
              id: 'ing-d6-a2',
              ingredientId: 'cat-arroz',
              name: 'Arroz',
              category: 'Abarrotes y granos',
              quantity: 200,
              unit: 'g',
              assignee: 'Sin asignar',
              note: 'arroz fresco reservado',
            },
            {
              id: 'ing-d6-a3',
              ingredientId: 'cat-pimiento',
              name: 'Pimiento',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d6-a4',
              ingredientId: 'cat-cebolla-roja',
              name: 'Cebolla roja',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d6-a5',
              ingredientId: 'cat-tomate',
              name: 'Tomate',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d6-a6',
              ingredientId: 'cat-palta',
              name: 'Palta',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
              note: 'verde al comprar',
            },
            {
              id: 'ing-d6-a7',
              ingredientId: 'cat-queso-edam',
              name: 'Queso edam/gouda',
              category: 'Lácteos y huevos',
              quantity: 50,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d6-a8',
              ingredientId: 'cat-culantro',
              name: 'Culantro',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'atado',
              assignee: 'Sin asignar',
            },
          ],
        },
        cena: {
          id: 'meal-d6-cen',
          type: 'cena',
          enabled: true,
          diners: 2,
          tag: 'Sobras · Burritos/Quesadillas Tex-Mex a la plancha',
          recipe: cloneRecipe(RECIPE_BURRITOS_TEXMEX),
          ingredients: [
            {
              id: 'ing-d6-c1',
              ingredientId: 'cat-queso-edam',
              name: 'Queso edam/gouda',
              category: 'Lácteos y huevos',
              quantity: 70,
              unit: 'g',
              assignee: 'Sin asignar',
            },
            {
              id: 'ing-d6-c2',
              ingredientId: 'cat-palta',
              name: 'Palta',
              category: 'Verduras y frutas',
              quantity: 1,
              unit: 'und',
              assignee: 'Sin asignar',
              note: 'verde al comprar',
            },
          ],
        },
      },
    ],
    extras: [
      {
        id: 'ext-6d-1',
        ingredientId: 'cat-mantequilla',
        name: 'Mantequilla',
        category: 'Lácteos y huevos',
        quantity: 1,
        unit: 'und',
        assignee: 'Sin asignar',
        note: 'barra 200 g · D1, D2, D3, D4',
      },
      {
        id: 'ext-6d-2',
        ingredientId: 'cat-chimichurri',
        name: 'Chimichurri',
        category: 'Abarrotes y granos',
        quantity: 1,
        unit: 'botella',
        assignee: 'Sin asignar',
        note: 'frasco ~220 g · S/ 0 si ya está en casa',
      },
      {
        id: 'ext-6d-3',
        ingredientId: 'cat-carbon',
        name: 'Carbón',
        category: 'Básicos de casa / Parrilla',
        quantity: 1,
        unit: 'paq',
        assignee: 'Sin asignar',
        note: 'bolsa 3 kg · D3 y D5',
      },
    ],
    quickItems: [],
    shoppingState: {},
    createdAt: now,
    updatedAt: now,
  };
}

export function createInitialAppData(): AppData {
  const seedTrip = createSeedTrip();
  return {
    version: CURRENT_DATA_VERSION,
    activeTripId: seedTrip.id,
    trips: [seedTrip],
    catalog: SEED_CATALOG.map((item) => ({
      ...item,
      defaultEstimate: item.defaultEstimate ? { ...item.defaultEstimate } : undefined,
    })),
    basics: SEED_BASICS.map((item) => ({ ...item })),
    combos: SEED_COMBOS.map((combo) => ({
      ...combo,
      items: combo.items.map((item) => ({ ...item })),
      recipe: cloneRecipe(combo.recipe),
    })),
    updatedAt: new Date().toISOString(),
  };
}
