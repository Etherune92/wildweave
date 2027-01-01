# Phaser Asset Replacement Backlog

Systematic tracker of all currently procedural / Phaser-drawn art assets in **Wildweave: Tapestry of Veyra** that should be replaced with painted Nano Banana PNG assets (`public/assets/`) as image generation quota frees up.

> **Note:** This is strictly an art-production checklist, not a Game Design Document. The single source of truth GDD remains in Google Docs.

## Summary Counts
- **Total Pending Items:** **22** standalone painted assets (plus **7** matching empty-slot silhouettes that can either be desaturated copies or kept minimal)
- **Completed:** 0 / 22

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

## 3. Combat Status & Lock Overlays (`src/scenes/GameScene.ts` — 3 Pending)
Currently drawn procedurally via `drawWovenBriarBorder()` and inline `Graphics` padlock.

- [ ] `briar-vine-tile.png` — Compact thorny brown/royal-purple braided vine square border (`128×128 px`, open center)
- [ ] `briar-vine-objective.png` — Horizontal braided brown/purple thorny vine border for objective bar (`~320 px` wide, open center)
- [ ] `icon-padlock.png` — Ornate dark-wood & burnished-gold padlock (reused on locked skills & locked objective bars, `96×96 px`)

---

## 4. Boss & Reward Badges (`src/scenes/WorldMapScene.ts`, `src/scenes/GameScene.ts` — 2 Pending)

- [ ] `icon-boss-crest.png` — Gold-outlined monster-head boss emblem (`160×160 px`)
- [ ] `res-xp-badge.png` — Luminous golden star / weaving-spark XP medal (`128×128 px`)

---

## 5. Paperdoll Empty-Slot Silhouettes (`src/scenes/CharacterScene.ts` — Optional, 7 Slots)
Currently drawn cleanly as subtle muted silhouettes (`cloak`, `charm`, `armor`, `offhand`, `gloves`, `boots`, `ring`). These can remain procedural or be replaced once the 14 equipment PNGs above are done.

## Already Replaced / Real PNGs (Reference)
- Weapons (4): `weapon-ashwood-loom.png`, `weapon-dewdrop-spindle.png`, `weapon-ember-shuttle.png`, `weapon-briar-scepter.png`
- Resources (6): `res-coins.png`, `res-twilight-wood.png`, `res-frayed-silk.png`, `res-dewdrop-crystal.png`, `res-briar-thorn.png`, `res-sunlit-amber.png`
- Sanctuary Map & Pins (7): `sanctuary-map.png`, `sanctuary-fishing.png`, `sanctuary-crafting.png`, `sanctuary-shop.png`, `sanctuary-hearthfire.png`, `sanctuary-greenhouse.png`, `sanctuary-archive.png`
- Home Navigation & Bag (5): `icon-world-map.png`, `icon-hero.png`, `icon-sanctuary.png`, `icon-portal.png`, `inventory-bag.png`
- Combat Status Overlay (1): `sun-glare-tile.png`
