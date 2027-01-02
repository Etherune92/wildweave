# Phaser Asset Replacement Backlog

Systematic tracker of all currently procedural / Phaser-drawn art assets in **Wildweave: Tapestry of Veyra** that should be replaced with painted Nano Banana PNG assets (`public/assets/`) as image generation quota frees up.

> **Note:** This is strictly an art-production checklist, not a Game Design Document. The single source of truth GDD remains in Google Docs.

## Summary Counts
- **Total Pending Items:** **26** standalone painted assets (plus **7** matching empty-slot silhouettes that can either be desaturated copies or kept minimal)
- **Completed:** 0 / 26

---

## 0. Chapter 3 Guardian Portraits (Blocked by HTTP 429 Quota — 7 Pending)
Style anchor: High-contrast painted cozy fantasy creature portrait, thick dark outline, transparent background, no text.

- [ ] `guardian-rime-beetle.png` — Rime-Shell Beetle (`3-1`)
- [ ] `guardian-glacier-wisp.png` — Glacier Wisp (`3-2`)
- [ ] `guardian-hoarfrost-lynx.png` — Hoarfrost Lynx (`3-3` & `3-8`)
- [ ] `guardian-snowdrift-owl.png` — Snowdrift Owl (`3-5` & `3-9`)
- [ ] `guardian-crystal-goat.png` — Crystal-Horn Goat (`3-6`)
- [ ] `guardian-boreal-stag.png` — Boreal Stag (`3-7`)
- [ ] `boss-permafrost-mammoth.png` — Permafrost Mammoth Boss (`3-10`)

---

## 1. Starter Equipment Icons (`src/ui/EquipmentArt.ts` — 14 Pending)
Style anchor: High-contrast painted cozy fantasy icon, thick dark outline, carved dark wood / burnished gold / jewel-toned accents, transparent background, `160×160 px` max, no text.

- [ ] `equip-moss-hemmed-mantle.png` — Cloak (`moss-hemmed-mantle`)
- [ ] `equip-dawn-thread-shawl.png` — Cloak (`dawn-thread-shawl`)
- [ ] `equip-dewdrop-pendant.png` — Charm (`dewdrop-pendant`)
- [ ] `equip-amber-glint-talisman.png` — Charm (`amber-glint-talisman`)
- [ ] `equip-weavers-linen-tunic.png` — Armor (`weavers-linen-tunic`)
- [ ] `equip-briar-stitched-jerkin.png` — Armor (`briar-stitched-jerkin`)
- [ ] `equip-loomhaven-spool.png` — Offhand (`loomhaven-spool`)
- [ ] `equip-sun-glass-prism.png` — Offhand (`sun-glass-prism`)
- [ ] `equip-thread-keeper-mitts.png` — Gloves (`thread-keeper-mitts`)
- [ ] `equip-sun-woven-wraps.png` — Gloves (`sun-woven-wraps`)
- [ ] `equip-dew-walker-boots.png` — Boots (`dew-walker-boots`)
- [ ] `equip-cloud-bough-striders.png` — Boots (`cloud-bough-striders`)
- [ ] `equip-knotwork-copper-band.png` — Ring (`knotwork-copper-band`)
- [ ] `equip-solstice-signet.png` — Ring (`solstice-signet`)

---

## 2. Tapestry Archive Tab Icons (`src/scenes/SanctuaryScene.ts` — 3 Pending)
Replaces `drawArchiveTabIcon()` (`128×128 px` transparent PNGs).

- [ ] `icon-archive-bestiary.png` — Horned beast / paw crest
- [ ] `icon-archive-equipment.png` — Crossed shield & weaver's blade
- [ ] `icon-archive-lore.png` — Unfurled parchment scroll with gold wax seal

---

## 3. Boss & Reward Badges (`src/scenes/WorldMapScene.ts`, `src/scenes/GameScene.ts` — 2 Pending)

- [ ] `icon-boss-crest.png` — Gold-outlined monster-head boss emblem (`160×160 px`)
- [ ] `res-xp-badge.png` — Luminous golden star / weaving-spark XP medal (`128×128 px`)

---

## 4. Paperdoll Empty-Slot Silhouettes (`src/scenes/CharacterScene.ts` — Optional, 7 Slots)
Currently drawn cleanly as subtle muted silhouettes (`cloak`, `charm`, `armor`, `offhand`, `gloves`, `boots`, `ring`). These can remain procedural or be replaced once the 14 equipment PNGs above are done.

## Intentionally Kept Procedural (Excluded from Backlog)
- `briar-vine-tile` & `briar-vine-objective` (`drawWovenBriarBorder()` braided brown/royal-purple vines in `GameScene.ts`)
- `icon-padlock` (inline padlock icon in `GameScene.ts`; generated draft saved in artifacts at `icon_padlock_1798836583287.png` for future use)

## Already Replaced / Real PNGs (Reference)
- Weapons (4): `weapon-ashwood-loom.png`, `weapon-dewdrop-spindle.png`, `weapon-ember-shuttle.png`, `weapon-briar-scepter.png`
- Resources (6): `res-coins.png`, `res-twilight-wood.png`, `res-frayed-silk.png`, `res-dewdrop-crystal.png`, `res-briar-thorn.png`, `res-sunlit-amber.png`
- Sanctuary Map & Pins (7): `sanctuary-map.png`, `sanctuary-fishing.png`, `sanctuary-crafting.png`, `sanctuary-shop.png`, `sanctuary-hearthfire.png`, `sanctuary-greenhouse.png`, `sanctuary-archive.png`
- Home Navigation & Bag (5): `icon-world-map.png`, `icon-hero.png`, `icon-sanctuary.png`, `icon-portal.png`, `inventory-bag.png`
- Combat Status Overlay (1): `sun-glare-tile.png`
