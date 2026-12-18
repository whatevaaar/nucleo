Inventario de piezas, fábrica determinista de piezas, skin procedural y build-a-bot (S2-2).

API pública en `index.ts`:
- Catálogo de arquetipos diseñados a mano (`catalog.ts`): 12 piezas (3 por slot).
- `generateSkin(seed)` + `PALETTES` (skin procedural determinista, `skin.ts`).
- `createPart(seed, slot)` / `createPartFromArchetype(id, seed)` (`part.ts`).
- Inventario con helpers puros + `seedStarterInventory(seed)` (`inventory.ts`).
- `buildBot(nucleo, parts, name?)` con validación (`build.ts`).

El inventario de piezas se conserva para las partidas existentes. Arena usa modelos de duelo por ranura.
