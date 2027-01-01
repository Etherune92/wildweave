# Project Matchology

A calm, high-contrast, mobile-ready Match-3 RPG set in the Deep Enchanted Forest, built with **Vite**, **TypeScript**, and **Phaser 3**.

## Features

- **Mobile-Ready 9:16 Portrait Layout (540×960):** Configured with `Phaser.Scale.FIT` + `Phaser.Scale.CENTER_BOTH`, safe-area CSS insets (`env(safe-area-inset-*)`), disabled pinch-zoom/scroll bounce, and unified pointer/touch **tap-to-swap** and **drag-to-swap** controls.
- **5 High-Contrast Elemental Symbols:** Distinct silhouettes and jewel-tone hex colors (`Fire` `#e62247`, `Water` `#1273f5`, `Earth` `#0fc26c`, `Spirit` `#8a2be2`, `Light` `#f5a607`) for instant readability and color-blind accessibility, with an optional `isTwisted?: boolean` tile hook reserved for future chapters.
- **Chapter & Narrative System:** Data-driven **Chapter 1: The Twilight Woods** (8 stages ending with the **Tangled Briar Golem** boss), supporting both `combat` stages and pure `narrative` story stages (Stage 1-4) plus stylized RPG dialogue popups (1-1 Opening, 1-4 Mid-Chapter, 1-8 Ending).
- **Character Screen:** View and customize your active **Hero** (*The Weaver* + future locked heroes), swappable **Weapons / Gear** with live stat modifiers, and **3 Equipped Spells**.
- **Objective-Driven Puzzle Combat & Auto-Firing Specials:** Enemy HP drains directly from objective progress via glowing orbs. 2×2 square matches and Match-4 lines auto-fire directional Magic Missiles; Match-5+ triggers an outward Magic Warp Bomb.
- **Invalid Move Handling & Calm Audio:** Invalid swaps smoothly bounce back without consuming a turn. Includes organic Web Audio elemental foley and a calm Enchanted Forest RPG background soundtrack.

## Getting Started

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:5173`).

To create a production build:

```bash
npm run build
```

## Mobile Testing (Local Wi-Fi)

Build and expose the production preview server to your local network on a consistent port (`4173`):

```bash
npm run phone
```

Connect your phone to the same Wi-Fi network as your computer, then open the `http://<local-ip>:4173` **Network** URL printed by Vite in your phone's browser.

## Project Structure

- `src/types.ts` — Core interfaces for the 5 elemental symbols, tiles (with extensible `isTwisted`), chapters/stages, dialogue, heroes, weapons, spells, and stats.
- `src/config.ts` — Phaser 3 Scale Manager config, Deep Enchanted Forest palette, and portrait layout metrics.
- `src/game/MatchBoard.ts` — Pure 7×7 match-3 engine (3+ lines, 2×2 squares, auto-firing Match-4/5 specials, swap validation, gravity/refill, deadlock reshuffle).
- `src/game/RpgState.ts` — Chapter/Stage campaign manager, objective-synced Enemy HP, enemy turn counter, Hero/Weapon/Spell loadout state.
- `src/game/AudioSynth.ts` — Organic Web Audio elemental foley + calm fantasy RPG soundtrack.
- `src/ui/DialogueModal.ts` — Stylized dark-wood/burnished-gold RPG dialogue popup component.
- `src/scenes/BootScene.ts` — Asset loader, fallback silhouettes, feathered box-free spirits, and hero portraits.
- `src/scenes/HomeScene.ts` — Enchanted Forest title screen with Play + Character / Sanctuary / Settings navigation.
- `src/scenes/CharacterScene.ts` — Portrait Character Screen for Heroes, Weapons/Gear, and Active Spell Loadout.
- `src/scenes/GameScene.ts` — Playable encounter & narrative stage scene with centered living Forest Spirit and Hero panel below the board.

## Art Assets (`public/assets/`)

- `public/assets/forest-bg.png` — 9:16 twilight deep enchanted forest backdrop
- `public/assets/fire.png` — Stylized crimson Flame symbol (`#e62247`)
- `public/assets/water.png` — Cobalt swirling Wave/Droplet symbol (`#1273f5`)
- `public/assets/earth.png` — Forest emerald Leaf symbol (`#0fc26c`)
- `public/assets/spirit.png` — Royal violet Crescent & Arcane Star symbol (`#8a2be2`)
- `public/assets/light.png` — Amber-gold Sunburst symbol (`#f5a607`)
- `public/assets/mossy-dew-spirit.png` — Mossy Dew Spirit portrait
- `public/assets/canopy-ember-wisp.png` — Canopy Ember Wisp portrait
- `public/assets/tangled-briar-golem.png` — Tangled Briar Golem portrait
