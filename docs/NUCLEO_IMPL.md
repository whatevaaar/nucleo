# NÚCLEO — Implementation checklist (F0–F3)

> **Cross-session source of truth** for implementing `NUCLEO_PLAN.md` (the redesign).
> This file supersedes the old PM `HANDOFF.md` workflow. The agent now implements
> **directly** (subagents are not usable in this environment — their base tool
> context exceeds the 200k limit). Resume from the first unchecked box.
>
> **Gate per task:** `npm.cmd run typecheck` + `npm.cmd test` + `npm.cmd run build`.
> UI features additionally require interaction tests (RTL) + a real browser playtest
> (Playwright screenshots) that is inspected critically, not just "it renders".
>
> Last updated: 2026-12-17 (session 1 — audit + checklist created)

---

## Audit summary (what exists vs. what the plan needs)

The repo was built against the OLD `BUILD_SPEC.md` (ability combat, 4→5 parts,
affinities shoot/aim/melee/defense). `NUCLEO_PLAN.md` is a redesign. Reusable
substrate: `shared/rng` (mulberry32 — `createRng`, `intRange`, `chance`),
`persistence/` (IndexedDB SaveRepository: `load()/save()`), `render/` (Canvas2D
layered sprite compositor — `drawBot`, poses, palette, egg), `nucleo/` birth +
hatching machine, `crianza/` feed/train/play/repair + decay, `taller/` part
factory + buildBot + inventory + procedural skin, `app/` store (Context+useReducer,
pure `gameState.ts` reducer + `GameStore.tsx` React/persistence wiring).

**Must replace/add:** card combat engine, 12-piece catalog w/ cards+passives,
rivals w/ intentions, persistent audiovisual identity, interactive hatching,
naming, habitable workshop, memories, behavior-inferred traits.

**Decision log:**
- New card engine lives in `src/duelo/` (clean greenfield, pure, deterministic).
  Old `src/combate/` is retired once `duelo/` is integrated into the UI + ghosts +
  acceptance tests (tracked as CLEANUP). Keeps "single rules implementation" honest.
- Model changes bump `APP_SCHEMA_VERSION`; incompatible saves are discarded +
  re-bootstrapped (prototype policy). F0 adds fixtures + idempotent load test.
- Spanish UI copy, English identifiers (existing convention).

---

## F0 · Baseline & saves

- [x] Read local instructions, identify stack/scripts/entrypoints/state/render/AI/storage. Run project + tests. (Audit done; baseline gates green: typecheck ✅, 275→298 tests, build.)
- [x] Playtest harness: Playwright + Chromium installed; `scripts/playtest.mjs` drives hatch→name→arena→play→react→round and screenshots to `scripts/shots/`. Used for critical visual inspection.
- [ ] Create fixtures + idempotent migration before/with the model change (duelo pieces). Current policy: schema bump discards incompatible saves. F0 exit test still pending.
- [ ] **Exit:** loading an old save twice preserves identity, pieces & progress without duplicating data. (Test: `resolveInitialSave` idempotency + a legacy-save fixture.)

## F1 · A robot to look at

- [~] Persistent **audiovisual identity**: partial. Per-núcleo **palette/color** derived from seed is consistent from the revealed core (incubator) through the arena bot. STILL TODO: dedicated eye pattern / light pulse / timbre / movement cadence / celebration gesture composed ABOVE equipment with per-model anchors; a new head keeps the gaze. (`render/` identity layer.)
- [x] **Naming** (§3.2): first-contact card "Te está mirando… ¿Cómo lo llamarás?" with editable **suggested name** (`nucleo/names.ts`, deterministic from seed). `rename` action. Personality sheet (temperament/affinities) **demoted to DEV-only** (plan: don't reveal the sheet). Verified in browser (02b/02c shots).
- [x] **Skip-hatch bug fixed**: `skipHatch` now backdates `hatchAt` (2× duration) so the Incubator's lagging 1s clock still computes `hatched` and doesn't revert the skip.
- [ ] **Interactive hatching**: capsule emits a light pattern; touching produces an echo; the core imitates the player's rhythm; skippable anytime; hatches once even on reload. (Currently: countdown + "Acelerar eclosión"; the capsule visual IS nice — egg→cracks→core reveal.)
- [ ] **Habitable workshop** as main screen: desk + robot focus, window light by local hour, charger, tools, terminal, photos, trophies. Objects → actions. Compact nav alternative. (Currently: a functional assembler screen using the OLD part catalog — needs rebuild + migration to the 12 card pieces.)
- [ ] Base animation states: reposo, atención, juego, práctica, cansancio, daño, celebración, descanso. Reactions to player prioritized over spontaneous idle.
- [ ] **Exit:** swap the whole body, reload, and still recognize eyes/sound/greeting. Creature responds to touch and does something spontaneous at rest.

## F2 · A fight worth a rematch

### F2.1 — Card combat engine (pure `src/duelo/`) ✅ CORE DONE (S1)
- [x] `cards.ts` — card dictionary from §4.5 (data-driven effects, tags, costs). 24 cards incl. core backup + Señuelo stub.
- [x] `pieces.ts` — 12-piece catalog §4.4 (HP, base armor, passive, 3 cards each) + enemy launcher.
- [x] `types.ts` — duel state: 5 pieces/side, heat, energy, zones, status, intention, reactions, phases.
- [x] `setup.ts` — build 15-card deck from 5 pieces; `removeCardsOfSource` (break removal); core Pulso/Enfriar always available.
- [x] `resolve.ts` — damage order (§4.2): offensive mods (passives + heat ×1.2) → reaction → coverage split (⌈½⌉ to torso, excess back to head, mark skips once) → per-destination armor → shield → integrity → breaks. All 11 resolver tests green.
- [x] heat bands in resolver + engine: 50–99 (+20%), 80–99 close penalty (−5), 100+ shutdown (cut actions/reactions, reset 40). Sobrecarga once/round. Overclock (once/duel, 80–99, free cost≤2, +15 heat).
- [x] `engine.ts` — round loop: upkeep (expire/−10 heat/+3 energy/draw-to-5), AI commits intention, player queues, reaction windows (one per threat, revalidate source/target), end-of-round keep ≤2, attrition from round 13 (warn 11). `applyInput` pure (clones; preview = no mutation).
- [x] `ai.ts` intention per rival pattern; `rivals.ts` Chatarra/Puño/Fantasma + STARTER_PLAYER.
- [x] Deterministic replay test (same seed+orders ⇒ identical log/HP). 12 engine tests green. **Total duelo: 23 tests.**
- [ ] **TODO deeper engine coverage:** Pulso EM disable→restore-on-expiry across rounds; Overclock-not-duplicated-after-redraw; empty-hand/exhausted-deck/reaction-without-energy/double-KO edge cases; full Misil scenario driven through `applyInput` (needs deterministic hand control).
- [ ] **TODO Señuelo** redirect-to-another-piece (bond unlock) not yet implemented (stubbed as guided-cancel).
- [ ] **TODO Analizar** discard is auto (deterministic worst-cost) — make interactive later.

### F2.2 — Arena UI + integration  (S1: playable slice built & browser-verified)
- [x] **Arena screen** (`app/screens/ArenaScreen.tsx` + `app/dueloDisplay.ts` adapter): facing bots (canvas via `drawBot`), per-piece HP, heat/energy meters, enemy **intention** announced (source→target→dmg), hand with cost/tags/text, **exact preview** (via `applyInput` on a clone — the real resolver), reaction window, keep-≤2, rematch. Cool/contrasted theme (§6). Reachable from nav. **Zero console errors in playtest.**
- [x] Selecting a card → legal targets + disabled-with-reason + estimated damage/heat/coverage before spending; compact last-round log.
- [x] Break-removes-cards verified live: undefended arm broken by Misil → its cards vanish from hand → new intention next round.
- [ ] **Animation beats** (anticipation, impact pause, recoil, eye reaction, broken piece detaches, smoke/sparks ∝ damage): NOT YET. Currently instant state change + log + HP bars. Reduced-motion toggle. **Biggest game-feel gap.**
- [x] **Integration with save** (S1 cont.): `SaveState` gains `loadout` (duelo model-id per slot) + `ownedModels`; **schema bumped to 3** (tests use the constant symbolically → green). New **card-based `TallerScreen`** equips the 5 slots from owned models with live bot preview + **full 15-card deck + cost curve + passives** (§4.1/§6). Arena reads `playerLoadout(save)`. **Victory reward** = choose 1 of 3 unowned pieces → `unlockModel` (claim-once). Full loop hatch→name→**Taller(equip)**→Arena→fight→win→reward verified in-browser (zero console errors). Old `WorkshopScreen` orphaned from nav (test still green).
- [ ] Result screen causal: in-arena result shows winner + round + reward; "repair free" messaging on loss. Still TODO: separate damage suffered / auto-repair / pending / duplicates, persistent cross-fight damage (fights currently start fresh-HP = implicit free repair). Old `ResultScreen` still uses old engine.
- [ ] Resolve ALL branches of the Misil acceptance scenario through the UI: Interferencia reserve, Blindaje reactivo, Perforante, Pulso EM, Sobrecarga/Overclock risk, unprotected break. (Resolver-level math verified in tests; UI-driven branch coverage pending deterministic hand control.)
- [ ] **Exit:** from the workshop you can win, lose, repair, modify the deck and fight again without reloading. No screen requires dev tools. (Rematch works in-arena; workshop↔arena loop pending integration.)

## F3 · First complete playable version

- [~] All 12 player pieces (owned/unlockable) ✅ + 3 rivals ✅ + comparative assembly preview (silhouette/passives/cards-in-out/cost-curve) ✅ + rewards choose-1-of-3 ✅. STILL TODO: training/care wired to the duelo build, **traits inferred by behavior** (§5.1), synergy hints in the preview.
- [ ] Memories (§5.3): structured events, localized templates, dedup keys, name/equipment snapshots; each important memory reappears outside the diary. **Not started.**
- [ ] **Exit:** play from empty save to a rematch with a different piece ✅ (reachable now). See a consequence in the workshop, reload, confirm rival & robot remember what happened — **needs memories + persistence of the rematch consequence.**
- [ ] Run §10 sims + playtests. Fix the loop before expanding content. Document pending human validation without inventing results.

---

## §10 regression tests to encode (acceptance)

- [ ] Each valid build = 15 cards before breaks; no card belongs to another piece; two same-model arms stay independent.
- [ ] Coverage: torso at 3 HP + 20 dmg unmitigated ⇒ torso breaks + 17 to head. Mark skips coverage once.
- [ ] Destroying the source removes its cards from all zones, cancels its threat, doesn't remove identical cards from another source; temp-disable restores on expiry.
- [ ] Heat at 49/50/79/80/99/100. Sobrecarga once/round. Overclock not duplicated after redraw. Never negative energy.
- [ ] Empty hand, exhausted deck, reaction w/o energy, double KO, simultaneous effects, attrition, interrupted game. Preview never mutates state.
- [ ] Same version/seed/initial/orders ⇒ same log. Speeding up animations doesn't change result.
- [ ] Reopening Result doesn't re-grant rewards. Return after 30 days doesn't harm the robot. Repeating Play doesn't create duplicate milestones.
- [ ] Full E2E: egg → rematch memory → save recovery. Also a migrated player + a resourceless defeat.

## Cleanup / tech-debt
- [x] Retired obsolete `WorkshopScreen.tsx` + `.test.tsx` (replaced by `TallerScreen`). Added pure `app/loadout.test.ts` for the new loadout/reward logic.
- [ ] Retire old `src/combate/` once `duelo/` is wired into ghosts + acceptance. Update `app/`, `render/battle`, ghosts, crianza coupling, acceptance tests. Also old `CombatScreen.tsx`/`ResultScreen.tsx` (still routed as `combate`, off-nav).
- [ ] Delete orphan `src/app/CombatCanvas.tsx` (T-4). Remove stray root files (`build.txt`, `run_summary.txt`, `touched.txt`, `vitest-stdout.json`).
- [ ] Remove dev-only diagnostics from public experience; Spanish consistency; Result only after an encounter.

## ⚠️ Test-infra note (IMPORTANT for the gate)
- The full `npm test` was **secretly OOM-ing** (JS heap) — prior sessions' gate checks piped through `| tail`, whose exit code (0) masked vitest's real exit (1). **Always capture the REAL exit code** (`(npm.cmd test > f.txt 2>&1; echo EXIT=$? >> f.txt)`), never `npm test | tail`.
- Root cause: `src/app/screens/WorkshopScreen.test.tsx` (RTL + userEvent + canvas) leaked unboundedly and never completed → worker OOM. **Removed** (obsolete; tested replaced code).
- Fix in `vite.config.ts`: `pool: 'vmThreads'` + `poolOptions.vmThreads.memoryLimit: 0.7` — runs each file in a fresh VM context and recycles the worker, bounding heap. (NODE_OPTIONS does NOT propagate to vitest workers; use `poolOptions.*.execArgv` if you need per-worker heap.)
- **Current state: typecheck ✓ · 36 files / 321 tests ✓ (real exit 0) · build ✓.**

## Session log
- **S1 (2026-12-17):** Audited repo. Confirmed card-combat rewrite needed. Created this checklist. Baseline green.
  Built the **full `src/duelo/` card engine** (types, cards, pieces, setup, rng, resolve, heat, ai, rivals, engine, index) — pure, deterministic, **23 tests green**, covers §4 + key §10 scenarios (15-card deck, coverage 17-to-head, mark-skips-coverage, break-removes-source, heat bands, Misil-branch math, determinism, preview immutability).
  Built the **Arena UI** (`ArenaScreen.tsx` + `dueloDisplay.ts` + arena CSS): facing bots, per-piece HP, heat/energy meters, enemy intention, hand w/ cost+tags+text, exact preview, reaction windows, keep-≤2, rematch, rival picker. **Browser-verified via Playwright, zero console errors.**
  **F1 naming**: `nucleo/names.ts` (suggested names) + `rename` action + first-contact card; personality sheet → DEV-only (§3.2). **Fixed skip-hatch revert bug.** Identity color persists hatch→arena.
  Full gate: **typecheck ✓ · 298 tests ✓ · build ✓.**
  **THEN (same session): save integration.** `SaveState.loadout` + `ownedModels`, schema→3, new **card `TallerScreen`** (equip from 12 pieces, 15-card deck + cost curve + passives preview), Arena reads the real loadout, **victory reward (1 of 3)**. Full loop hatch→name→Taller→Arena→win→reward browser-verified, zero console errors. Gate re-confirmed **typecheck ✓ · tests ✓ · build ✓**.
  **NEXT (resume here):** (1) **Memories** (§5.3) + **traits-by-behavior** (§5.1) — biggest F3 gap for emotional payoff; needs structured events in the save + reappearance in Taller/Arena. (2) **Animation beats** in the arena (impact pause / recoil / broken-piece detach / reduced-motion) — biggest game-feel gap. (3) Wire training/care to the duelo build; synergy hints in Taller. (4) Persistent cross-fight damage + a proper causal Result screen; rival memory/adaptation (§7). (5) Deeper engine tests (Pulso EM expiry, Overclock-no-dup, double-KO, empty-deck). (6) Retire old `src/combate/` + `WorkshopScreen` once duelo is wired through ghosts + acceptance; delete stray root files.
  Dev server note: port 5173 occupied → ran on **5174**. Playtest: `node scripts/playtest.mjs` with `URL=http://localhost:<port>/` → shots in `scripts/shots/`.
  **Also this session: discovered + fixed a hidden gate OOM** (see Test-infra note above). Retired obsolete `WorkshopScreen`, added `app/loadout.test.ts`, switched vitest to `vmThreads`. Gate re-verified with REAL exit codes: typecheck 0 · 321 tests 0 · build 0.
