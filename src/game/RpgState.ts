import {
  BestiaryEntryConfig,
  ChapterBonusNodeConfig,
  ChapterConfig,
  ChapterStageConfig,
  ELEMENTS,
  ElementType,
  EncounterConfig,
  EnemyAttackOutcome,
  EquipmentItemConfig,
  EquipmentSlotId,
  HeroId,
  HeroProfile,
  HeroStats,
  ObjectiveTileImpact,
  PuzzleObjectiveState,
  ResourceConfig,
  ResourceId,
  SpellConfig,
  SpellId,
  SkillSlotSpec,
  StageRewardBundle,
  TileData,
  WeaponConfig,
  WeaponId,
} from '../types';

export const MAX_MANA = 20;
export const SAVE_STORAGE_KEY = 'matchology_save';
export const CURRENT_SAVE_VERSION = 2;

const LEGACY_PROGRESS_KEY = 'matchology_progress_v1';
const LEGACY_INTRO_KEY = 'matchology_intro_seen';
const LEGACY_SKIP_INTRO_KEY = 'matchology_skip_intro';

export interface SavedState {
  version: number;
  completedStageIds: string[];
  highestUnlockedByChapter: Record<number, number>;
  hasSeenIntro: boolean;
  heroXp?: number;
  heroLevel?: number;
  activeChapterIndex?: number;
  coins?: number;
  bag?: Partial<Record<ResourceId, number>>;
  consumablesEquipped?: string[];
  seenPreBossDialogueIds?: string[];
  seenBonusNodeIds?: string[];
  settings: {
    skipIntro: boolean;
    godModeUnlocked?: boolean;
    godModeEnabled?: boolean;
  };
}

export const EQUIPMENT_CATALOG: readonly EquipmentItemConfig[] = [
  // Cloak
  {
    id: 'moss-hemmed-mantle',
    slot: 'cloak',
    name: 'Moss-Hemmed Mantle',
    sourceHint: 'Ch. 1 Craft',
    statPreview: '+1 Max Shield',
    lore: 'Woven from soft twilight wool trimmed in living forest moss.',
    accentColor: 0x0fc26c,
    unlocked: false,
  },
  {
    id: 'dawn-thread-shawl',
    slot: 'cloak',
    name: 'Dawn-Thread Shawl',
    sourceHint: 'Ch. 2 Canopy',
    statPreview: 'Glare ward',
    lore: 'Golden canopy silk that softens relentless high-noon brilliance.',
    accentColor: 0xf5a607,
    unlocked: false,
  },
  // Charm
  {
    id: 'dewdrop-pendant',
    slot: 'charm',
    name: 'Dewdrop Pendant',
    sourceHint: 'Twilight Pond Fishing',
    statPreview: '+2 Max HP',
    lore: 'A cool cobalt teardrop crystal humming with gentle pond ripples.',
    accentColor: 0x1273f5,
    unlocked: false,
  },
  {
    id: 'amber-glint-talisman',
    slot: 'charm',
    name: 'Amber Glint Talisman',
    sourceHint: 'Ch. 2 Craft / Shop',
    statPreview: '+1 Light affinity',
    lore: 'Warm honey resin cradling a captured spark from the Sunlit Canopy.',
    accentColor: 0xf5a607,
    unlocked: false,
  },
  // Armor
  {
    id: 'weavers-linen-tunic',
    slot: 'armor',
    name: "Weaver's Linen Tunic",
    sourceHint: 'Loomhaven Archive',
    statPreview: '+2 Max HP · +1 Shield',
    lore: 'Traditional ceremonial tunic worn by initiates of the Order of Weavers.',
    accentColor: 0x0fc26c,
    unlocked: false,
  },
  {
    id: 'briar-stitched-jerkin',
    slot: 'armor',
    name: 'Briar-Stitched Jerkin',
    sourceHint: 'Ch. 1 Boss Craft',
    statPreview: '+3 Max Shield',
    lore: 'Reinforced bark-cloth laced with pacified violet-brown briar threads.',
    accentColor: 0x8a2be2,
    unlocked: false,
  },
  // Offhand
  {
    id: 'loomhaven-spool',
    slot: 'offhand',
    name: 'Loomhaven Spool',
    sourceHint: 'Ch. 1 Archive',
    statPreview: '+1 Water start mana',
    lore: 'Balanced wooden spindle wound with damp, shimmering silver thread.',
    accentColor: 0x1273f5,
    unlocked: false,
  },
  {
    id: 'sun-glass-prism',
    slot: 'offhand',
    name: 'Sun-Glass Prism',
    sourceHint: 'Ch. 2 Archive',
    statPreview: 'Refracted shimmer',
    lore: 'Splits blinding sunlight into calm, manageable ribbons of jewel color.',
    accentColor: 0xf5a607,
    unlocked: false,
  },
  // Gloves
  {
    id: 'thread-keeper-mitts',
    slot: 'gloves',
    name: 'Thread-Keeper Mitts',
    sourceHint: 'Ch. 1 Craft',
    statPreview: 'Steady grip',
    lore: 'Supple stitched wraps crafted to keep loose frayed threads from slipping.',
    accentColor: 0x0fc26c,
    unlocked: false,
  },
  {
    id: 'sun-woven-wraps',
    slot: 'gloves',
    name: 'Sun-Woven Wraps',
    sourceHint: 'Ch. 2 Craft',
    statPreview: 'Flare ward',
    lore: 'Insulated amber-cuffed handwraps protecting Weavers from erratic sparks.',
    accentColor: 0xe62247,
    unlocked: false,
  },
  // Boots
  {
    id: 'dew-walker-boots',
    slot: 'boots',
    name: 'Dew-Walker Boots',
    sourceHint: 'Ch. 1 Craft',
    statPreview: 'Twilight Woods',
    lore: 'Soft moss-soled boots that leave no disturbance along misty forest trails.',
    accentColor: 0x0fc26c,
    unlocked: false,
  },
  {
    id: 'cloud-bough-striders',
    slot: 'boots',
    name: 'Cloud-Bough Striders',
    sourceHint: 'Ch. 2 Craft',
    statPreview: 'Canopy bridges',
    lore: 'Light leather boots laced with golden cord for high-altitude crossings.',
    accentColor: 0xf5a607,
    unlocked: false,
  },
  // Ring
  {
    id: 'knotwork-copper-band',
    slot: 'ring',
    name: 'Knotwork Copper Band',
    sourceHint: 'Ch. 1 Archive / Shop',
    statPreview: "Weaver's seal",
    lore: 'Engraved with the five-strand knot of Loomhaven—quiet symbol of balance.',
    accentColor: 0xf4c753,
    unlocked: false,
  },
  {
    id: 'solstice-signet',
    slot: 'ring',
    name: 'Solstice Signet',
    sourceHint: 'Ch. 2 Boss (2-8)',
    statPreview: 'Amber sunburst',
    lore: 'Warm golden band awarded upon soothing the Sovereign of Perpetual Noon.',
    accentColor: 0xf5a607,
    unlocked: false,
  },
] as const;

export const BESTIARY_CATALOG: readonly BestiaryEntryConfig[] = [
  // Chapter 1 — The Twilight Woods
  {
    id: 'mossy-dew-spirit',
    chapter: 1,
    name: 'Mossy Dew Spirit',
    stages: 'Ch. 1 (1-1, variants)',
    portraitKey: 'spirit-mossy-dew',
    cadence: 'Every 3 moves',
    attackName: 'Dew Splash',
    damage: '10',
    boardEffect: 'None',
    description:
      'Soft, glassy droplets ripple outward from the spirit and splash gently across the lower dock with a cool twilight sheen.',
    accentColor: 0x1273f5,
  },
  {
    id: 'canopy-ember-wisp',
    chapter: 1,
    name: 'Canopy Ember Wisp',
    stages: 'Ch. 1 (1-2, variants)',
    portraitKey: 'spirit-canopy-ember',
    cadence: 'Every 3 moves',
    attackName: 'Ember Flicker',
    damage: '12',
    boardEffect: 'None',
    description:
      'Quick amber sparks curl off the wisp in a playful arc, popping lightly against the hero bar with a faint wooden chime.',
    accentColor: 0xe62247,
  },
  {
    id: 'tangled-briar-golem-p1',
    chapter: 1,
    name: 'Tangled Briar Golem (Phase 1)',
    stages: 'Ch. 1 (1-8 Boss)',
    portraitKey: 'spirit-tangled-briar',
    cadence: 'Every 2 moves',
    attackName: 'Briar Rune',
    damage: '12',
    boardEffect: 'None',
    description:
      'A pulsing amethyst-emerald rune flares across its stone chest, sending a heavy, echoing thump down through the board.',
    accentColor: 0x0fc26c,
  },
  {
    id: 'tangled-briar-golem-p2',
    chapter: 1,
    name: 'Tangled Briar Golem (Phase 2)',
    stages: 'Ch. 1 (1-8 Boss)',
    portraitKey: 'spirit-tangled-briar',
    cadence: 'Every 2 moves',
    attackName: 'Overgrown Slam',
    damage: '12',
    boardEffect: 'Weaves 2–3 Briar-entangled tiles (freezes remaining objective until cleared)',
    description:
      'Thorny vines erupt outward as the golem slams down, rattling the board frame and wrapping tiles in glowing amethyst-brown briars.',
    accentColor: 0x8a2be2,
  },
  // Chapter 2 — The Sunlit Canopy
  {
    id: 'blinded-ember-wisps',
    chapter: 2,
    name: 'Blinded Ember Wisps',
    stages: 'Ch. 2 (2-1, 2-6)',
    portraitKey: 'spirit-blinded-wisps',
    cadence: 'Every 3 moves',
    attackName: 'Erratic Flare / Frantic Spark',
    damage: '12 (2-1) / 14 (2-6)',
    boardEffect: 'None (2-1) / Wave-based glare, max 3 waves (2-6)',
    description:
      'The trio of squinting wisps jolt and scatter wild, staccato bursts of hot golden-white sparks in all directions like loose fireworks.',
    accentColor: 0xf5a607,
  },
  {
    id: 'sun-moth-herald',
    chapter: 2,
    name: 'Sun-Moth Herald',
    stages: 'Ch. 2 (2-2)',
    portraitKey: 'spirit-sun-moth',
    cadence: 'Every 3 moves',
    attackName: 'Dazzling Flutter',
    damage: '13',
    boardEffect: 'Wave-based glare (max 3 waves)',
    description:
      'A frantic beat of amber-white wings kicks up a bright wave of shimmering dust that sweeps down across the board.',
    accentColor: 0xf5a607,
  },
  {
    id: 'gilded-bark-stag',
    chapter: 2,
    name: 'Gilded Bark Stag',
    stages: 'Ch. 2 (2-3)',
    portraitKey: 'spirit-gilded-stag',
    cadence: 'Every 3 moves',
    attackName: 'Sunburst Antlers',
    damage: '14',
    boardEffect: 'None',
    description:
      'The stag lowers its blazing antlers and stamps once, sending a sharp, shimmering arc of golden glare rippling across the board.',
    accentColor: 0x0fc26c,
  },
  {
    id: 'resonant-gale-wisp',
    chapter: 2,
    name: 'Resonant Gale Wisp',
    stages: 'Ch. 2 (2-5)',
    portraitKey: 'spirit-resonant-gale',
    cadence: 'Every 3 moves',
    attackName: 'Gale Glare',
    damage: '11',
    boardEffect: 'Wave-based glare (max 3 waves, clustered)',
    description:
      'A whistling ring of wind and violet-white starlight whips sideways, briefly washing the center of the board in restless brightness.',
    accentColor: 0x8a2be2,
  },
  {
    id: 'lantern-leaf-guardian',
    chapter: 2,
    name: 'Lantern-Leaf Guardian',
    stages: 'Ch. 2 (2-7)',
    portraitKey: 'spirit-lantern-leaf',
    cadence: 'Every 3 moves',
    attackName: 'Blinding Bough',
    damage: '15',
    boardEffect: 'Wave-based glare (max 3 waves) / Shield',
    description:
      'It hoists its glowing lantern-blossom shields with a heavy metallic chime, flashing a broad amber sweep downward.',
    accentColor: 0x0fc26c,
  },
  {
    id: 'solstice-roc-p1',
    chapter: 2,
    name: 'Solstice Roc (Phase 1)',
    stages: 'Ch. 2 (2-8 Boss)',
    portraitKey: 'boss-solstice-roc',
    cadence: 'Every 3 moves',
    attackName: 'Sunflare Sweep',
    damage: '16',
    boardEffect: 'Normal Light / Fire objective',
    description:
      'Massive golden wings sweep wide across the upper stage, casting a warm, heavy curtain of amber light over the hero dock.',
    accentColor: 0xf5a607,
  },
  {
    id: 'solstice-roc-p2',
    chapter: 2,
    name: 'Solstice Roc (Phase 2)',
    stages: 'Ch. 2 (2-8 Boss)',
    portraitKey: 'boss-solstice-roc',
    cadence: 'Every 3 moves',
    attackName: 'High-Noon Scorch',
    damage: '16',
    boardEffect: 'Spawns 3–4 Blinded tiles on transition (freezes remaining objective until cleared)',
    description:
      "The Roc's solar crest flares blindingly white-gold, showering the board in harsh wavy sun-glare that freezes objective progress until broken.",
    accentColor: 0xffe082,
  },
  // Chapter 3 — The Frostbound Peaks (all carry Rime Sheen: 20% -> +2.5% -> 30% max · 2 Frost-Lock tiles)
  {
    id: 'rime-shell-beetle',
    chapter: 3,
    name: 'Rime-Shell Beetle',
    stages: 'Ch. 3 (3-1)',
    portraitKey: 'guardian-rime-beetle',
    cadence: 'Every 4 moves',
    attackName: 'Ice Shell',
    damage: '10',
    boardEffect: 'Freezes 2 random tiles (Earth) · Rime Sheen (20% → +2.5% → 30% max)',
    description:
      'A heavy scuttle and snap of frosted mandibles encases random tiles in thick, opaque rime ice with a resonant crystalline chime.',
    accentColor: 0x9ce8ff,
  },
  {
    id: 'glacier-wisp',
    chapter: 3,
    name: 'Glacier Wisp',
    stages: 'Ch. 3 (3-2)',
    portraitKey: 'guardian-glacier-wisp',
    cadence: 'Every 4 moves',
    attackName: 'Frostbite Pulse',
    damage: '11',
    boardEffect: 'Enemy Ward (2 orbs) + freezes 1 tile (Water) · Rime Sheen',
    description:
      'The wisp pulses with pale-cyan luminescence, raising a chill frost ward while glazing a tile in solid ice.',
    accentColor: 0x6cb8ff,
  },
  {
    id: 'hoarfrost-lynx',
    chapter: 3,
    name: 'Hoarfrost Lynx',
    stages: 'Ch. 3 (3-3 & 3-8)',
    portraitKey: 'guardian-hoarfrost-lynx',
    cadence: 'Every 4 moves',
    attackName: 'Chill Pounce',
    damage: '11–12',
    boardEffect: 'Siphons 2 mana + freezes 1 tile · Rime Sheen',
    description:
      'A swift, silent frost leap that drains loose magical currents and chills a needed tile beneath solid frost.',
    accentColor: 0xc785ff,
  },
  {
    id: 'snowdrift-owl',
    chapter: 3,
    name: 'Snowdrift Owl',
    stages: 'Ch. 3 (3-5 & 3-9)',
    portraitKey: 'guardian-snowdrift-owl',
    cadence: 'Every 4 moves',
    attackName: 'Gale Sweep',
    damage: '11–13',
    boardEffect: 'Freezes 2 lower-row tiles (blocks Lanterns) · Rime Sheen',
    description:
      'A broad flap of snow-dusted wings blows a chilling draft across the lower board matrix, blocking Lantern paths under ice.',
    accentColor: 0xa8e6ff,
  },
  {
    id: 'crystal-horn-goat',
    chapter: 3,
    name: 'Crystal-Horn Goat',
    stages: 'Ch. 3 (3-6)',
    portraitKey: 'guardian-crystal-goat',
    cadence: 'Every 4 moves',
    attackName: 'Shard Butt',
    damage: '12',
    boardEffect: 'Spits 2 Water orbs back + freezes 1 tile · Rime Sheen',
    description:
      'The goat lowers gleaming glacial horns and bucks hard, rattling completed water currents back onto the board grid.',
    accentColor: 0x6cb8ff,
  },
  {
    id: 'boreal-stag',
    chapter: 3,
    name: 'Boreal Stag',
    stages: 'Ch. 3 (3-7)',
    portraitKey: 'guardian-boreal-stag',
    cadence: 'Every 4 moves',
    attackName: 'Rime Antlers',
    damage: '12',
    boardEffect: 'Freezes 2 tiles (Light) + drains 2 mana · Rime Sheen',
    description:
      'A pale-blue crescent sweep of hoarfrost erupts from its frozen antlers, chilling radiant light tiles and dimming player reserves.',
    accentColor: 0x9cf0ff,
  },
  {
    id: 'permafrost-mammoth-p1',
    chapter: 3,
    name: 'Permafrost Mammoth (Phase 1)',
    stages: 'Ch. 3 (3-10 Boss)',
    portraitKey: 'boss-permafrost-mammoth',
    cadence: 'Every 4 moves',
    attackName: 'Glacial Stomp',
    damage: '14',
    boardEffect: 'Freezes 2 Fire + small Frost Ward · Rime Sheen',
    description:
      'Massive tusked stomp sends a deep shivering shockwave across the board, locking fire embers beneath glacial ice.',
    accentColor: 0x9ce8ff,
  },
  {
    id: 'permafrost-mammoth-p2',
    chapter: 3,
    name: 'Permafrost Mammoth (Phase 2)',
    stages: 'Ch. 3 (3-10 Boss)',
    portraitKey: 'boss-permafrost-mammoth',
    cadence: 'Every 4 moves',
    attackName: 'Eternal Whiteout',
    damage: '14',
    boardEffect: 'Blizzard intro, freezes middle band (Fire), drops 2 Lanterns · Rime Sheen',
    description:
      'The mammoth rears back amid a blinding howling blizzard, encasing the center board in ice while suspended lanterns plummet from above.',
    accentColor: 0xffe082,
  },
] as const;

/** Fixed alcove bonus side-nodes revealed dynamically along the Chapter 3 World Map. */
export const CHAPTER_3_BONUS_NODES: readonly ChapterBonusNodeConfig[] = [
  {
    id: 'ch3-glacier-fishing',
    title: 'Glacier Hole Casting',
    kind: 'minigame',
    subtitle: 'A serene ice-fishing alcove along the creek. Cast for rare Frostfin catches!',
    unlockAfterStageId: '3-4',
    x: 108,
    y: 590,
  },
  {
    id: 'ch3-sera-cart',
    title: "Sera's Hearth-Cart",
    kind: 'shop',
    subtitle: 'Warm trinkets, lanterns, and regional alpine supplies stocked by Sera.',
    unlockAfterStageId: '3-5',
    x: 428,
    y: 468,
  },
  {
    id: 'ch3-lost-lantern',
    title: 'Lost Lantern',
    kind: 'quest',
    subtitle: 'Side-Quest: Rescue a shivering Dew Spirit stranded on a high frost shelf.',
    unlockAfterStageId: '3-7',
    x: 112,
    y: 326,
  },
] as const;

export const RESOURCE_CATALOG: readonly ResourceConfig[] = [
  {
    id: 'twilight-wood',
    name: 'Twilight Wood',
    textureKey: 'res-twilight-wood',
    description: 'Enchanted bark for basic crafting, poultices & loom upgrades.',
    accentColor: 0x0fc26c,
  },
  {
    id: 'frayed-silk',
    name: 'Frayed Silk',
    textureKey: 'res-frayed-silk',
    description: 'Luminous Tapestry thread for charms, trims & repairs.',
    accentColor: 0xf4c753,
  },
  {
    id: 'dewdrop-crystal',
    name: 'Dewdrop Crystal',
    textureKey: 'res-dewdrop-crystal',
    description: 'Condensed twilight dew for healing poultices & Water crafts.',
    accentColor: 0x1273f5,
  },
  {
    id: 'briar-thorn',
    name: 'Briar Thorn',
    textureKey: 'res-briar-thorn',
    description: 'Resonant thorn shard for Briar Scepter & Earth upgrades.',
    accentColor: 0x8a2be2,
  },
  {
    id: 'sunlit-amber',
    name: 'Sunlit Amber',
    textureKey: 'res-sunlit-amber',
    description: 'Warm canopy resin for glare charms & Merchant trades.',
    accentColor: 0xf5a607,
  },
] as const;

export const RESOURCE_MAP: Readonly<Record<ResourceId, ResourceConfig>> = Object.fromEntries(
  RESOURCE_CATALOG.map((r) => [r.id, r])
) as Record<ResourceId, ResourceConfig>;

const ALL_RESOURCE_IDS: readonly ResourceId[] = RESOURCE_CATALOG.map((r) => r.id);

/**
 * 3-Active / 2-Passive Skill Slot architecture (aligned with GDD Section 5):
 *   - Hero (Lv. 1): 1 Active (Soothing Rain) + 1 Passive (Staggering Weave)
 *   - Weapon (Lv. 5 / 10 / 15): 2 Active + 1 Passive
 */
export const WEAVER_SKILL_SLOTS: readonly SkillSlotSpec[] = [
  {
    id: 'hero-active-soothing-rain',
    source: 'hero',
    kind: 'active',
    name: 'Soothing Rain',
    shortDesc: 'Heal +20 HP (10 Water)',
    unlockLevel: 1,
    element: 'water',
  },
  {
    id: 'hero-passive-staggering-weave',
    source: 'hero',
    kind: 'passive',
    name: 'Staggering Weave',
    shortDesc: '50% chance on 4+ match to delay enemy +1 turn (max +1/move)',
    unlockLevel: 1,
    element: 'light',
  },
  {
    id: 'weapon-active-1',
    source: 'weapon',
    kind: 'active',
    name: 'Elemental Breeze',
    shortDesc: 'Weapon Active 1 · Clear row',
    unlockLevel: 5,
    element: 'fire',
  },
  {
    id: 'weapon-active-2',
    source: 'weapon',
    kind: 'active',
    name: 'Bramble Shield',
    shortDesc: 'Weapon Active 2 · +20 Shield',
    unlockLevel: 10,
    element: 'earth',
  },
  {
    id: 'weapon-passive-1',
    source: 'weapon',
    kind: 'passive',
    name: 'Resonant Weave',
    shortDesc: 'Weapon Passive · TBD Mastery',
    unlockLevel: 15,
    element: 'spirit',
  },
] as const;

export const LEVEL_XP_THRESHOLDS: readonly number[] = [
  0, // unused (1-indexed)
  100, // Lv 1 -> 2 (100 total)
  125, // Lv 2 -> 3 (225 total)
  150, // Lv 3 -> 4 (375 total)
  200, // Lv 4 -> 5 (575 total — Chapter 1 yields 625 XP!)
  250, // Lv 5 -> 6
  275, // Lv 6 -> 7
  300, // Lv 7 -> 8
  325, // Lv 8 -> 9
  350, // Lv 9 -> 10 (Chapter 2 pacing)
];

export const HERO_CATALOG: readonly HeroProfile[] = [
  {
    id: 'weaver',
    name: 'The Weaver',
    title: 'Keeper of the Five Currents',
    description: 'Channels Fire, Water, Earth, Spirit & Light to mend the Shattered Tapestry.',
    portraitKey: 'hero-weaver',
    avatarKey: 'hero-weaver',
    bodyPortraitKey: 'hero-weaver-body',
    affinity: 'light',
    baseMaxHp: 40,
    unlocked: true,
  },
  {
    id: 'ember-channeler',
    name: 'Ember Channeler',
    title: 'Flame Weaver',
    description: 'Specializes in Fire bursts and sweeping row clears.',
    portraitKey: 'hero-weaver',
    avatarKey: 'hero-weaver',
    bodyPortraitKey: 'hero-weaver-body',
    affinity: 'fire',
    baseMaxHp: 95,
    unlocked: false,
    unlockHint: 'Unlocks in Chapter 2',
  },
  {
    id: 'tidebinder',
    name: 'Tidebinder',
    title: 'Mist Mender',
    description: 'Deepens Water restoration and soothing rain efficacy.',
    portraitKey: 'hero-weaver',
    avatarKey: 'hero-weaver',
    bodyPortraitKey: 'hero-weaver-body',
    affinity: 'water',
    baseMaxHp: 105,
    unlocked: false,
    unlockHint: 'Unlocks in Chapter 2',
  },
  {
    id: 'earthweaver',
    name: 'Earthweaver',
    title: 'Root Guardian',
    description: 'Reinforces Earth bramble wards and higher Shield caps.',
    portraitKey: 'hero-weaver',
    avatarKey: 'hero-weaver',
    bodyPortraitKey: 'hero-weaver-body',
    affinity: 'earth',
    baseMaxHp: 115,
    unlocked: false,
    unlockHint: 'Unlocks in Chapter 3',
  },
] as const;

export const WEAPON_CATALOG: readonly WeaponConfig[] = [
  {
    id: 'ashwood-loom',
    name: 'Ashwood Loomstaff',
    textureKey: 'weapon-ashwood-loom',
    statSummary: '+10 Max HP · +10 Shield Cap',
    element: 'earth',
    maxHpBonus: 10,
    shieldCapBonus: 10,
    startingShield: 0,
    unlocked: true,
  },
  {
    id: 'dewdrop-spindle',
    name: 'Dewdrop Spindle',
    textureKey: 'weapon-dewdrop-spindle',
    statSummary: '+15 Max HP · Start +8 Shield',
    element: 'water',
    maxHpBonus: 15,
    shieldCapBonus: 15,
    startingShield: 8,
    unlocked: false,
    unlockHint: 'Unlocks in Chapter 2',
  },
  {
    id: 'ember-shuttle',
    name: 'Ember Shuttle',
    textureKey: 'weapon-ember-shuttle',
    statSummary: '+5 Max HP · Start +3 Fire & Water',
    element: 'fire',
    maxHpBonus: 5,
    shieldCapBonus: 0,
    startingShield: 0,
    startingManaBonus: { fire: 3, water: 3 },
    unlocked: false,
    unlockHint: 'Unlocks in Chapter 2',
  },
  {
    id: 'briar-scepter',
    name: 'Briar Scepter',
    textureKey: 'weapon-briar-scepter',
    statSummary: '+20 Max HP · Start +12 Shield',
    element: 'spirit',
    maxHpBonus: 20,
    shieldCapBonus: 20,
    startingShield: 12,
    unlocked: false,
    unlockHint: 'Heal Chapter 1 Boss (Stage 1-8)',
  },
] as const;

export const WEAPON_SKILLS_BY_ID: Readonly<Record<WeaponId, readonly SkillSlotSpec[]>> = {
  'ashwood-loom': [
    {
      id: 'ashwood-active-1',
      source: 'weapon',
      kind: 'active',
      name: 'Elemental Breeze',
      shortDesc: 'Clear a random row',
      unlockLevel: 5,
      element: 'fire',
    },
    {
      id: 'ashwood-active-2',
      source: 'weapon',
      kind: 'active',
      name: 'Bramble Shield',
      shortDesc: 'Gain +20 Shield',
      unlockLevel: 10,
      element: 'earth',
    },
    {
      id: 'ashwood-passive-1',
      source: 'weapon',
      kind: 'passive',
      name: 'Resonant Weave',
      shortDesc: 'Bonus mana on 4+ matches',
      unlockLevel: 15,
      element: 'spirit',
    },
  ],
  'dewdrop-spindle': [
    {
      id: 'dewdrop-active-1',
      source: 'weapon',
      kind: 'active',
      name: 'Tidal Mend',
      shortDesc: 'Heal +14 HP · +10 Shield',
      unlockLevel: 5,
      element: 'water',
    },
    {
      id: 'dewdrop-active-2',
      source: 'weapon',
      kind: 'active',
      name: 'Dewdrop Surge',
      shortDesc: 'Clear column & soothe glare',
      unlockLevel: 10,
      element: 'water',
    },
    {
      id: 'dewdrop-passive-1',
      source: 'weapon',
      kind: 'passive',
      name: 'Mist Ward',
      shortDesc: 'Start combat +10 Shield',
      unlockLevel: 15,
      element: 'light',
    },
  ],
  'ember-shuttle': [
    {
      id: 'ember-active-1',
      source: 'weapon',
      kind: 'active',
      name: 'Cinder Volley',
      shortDesc: 'Clear Fire row · +1 Turn',
      unlockLevel: 5,
      element: 'fire',
    },
    {
      id: 'ember-active-2',
      source: 'weapon',
      kind: 'active',
      name: 'Hearth Flare',
      shortDesc: 'Burst a 3×3 cluster',
      unlockLevel: 10,
      element: 'fire',
    },
    {
      id: 'ember-passive-1',
      source: 'weapon',
      kind: 'passive',
      name: 'Ember Rhythm',
      shortDesc: '+1 Fire mana on match-4',
      unlockLevel: 15,
      element: 'light',
    },
  ],
  'briar-scepter': [
    {
      id: 'briar-active-1',
      source: 'weapon',
      kind: 'active',
      name: 'Briar Lash',
      shortDesc: 'Clear Spirit & Earth cross',
      unlockLevel: 5,
      element: 'spirit',
    },
    {
      id: 'briar-active-2',
      source: 'weapon',
      kind: 'active',
      name: 'Thorn Aegis',
      shortDesc: '+28 Shield & break glare',
      unlockLevel: 10,
      element: 'earth',
    },
    {
      id: 'briar-passive-1',
      source: 'weapon',
      kind: 'passive',
      name: 'Twilight Bond',
      shortDesc: 'Specials delay enemy +1 turn',
      unlockLevel: 15,
      element: 'spirit',
    },
  ],
};

export const STARTER_SPELLS: readonly SpellConfig[] = [
  {
    id: 'elemental-breeze',
    name: 'Elemental Breeze',
    shortDesc: 'Clear random row',
    element: 'fire',
    cost: 10,
    effectType: 'clear-row',
    power: 1,
  },
  {
    id: 'soothing-rain',
    name: 'Soothing Rain',
    shortDesc: 'Heal +20 HP',
    element: 'water',
    cost: 10,
    effectType: 'heal',
    power: 20,
  },
  {
    id: 'bramble-shield',
    name: 'Bramble Shield',
    shortDesc: 'Gain +20 Shield',
    element: 'earth',
    cost: 8,
    effectType: 'shield',
    power: 20,
  },
] as const;

// Shared forest spirit portrait assets loaded by BootScene
export const SPIRIT_PORTRAITS = [
  { key: 'spirit-mossy-dew', asset: 'assets/mossy-dew-spirit.png' },
  { key: 'spirit-canopy-ember', asset: 'assets/canopy-ember-wisp.png' },
  { key: 'spirit-tangled-briar', asset: 'assets/tangled-briar-golem.png' },
] as const;

/**
 * Data-driven Chapter & Stage progression aligned with GDD Section 5:
 * Chapter 1 — The Twilight Woods (8 Stages):
 *   1-1 Opening Scene -> Mossy Dew Spirit (12 Water, 3 moves, 10 dmg)
 *   1-2 Canopy Ember Wisp (10 Fire & 10 Light, 3 moves, 12 dmg)
 *   1-3 Mossy Dew Spirit (Restless Glade)
 *   1-4 Pure Narrative Stage — The Ancient Stone Arch (no combat board!)
 *   1-5 Canopy Ember Wisp (Cinder Boughs)
 *   1-6 Mossy Dew Spirit (Mist Hollow)
 *   1-7 Canopy Ember Wisp (Lantern Spire)
 *   1-8 Chapter Boss -> Tangled Briar Golem (14 Earth & 10 Spirit, 2 moves, 12 dmg) + Ending Scene
 */
export const CHAPTERS: readonly ChapterConfig[] = [
  {
    chapterNumber: 1,
    name: 'The Twilight Woods',
    subtitle: 'Chapter 1 · Frayed Currents',
    stages: [
      {
        id: '1-1',
        chapterNumber: 1,
        stageNumber: 1,
        title: 'Fog at the Forest Edge',
        type: 'combat',
        openingDialogue: [
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'A glowing current pulls me toward the edge of the Twilight Woods... The Tapestry is fraying here.',
            accentColor: 0xf5a607,
          },
          {
            speaker: 'Mossy Dew Spirit',
            portraitKey: 'spirit-mossy-dew',
            text: 'Hmph! The mist will not settle, and every drop is tangled! Stay back, traveler! I feel myself changing!',
            accentColor: 0x1273f5,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: "Hold steady, little guardian. The Tapestry's fracture is corrupting your element—let me weave it back into harmony and heal you. Wait... I can feel several other guardians deeper in the woods crying out for help, too. Once you're settled, I'll mend them all.",
            accentColor: 0x0fc26c,
          },
        ],
        encounter: {
          id: 'mossy-dew-spirit',
          name: 'Mossy Dew Spirit',
          subtitle: 'Keeper of the Dewdrop Glade',
          portraitKey: 'spirit-mossy-dew',
          portraitAsset: 'assets/mossy-dew-spirit.png',
          primaryElement: 'water',
          attackName: 'Dew Splash',
          attackDesc: 'Soft glassy droplets ripple outward.',
          attackEffect: 'none',
          attackInterval: 3,
          attackDamage: 10,
          xpReward: 50,
          objectives: [{ element: 'water', target: 12 }],
        },
      },
      {
        id: '1-2',
        chapterNumber: 1,
        stageNumber: 2,
        title: 'Flickering Boughs',
        type: 'combat',
        encounter: {
          id: 'canopy-ember-wisp',
          name: 'Canopy Ember Wisp',
          subtitle: 'Lantern of the Twilight Boughs',
          portraitKey: 'spirit-canopy-ember',
          portraitAsset: 'assets/canopy-ember-wisp.png',
          primaryElement: 'fire',
          attackName: 'Ember Flicker',
          attackDesc: 'Quick amber sparks curl off the wisp.',
          attackEffect: 'none',
          attackInterval: 3,
          attackDamage: 12,
          xpReward: 75,
          objectives: [
            { element: 'fire', target: 10 },
            { element: 'light', target: 10 },
          ],
        },
      },
      {
        id: '1-3',
        chapterNumber: 1,
        stageNumber: 3,
        title: 'Moss-Bound Brook',
        type: 'combat',
        encounter: {
          id: 'mossy-dew-spirit',
          name: 'Mossy Dew Spirit',
          subtitle: 'Guardian of the Silver Brook',
          portraitKey: 'spirit-mossy-dew',
          portraitAsset: 'assets/mossy-dew-spirit.png',
          primaryElement: 'water',
          attackName: 'Dew Splash',
          attackDesc: 'Soft glassy droplets ripple outward.',
          attackEffect: 'none',
          flipX: true,
          scale: 1.05,
          tint: 0xd0fff0,
          attackInterval: 3,
          attackDamage: 11,
          xpReward: 80,
          objectives: [
            { element: 'water', target: 12 },
            { element: 'earth', target: 8 },
          ],
        },
      },
      {
        id: '1-4',
        chapterNumber: 1,
        stageNumber: 4,
        title: 'The Ancient Stone Arch',
        type: 'narrative',
        narrativeDialogue: [
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'An ancient stone arch woven with golden moss... Wait—someone else is resting beneath the runes.',
            accentColor: 0xf5a607,
          },
          {
            speaker: 'Wandering Tidebinder',
            portraitKey: 'hero-traveler',
            text: 'Another Weaver? Good. The five currents have been pulling apart since the high canopy went quiet.',
            accentColor: 0x1273f5,
          },
          {
            speaker: 'Wandering Tidebinder',
            portraitKey: 'hero-traveler',
            text: 'The Briar Golem at the heart of these woods is not malicious—only tangled in frayed Spirit threads. Calm it, and the path ahead will open.',
            accentColor: 0x8a2be2,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'Then I will mend the currents deeper in the woods and find out what unraveled the Tapestry.',
            accentColor: 0x0fc26c,
          },
        ],
      },
      {
        id: '1-5',
        chapterNumber: 1,
        stageNumber: 5,
        title: 'Cinder Canopy',
        type: 'combat',
        encounter: {
          id: 'canopy-ember-wisp',
          name: 'Canopy Ember Wisp',
          subtitle: 'Spark of the High Branches',
          portraitKey: 'spirit-canopy-ember',
          portraitAsset: 'assets/canopy-ember-wisp.png',
          primaryElement: 'fire',
          attackName: 'Ember Flicker',
          attackDesc: 'Quick amber sparks curl off the wisp.',
          attackEffect: 'none',
          flipX: true,
          scale: 1.06,
          tint: 0xffd1b3,
          attackInterval: 3,
          attackDamage: 12,
          xpReward: 85,
          objectives: [
            { element: 'fire', target: 12 },
            { element: 'light', target: 10 },
          ],
        },
      },
      {
        id: '1-6',
        chapterNumber: 1,
        stageNumber: 6,
        title: 'Mist Hollow',
        type: 'combat',
        encounter: {
          id: 'mossy-dew-spirit',
          name: 'Mossy Dew Spirit',
          subtitle: 'Echo of the Dew Hollow',
          portraitKey: 'spirit-mossy-dew',
          portraitAsset: 'assets/mossy-dew-spirit.png',
          primaryElement: 'water',
          attackName: 'Dew Splash',
          attackDesc: 'Soft glassy droplets ripple outward.',
          attackEffect: 'none',
          flipX: false,
          scale: 1.12,
          tint: 0xb8c8ff,
          attackInterval: 3,
          attackDamage: 12,
          xpReward: 90,
          objectives: [
            { element: 'water', target: 14 },
            { element: 'spirit', target: 10 },
          ],
        },
      },
      {
        id: '1-7',
        chapterNumber: 1,
        stageNumber: 7,
        title: 'Lantern Spire',
        type: 'combat',
        encounter: {
          id: 'canopy-ember-wisp',
          name: 'Canopy Ember Wisp',
          subtitle: 'Warden of the Ember Clearing',
          portraitKey: 'spirit-canopy-ember',
          portraitAsset: 'assets/canopy-ember-wisp.png',
          primaryElement: 'fire',
          attackName: 'Ember Flicker',
          attackDesc: 'Quick amber sparks curl off the wisp.',
          attackEffect: 'none',
          flipX: true,
          scale: 1.12,
          tint: 0xffa8c2,
          attackInterval: 2,
          attackDamage: 12,
          xpReward: 95,
          objectives: [
            { element: 'fire', target: 12 },
            { element: 'earth', target: 12 },
          ],
        },
      },
      {
        id: '1-8',
        chapterNumber: 1,
        stageNumber: 8,
        title: 'Heart of the Deep Roots',
        type: 'combat',
        isBoss: true,
        encounter: {
          id: 'tangled-briar-golem',
          name: 'Tangled Briar Golem',
          subtitle: 'Chapter 1 Boss · Ancient Guardian of Deep Roots',
          portraitKey: 'spirit-tangled-briar',
          portraitAsset: 'assets/tangled-briar-golem.png',
          primaryElement: 'earth',
          attackName: 'Briar Rune',
          attackDesc: 'Slams thorny runes down.',
          attackEffect: 'none',
          attackInterval: 2,
          attackDamage: 12,
          xpReward: 150,
          objectives: [
            { element: 'earth', target: 14 },
            { element: 'spirit', target: 10 },
          ],
        },
        endingDialogue: [
          {
            speaker: 'Tangled Briar Golem',
            portraitKey: 'spirit-tangled-briar',
            text: '...The thorns loosen. The Earth current hums cleanly once more. Thank you, Weaver.',
            accentColor: 0x0fc26c,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'Look—rich emerald light is returning across the canopy! The first thread of the Shattered Tapestry is restored.',
            accentColor: 0xf5a607,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'Beyond the ancient boughs lies the Sunlit Canopy. Chapter 2 awaits.',
            accentColor: 0x1273f5,
          },
        ],
      },
    ],
  },
  {
    chapterNumber: 2,
    name: 'The Sunlit Canopy',
    subtitle: 'Chapter 2 · Over-Lit Sky',
    stages: [
      {
        id: '2-1',
        chapterNumber: 2,
        stageNumber: 1,
        title: 'Golden Overlook',
        type: 'combat',
        openingDialogue: [
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'The sunlight up here is blinding... Light and Air surged too fast after the roots healed. Those wisps can barely see!',
            accentColor: 0xf5a607,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'I cannot swap sun-glazed tiles directly. Matching right beside them should shatter the glare.',
            accentColor: 0xffe082,
          },
        ],
        encounter: {
          id: 'blinded-ember-wisps',
          name: 'Blinded Ember Wisps',
          subtitle: 'Trio of Squinting Lanterns',
          portraitKey: 'spirit-blinded-wisps',
          portraitAsset: 'assets/blinded-ember-wisps.png',
          primaryElement: 'fire',
          attackInterval: 3,
          attackDamage: 12,
          attackName: 'Erratic Flare',
          attackDesc: 'Wild bursts of hot golden-white sparks scatter like fireworks.',
          attackEffect: 'none',
          startingBlindedTiles: 6,
          glareWaves: [6],
          maxGlareWaves: 1,
          xpReward: 150,
          objectives: [{ element: 'glare', target: 6 }],
          passiveName: 'Refracted Glare',
          passiveBaseReflectChance: 0.1,
          passiveReflectStep: 0.025,
          passiveReflectMax: 0.2,
        },
      },
      {
        id: '2-2',
        chapterNumber: 2,
        stageNumber: 2,
        title: 'Sunbeam Bridge',
        type: 'combat',
        encounter: {
          id: 'sun-moth-herald',
          name: 'Sun-Moth Herald',
          subtitle: 'Agitated Herald of Noon',
          portraitKey: 'spirit-sun-moth',
          portraitAsset: 'assets/sun-moth-herald.png',
          primaryElement: 'light',
          attackInterval: 3,
          attackDamage: 13,
          attackName: 'Dazzling Flutter',
          attackDesc: 'Amber-white wings sweep dazzling dust across the board.',
          attackEffect: 'none',
          startingBlindedTiles: 4,
          glareWaves: [4, 4, 4],
          maxGlareWaves: 3,
          xpReward: 175,
          objectives: [
            { element: 'glare', target: 8 },
            { element: 'water', target: 10 },
          ],
          passiveName: 'Refracted Glare',
          passiveBaseReflectChance: 0.1,
          passiveReflectStep: 0.025,
          passiveReflectMax: 0.2,
        },
      },
      {
        id: '2-3',
        chapterNumber: 2,
        stageNumber: 3,
        title: 'Amber Sap Falls',
        type: 'combat',
        encounter: {
          id: 'gilded-bark-stag',
          name: 'Gilded Bark Stag',
          subtitle: 'Stag of Blazing Antlers',
          portraitKey: 'spirit-gilded-stag',
          portraitAsset: 'assets/gilded-bark-stag.png',
          primaryElement: 'earth',
          attackInterval: 3,
          attackDamage: 14,
          attackName: 'Sunburst Antlers',
          attackDesc: 'Lowers blazing antlers and sends a golden glare arc rippling down.',
          attackEffect: 'none',
          startingBlindedTiles: 4,
          xpReward: 190,
          objectives: [
            { element: 'fire', target: 12 },
            { element: 'earth', target: 12 },
          ],
          passiveName: 'Refracted Glare',
          passiveBaseReflectChance: 0.1,
          passiveReflectStep: 0.025,
          passiveReflectMax: 0.2,
        },
      },
      {
        id: '2-4',
        chapterNumber: 2,
        stageNumber: 4,
        title: 'The Sun-Dial Loom',
        type: 'narrative',
        narrativeDialogue: [
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'An ancient sun-dial loom carved right into the heartwood... Wait—these golden anchor threads were cleanly snipped.',
            accentColor: 0xf5a607,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'No wonder dusk will not fall here. And look past the clouds to the north—frost is creeping down the peaks.',
            accentColor: 0x6cb8ff,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'Once I soothe the Solstice Roc at the Crown of the Canopy, I can re-tie this thread and follow that cold wind north.',
            accentColor: 0x0fc26c,
          },
        ],
      },
      {
        id: '2-5',
        chapterNumber: 2,
        stageNumber: 5,
        title: 'Windchime Terrace',
        type: 'combat',
        encounter: {
          id: 'resonant-gale-wisp',
          name: 'Resonant Gale Wisp',
          subtitle: 'Restless Current of the Terrace',
          portraitKey: 'spirit-resonant-gale',
          portraitAsset: 'assets/resonant-gale-wisp.png',
          primaryElement: 'spirit',
          attackInterval: 3,
          attackDamage: 11,
          attackName: 'Gale Glare',
          attackDesc: 'Whistling violet-white wind whips glare across the center.',
          attackEffect: 'none',
          startingBlindedTiles: 6,
          clusterBlindedTiles: true,
          glareWaves: [6, 4, 4],
          maxGlareWaves: 3,
          xpReward: 200,
          objectives: [
            { element: 'glare', target: 10 },
            { element: 'spirit', target: 12 },
          ],
          passiveName: 'Refracted Glare',
          passiveBaseReflectChance: 0.1,
          passiveReflectStep: 0.025,
          passiveReflectMax: 0.2,
        },
      },
      {
        id: '2-6',
        chapterNumber: 2,
        stageNumber: 6,
        title: 'Sky-Bough Crossing',
        type: 'combat',
        encounter: {
          id: 'blinded-ember-wisps',
          name: 'Blinded Ember Wisps',
          subtitle: 'High-Bough Spark Trio',
          portraitKey: 'spirit-blinded-wisps',
          portraitAsset: 'assets/blinded-ember-wisps.png',
          flipX: true,
          tint: 0xffe0b8,
          primaryElement: 'light',
          attackInterval: 3,
          attackDamage: 14,
          attackName: 'Frantic Spark',
          attackDesc: 'Scattered firework bursts of golden-white sparks.',
          attackEffect: 'none',
          startingBlindedTiles: 5,
          glareWaves: [5, 5, 4],
          maxGlareWaves: 3,
          xpReward: 215,
          objectives: [
            { element: 'light', target: 12 },
            { element: 'glare', target: 10 },
          ],
          passiveName: 'Refracted Glare',
          passiveBaseReflectChance: 0.1,
          passiveReflectStep: 0.025,
          passiveReflectMax: 0.2,
        },
      },
      {
        id: '2-7',
        chapterNumber: 2,
        stageNumber: 7,
        title: 'Cloudline Spire',
        type: 'combat',
        encounter: {
          id: 'lantern-leaf-guardian',
          name: 'Lantern-Leaf Guardian',
          subtitle: 'Warden of the Amber Shields',
          portraitKey: 'spirit-lantern-leaf',
          portraitAsset: 'assets/lantern-leaf-guardian.png',
          primaryElement: 'earth',
          attackInterval: 3,
          attackDamage: 15,
          attackName: 'Blinding Bough',
          attackDesc: 'Hoists lantern shields with a chime, sweeping amber glare down.',
          attackEffect: 'none',
          startingBlindedTiles: 6,
          clusterBlindedTiles: true,
          glareWaves: [6, 6, 4],
          maxGlareWaves: 3,
          xpReward: 230,
          objectives: [
            { element: 'glare', target: 12 },
            { element: 'earth', target: 12 },
          ],
          passiveName: 'Refracted Glare',
          passiveBaseReflectChance: 0.1,
          passiveReflectStep: 0.025,
          passiveReflectMax: 0.2,
        },
      },
      {
        id: '2-8',
        chapterNumber: 2,
        stageNumber: 8,
        title: 'Crown of the Canopy',
        type: 'combat',
        isBoss: true,
        encounter: {
          id: 'solstice-roc',
          name: 'Solstice Roc',
          subtitle: 'Chapter 2 Boss · Sovereign of Perpetual Noon',
          portraitKey: 'boss-solstice-roc',
          portraitAsset: 'assets/solstice-roc-boss.png',
          primaryElement: 'light',
          attackInterval: 3,
          attackDamage: 16,
          attackName: 'Sunflare Sweep',
          attackDesc: 'Golden wings cast a heavy curtain of amber light over the dock.',
          attackEffect: 'none',
          startingBlindedTiles: 0,
          xpReward: 320,
          objectives: [
            { element: 'light', target: 14 },
            { element: 'fire', target: 14 },
          ],
          passiveName: 'Refracted Glare',
          passiveBaseReflectChance: 0.1,
          passiveReflectStep: 0.025,
          passiveReflectMax: 0.2,
        },
        endingDialogue: [
          {
            speaker: 'Solstice Roc',
            portraitKey: 'boss-solstice-roc',
            text: '...Ah. Soft amber dusk returns at last. My wings may finally rest, Weaver.',
            accentColor: 0xf5a607,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'The golden anchor thread is mended! ...Wait. A freezing draft is rushing down from the northern peaks.',
            accentColor: 0x6cb8ff,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'Chapter 3 — Frost & Snow — awaits beyond the cloudline.',
            accentColor: 0xc77dff,
          },
        ],
      },
    ],
  },
  {
    chapterNumber: 3,
    name: 'The Frostbound Peaks',
    subtitle: 'The Silent Hearth',
    stages: [
      {
        id: '3-1',
        chapterNumber: 3,
        stageNumber: 1,
        title: 'Snowdrift Trail',
        type: 'combat',
        encounter: {
          id: 'rime-shell-beetle',
          name: 'Rime-Shell Beetle',
          subtitle: 'Frost-Cased Sentinel of the Pass',
          portraitKey: 'guardian-rime-beetle',
          portraitAsset: 'assets/guardian-rime-beetle.png',
          primaryElement: 'earth',
          icedObjectiveElement: 'earth',
          attackInterval: 4,
          attackDamage: 10,
          attackName: 'Ice Shell',
          attackDesc: 'Freezes 2 random tiles into opaque Frost-Lock (Earth).',
          attackEffect: 'frost-2',
          startingFrostTiles: 6,
          xpReward: 210,
          objectives: [{ element: 'earth', target: 6 }],
          passiveId: 'rime-sheen',
          passiveName: 'Rime Sheen',
          passiveBaseChance: 0.2,
          passiveChanceStep: 0.025,
          passiveMaxChance: 0.3,
          passiveFrostCount: 2,
        },
        openingDialogue: [
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'This cold feels unnatural... The Earth threads here are frozen solid inside opaque ice.',
            accentColor: 0x9ce8ff,
          },
          {
            speaker: 'Rime-Shell Beetle',
            portraitKey: 'guardian-rime-beetle',
            text: '*Clack-shiver!* Keep back! Match beside the frost to crack my shell!',
            accentColor: 0x0fc26c,
          },
        ],
      },
      {
        id: '3-2',
        chapterNumber: 3,
        stageNumber: 2,
        title: 'Frozen Creek Crossing',
        type: 'combat',
        encounter: {
          id: 'glacier-wisp',
          name: 'Glacier Wisp',
          subtitle: 'Pale Lantern of the Ice Creek',
          portraitKey: 'guardian-glacier-wisp',
          portraitAsset: 'assets/guardian-glacier-wisp.png',
          primaryElement: 'water',
          icedObjectiveElement: 'water',
          attackInterval: 4,
          attackDamage: 11,
          attackName: 'Frostbite Pulse',
          attackDesc: 'Raises a 2-orb Frost Ward and freezes 1 tile (Water).',
          attackEffect: 'frost-1-ward-2',
          startingFrostTiles: 7,
          xpReward: 230,
          objectives: [
            { element: 'water', target: 8 },
            { element: 'spirit', target: 10 },
          ],
          passiveId: 'rime-sheen',
          passiveName: 'Rime Sheen',
          passiveBaseChance: 0.2,
          passiveChanceStep: 0.025,
          passiveMaxChance: 0.3,
          passiveFrostCount: 2,
        },
      },
      {
        id: '3-3',
        chapterNumber: 3,
        stageNumber: 3,
        title: 'Pine-Rime Outpost',
        type: 'combat',
        encounter: {
          id: 'hoarfrost-lynx',
          name: 'Hoarfrost Lynx',
          subtitle: 'Silent Prowler of the Ridge',
          portraitKey: 'guardian-hoarfrost-lynx',
          portraitAsset: 'assets/guardian-hoarfrost-lynx.png',
          primaryElement: 'fire',
          icedObjectiveElement: 'fire',
          attackInterval: 4,
          attackDamage: 11,
          attackName: 'Chill Pounce',
          attackDesc: 'Siphons 2 mana from your highest pool and freezes 1 tile (Fire).',
          attackEffect: 'frost-1-siphon-2',
          startingFrostTiles: 7,
          xpReward: 245,
          objectives: [
            { element: 'fire', target: 8 },
            { element: 'earth', target: 10 },
          ],
          passiveId: 'rime-sheen',
          passiveName: 'Rime Sheen',
          passiveBaseChance: 0.2,
          passiveChanceStep: 0.025,
          passiveMaxChance: 0.3,
          passiveFrostCount: 2,
        },
      },
      {
        id: '3-4',
        chapterNumber: 3,
        stageNumber: 4,
        title: 'The Silent Hearth',
        type: 'narrative',
        narrativeDialogue: [
          {
            speaker: 'Sera, the Hearth-Mason',
            portraitKey: 'char-sera-avatar',
            text: "Come warm your hands, Weaver! My forge is barely holding back the gale since the anchor threads snapped.",
            accentColor: 0xf5a607,
          },
          {
            speaker: 'Kaelen, the Frost-Watcher',
            portraitKey: 'char-kaelen-avatar',
            text: "They didn't snap. Look closely—black-violet Void silk knotted through the frayed ends. Someone cut them on purpose.",
            accentColor: 0x6cb8ff,
          },
          {
            speaker: 'Sera, the Hearth-Mason',
            portraitKey: 'char-sera-avatar',
            text: "Take these mountain lanterns for the high pass. Steer them safely to the bottom row and they'll thaw the summit ridge!",
            accentColor: 0xffe082,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: "I'll keep the lanterns lit and calm the ridge. Thank you both.",
            accentColor: 0x0fc26c,
          },
        ],
      },
      {
        id: '3-5',
        chapterNumber: 3,
        stageNumber: 5,
        title: 'Lantern-Lit Pass',
        type: 'combat',
        encounter: {
          id: 'snowdrift-owl',
          name: 'Snowdrift Owl',
          subtitle: 'Watchful Wing of the Drift',
          portraitKey: 'guardian-snowdrift-owl',
          portraitAsset: 'assets/guardian-snowdrift-owl.png',
          primaryElement: 'fire',
          icedObjectiveElement: 'fire',
          attackInterval: 4,
          attackDamage: 11,
          attackName: 'Gale Sweep',
          attackDesc: 'Freezes 2 lower-row tiles (Fire), blocking Lanterns.',
          attackEffect: 'frost-2-lower',
          startingFrostTiles: 6,
          startingLanterns: 2,
          xpReward: 260,
          objectives: [
            { element: 'lantern', target: 2 },
            { element: 'fire', target: 6 },
          ],
          passiveId: 'rime-sheen',
          passiveName: 'Rime Sheen',
          passiveBaseChance: 0.2,
          passiveChanceStep: 0.025,
          passiveMaxChance: 0.3,
          passiveFrostCount: 2,
        },
      },
      {
        id: '3-6',
        chapterNumber: 3,
        stageNumber: 6,
        title: 'Echoing Ravine',
        type: 'combat',
        encounter: {
          id: 'crystal-horn-goat',
          name: 'Crystal-Horn Goat',
          subtitle: 'Keeper of the Glacier Ledge',
          portraitKey: 'guardian-crystal-goat',
          portraitAsset: 'assets/guardian-crystal-goat.png',
          primaryElement: 'water',
          icedObjectiveElement: 'water',
          attackInterval: 4,
          attackDamage: 12,
          attackName: 'Shard Butt',
          attackDesc: 'Spits 2 Water orbs back and freezes 1 tile (Water).',
          attackEffect: 'spit-2-frost-1',
          startingFrostTiles: 7,
          startingLanterns: 3,
          xpReward: 275,
          objectives: [
            { element: 'lantern', target: 3 },
            { element: 'water', target: 8 },
          ],
          passiveId: 'rime-sheen',
          passiveName: 'Rime Sheen',
          passiveBaseChance: 0.2,
          passiveChanceStep: 0.025,
          passiveMaxChance: 0.3,
          passiveFrostCount: 2,
        },
      },
      {
        id: '3-7',
        chapterNumber: 3,
        stageNumber: 7,
        title: 'Whiteout Ascent',
        type: 'combat',
        encounter: {
          id: 'boreal-stag',
          name: 'Boreal Stag',
          subtitle: 'Crowned Spirit of the Northern Light',
          portraitKey: 'guardian-boreal-stag',
          portraitAsset: 'assets/guardian-boreal-stag.png',
          primaryElement: 'light',
          icedObjectiveElement: 'light',
          attackInterval: 4,
          attackDamage: 12,
          attackName: 'Rime Antlers',
          attackDesc: 'Freezes 2 tiles (Light) and drains 2 mana.',
          attackEffect: 'frost-2-siphon-2',
          startingFrostTiles: 8,
          startingLanterns: 3,
          xpReward: 290,
          objectives: [
            { element: 'lantern', target: 3 },
            { element: 'light', target: 9 },
          ],
          passiveId: 'rime-sheen',
          passiveName: 'Rime Sheen',
          passiveBaseChance: 0.2,
          passiveChanceStep: 0.025,
          passiveMaxChance: 0.3,
          passiveFrostCount: 2,
        },
      },
      {
        id: '3-8',
        chapterNumber: 3,
        stageNumber: 8,
        title: 'Frost-Veil Ridge',
        type: 'combat',
        encounter: {
          id: 'hoarfrost-lynx',
          name: 'Hoarfrost Lynx',
          subtitle: 'Deep-Peak Alpha Variant',
          portraitKey: 'guardian-hoarfrost-lynx',
          portraitAsset: 'assets/guardian-hoarfrost-lynx.png',
          flipX: true,
          scale: 1.06,
          tint: 0xbfd4ff,
          primaryElement: 'earth',
          icedObjectiveElement: 'earth',
          attackInterval: 4,
          attackDamage: 12,
          attackName: 'Chill Pounce',
          attackDesc: 'Siphons 2 mana and freezes 1 tile (Earth).',
          attackEffect: 'frost-1-siphon-2',
          startingFrostTiles: 7,
          startingLanterns: 3,
          xpReward: 305,
          objectives: [
            { element: 'lantern', target: 3 },
            { element: 'earth', target: 8 },
          ],
          passiveId: 'rime-sheen',
          passiveName: 'Rime Sheen',
          passiveBaseChance: 0.2,
          passiveChanceStep: 0.025,
          passiveMaxChance: 0.3,
          passiveFrostCount: 2,
        },
      },
      {
        id: '3-9',
        chapterNumber: 3,
        stageNumber: 9,
        title: 'Aurora Hollow',
        type: 'combat',
        encounter: {
          id: 'snowdrift-owl',
          name: 'Snowdrift Owl',
          subtitle: 'Aurora-Touched Variant',
          portraitKey: 'guardian-snowdrift-owl',
          portraitAsset: 'assets/guardian-snowdrift-owl.png',
          flipX: true,
          scale: 1.06,
          tint: 0xd9c2ff,
          primaryElement: 'spirit',
          icedObjectiveElement: 'spirit',
          attackInterval: 4,
          attackDamage: 13,
          attackName: 'Gale Sweep',
          attackDesc: 'Freezes 2 lower-row tiles (Spirit), blocking Lanterns.',
          attackEffect: 'frost-2-lower',
          startingFrostTiles: 8,
          startingLanterns: 3,
          xpReward: 325,
          objectives: [
            { element: 'lantern', target: 3 },
            { element: 'spirit', target: 9 },
          ],
          passiveId: 'rime-sheen',
          passiveName: 'Rime Sheen',
          passiveBaseChance: 0.2,
          passiveChanceStep: 0.025,
          passiveMaxChance: 0.3,
          passiveFrostCount: 2,
        },
      },
      {
        id: '3-10',
        chapterNumber: 3,
        stageNumber: 10,
        title: 'Summit Citadel',
        type: 'combat',
        isBoss: true,
        encounter: {
          id: 'permafrost-mammoth',
          name: 'Permafrost Mammoth',
          subtitle: 'Ancient Sovereign of the Peaks',
          portraitKey: 'boss-permafrost-mammoth',
          portraitAsset: 'assets/boss-permafrost-mammoth.png',
          primaryElement: 'fire',
          icedObjectiveElement: 'fire',
          attackInterval: 4,
          attackDamage: 14,
          attackName: 'Glacial Stomp',
          attackDesc: 'Freezes 2 Fire tiles and raises a small Frost Ward.',
          attackEffect: 'frost-2-ward-2',
          startingFrostTiles: 7,
          xpReward: 420,
          objectives: [
            { element: 'fire', target: 8 },
            { element: 'earth', target: 10 },
          ],
          passiveId: 'rime-sheen',
          passiveName: 'Rime Sheen',
          passiveBaseChance: 0.2,
          passiveChanceStep: 0.025,
          passiveMaxChance: 0.3,
          passiveFrostCount: 2,
        },
        preBossDialogue: [
          {
            speaker: 'Kaelen, the Frost-Watcher',
            portraitKey: 'char-kaelen-avatar',
            text: "There—the Summit Citadel. The Permafrost Mammoth has been trapped beneath the Void silk's chill.",
            accentColor: 0x6cb8ff,
          },
          {
            speaker: 'Sera, the Hearth-Mason',
            portraitKey: 'char-sera-avatar',
            text: "Hold tight to your ember warmth! Once you thaw its chest, the peaks can breathe again.",
            accentColor: 0xf5a607,
          },
          {
            speaker: 'Permafrost Mammoth',
            portraitKey: 'boss-permafrost-mammoth',
            text: '*BRRRMMMMM!* The hearth... is silent... None shall pass!',
            accentColor: 0x9ce8ff,
          },
        ],
        endingDialogue: [
          {
            speaker: 'Permafrost Mammoth',
            portraitKey: 'boss-permafrost-mammoth',
            text: '...Warmth returns at last. The mountain remembers the spring, Weaver.',
            accentColor: 0xffe082,
          },
          {
            speaker: 'Kaelen, the Frost-Watcher',
            portraitKey: 'char-kaelen-avatar',
            text: 'Look beyond the ridge—that trail of black-violet silk leads straight into the Ashen Outskirts.',
            accentColor: 0xc785ff,
          },
          {
            speaker: 'The Weaver',
            portraitKey: 'hero-weaver',
            text: 'Chapter 4 — The Hollowed Loom — awaits ahead.',
            accentColor: 0xc77dff,
          },
        ],
      },
    ],
  },
] as const;

/**
 * Turn-based RPG, Chapter/Stage progression, and Character Loadout state manager.
 * Enemy HP is computed directly from active objective progress (0% = 100% HP; 100% = 0% HP).
 */
export class RpgState {
  public hero: HeroStats;
  public mana: Record<ElementType, number>;
  public activeHeroId: HeroId = 'weaver';
  public equippedWeaponId: WeaponId = 'ashwood-loom';
  public equippedSpellIds: SpellId[] = ['soothing-rain', 'elemental-breeze', 'bramble-shield'];

  public chapterIndex = 0;
  public stageIndex = 0;
  public objectives: PuzzleObjectiveState[] = [];
  public turnsUntilEnemyAction = 3;
  public enemyAttackCount = 0;
  public bossPhase = 1;
  public briarFreezeActive = false;
  public glareFreezeActive = false;
  public currentGlareWave = 0;
  public currentReflectChance = 0;
  public currentRimeChance = 0;
  public spellCooldownTurns = 0;
  public stagesCleared = 0;
  public coins = 0;
  public bag: Record<ResourceId, number> = {
    'twilight-wood': 0,
    'frayed-silk': 0,
    'dewdrop-crystal': 0,
    'briar-thorn': 0,
    'sunlit-amber': 0,
  };
  public consumablesEquipped: string[] = [];
  private seenPreBossDialogueIds = new Set<string>();
  private seenBonusNodeIds = new Set<string>();
  private godModeChapterCap: number | null = null;
  private completedStageIds = new Set<string>();
  private highestUnlockedByChapter: Record<number, number> = { 0: 0 };
  private hasSeenIntro = false;
  private settings: {
    skipIntro: boolean;
    godModeUnlocked: boolean;
    godModeEnabled: boolean;
  } = { skipIntro: false, godModeUnlocked: false, godModeEnabled: false };
  private readonly freshMode: boolean;

  constructor(chapterIndex = 0, stageIndex = 0) {
    this.freshMode = RpgState.detectFreshMode();
    this.hero = {
      hp: 50,
      maxHp: 50,
      shield: 0,
      maxShield: 70,
      xp: 0,
      level: 1,
    };
    this.mana = this.createEmptyManaPool();
    if (!this.freshMode) {
      this.loadProgressFromStorage();
    }
    this.recomputeHeroStatCaps(true);
    this.loadStage(chapterIndex, stageIndex, true);
  }

  private static detectFreshMode(): boolean {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('fresh') === '1';
    } catch {
      return false;
    }
  }

  public isFreshTestMode(): boolean {
    return this.freshMode;
  }

  private createDefaultSave(): SavedState {
    return {
      version: CURRENT_SAVE_VERSION,
      completedStageIds: [],
      highestUnlockedByChapter: { 0: 0 },
      hasSeenIntro: false,
      heroXp: 0,
      heroLevel: 1,
      coins: 0,
      bag: {
        'twilight-wood': 0,
        'frayed-silk': 0,
        'dewdrop-crystal': 0,
        'briar-thorn': 0,
        'sunlit-amber': 0,
      },
      consumablesEquipped: [],
      settings: { skipIntro: false, godModeUnlocked: false, godModeEnabled: false },
    };
  }

  private getValidStageIdSet(): Set<string> {
    const valid = new Set<string>();
    for (const ch of CHAPTERS) {
      for (const st of ch.stages) valid.add(st.id);
    }
    return valid;
  }

  private sanitizeAndNormalize(raw: Partial<SavedState> | null | undefined): SavedState {
    const validIds = this.getValidStageIdSet();
    const cleanedIds: string[] = [];
    if (raw && Array.isArray(raw.completedStageIds)) {
      const seen = new Set<string>();
      for (const id of raw.completedStageIds) {
        if (typeof id === 'string' && validIds.has(id) && !seen.has(id)) {
          seen.add(id);
          cleanedIds.push(id);
        }
      }
    }

    const completedSet = new Set(cleanedIds);
    const recomputed: Record<number, number> = { 0: 0 };
    CHAPTERS.forEach((chapter, chIdx) => {
      let highest = 0;
      for (let stIdx = 0; stIdx < chapter.stages.length; stIdx++) {
        if (completedSet.has(chapter.stages[stIdx].id)) {
          highest = Math.min(stIdx + 1, chapter.stages.length - 1);
        } else {
          break;
        }
      }
      recomputed[chIdx] = Math.max(0, Math.min(highest, chapter.stages.length - 1));
    });

    const skipIntroRaw = Boolean(raw?.settings?.skipIntro);
    const godModeUnlocked = Boolean(raw?.settings?.godModeUnlocked);
    const godModeEnabled = godModeUnlocked && Boolean(raw?.settings?.godModeEnabled);
    // Never honor skipIntro before Stage 1-1 is completed (unless God Mode is active)
    const skipIntroSafe = completedSet.has('1-1') || godModeEnabled ? skipIntroRaw : false;

    const rawXp = typeof raw?.heroXp === 'number' && Number.isFinite(raw.heroXp) ? Math.max(0, Math.floor(raw.heroXp)) : 0;
    const rawLevel =
      typeof raw?.heroLevel === 'number' && Number.isFinite(raw.heroLevel)
        ? Math.max(1, Math.floor(raw.heroLevel))
        : 1;

    const rawCoins =
      typeof raw?.coins === 'number' && Number.isFinite(raw.coins)
        ? Math.max(0, Math.floor(raw.coins))
        : 0;
    const cleanBag: Record<ResourceId, number> = {
      'twilight-wood': 0,
      'frayed-silk': 0,
      'dewdrop-crystal': 0,
      'briar-thorn': 0,
      'sunlit-amber': 0,
    };
    if (raw?.bag && typeof raw.bag === 'object') {
      for (const id of ALL_RESOURCE_IDS) {
        const val = raw.bag[id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          cleanBag[id] = Math.max(0, Math.floor(val));
        }
      }
    }
    const cleanConsumables = Array.isArray(raw?.consumablesEquipped)
      ? raw.consumablesEquipped.filter((c): c is string => typeof c === 'string')
      : [];
    const cleanSeenPreBoss = Array.isArray(raw?.seenPreBossDialogueIds)
      ? raw.seenPreBossDialogueIds.filter((c): c is string => typeof c === 'string')
      : [];
    const cleanSeenBonus = Array.isArray(raw?.seenBonusNodeIds)
      ? raw.seenBonusNodeIds.filter((c): c is string => typeof c === 'string')
      : [];

    return {
      version: CURRENT_SAVE_VERSION,
      completedStageIds: cleanedIds,
      highestUnlockedByChapter: recomputed,
      hasSeenIntro: Boolean(raw?.hasSeenIntro),
      heroXp: rawXp,
      heroLevel: rawLevel,
      activeChapterIndex:
        typeof raw?.activeChapterIndex === 'number'
          ? Math.max(0, Math.min(raw.activeChapterIndex, CHAPTERS.length - 1))
          : 0,
      coins: rawCoins,
      bag: cleanBag,
      consumablesEquipped: cleanConsumables,
      seenPreBossDialogueIds: cleanSeenPreBoss,
      seenBonusNodeIds: cleanSeenBonus,
      settings: {
        skipIntro: skipIntroSafe,
        godModeUnlocked,
        godModeEnabled,
      },
    };
  }

  private applySavedState(save: SavedState): void {
    this.completedStageIds = new Set(save.completedStageIds);
    this.highestUnlockedByChapter = { ...save.highestUnlockedByChapter };
    this.hasSeenIntro = save.hasSeenIntro;
    this.chapterIndex = save.activeChapterIndex ?? 0;
    this.hero.xp = save.heroXp ?? 0;
    this.hero.level = Math.max(1, save.heroLevel ?? this.computeLevelFromXp(this.hero.xp));
    this.coins = save.coins ?? 0;
    this.bag = {
      'twilight-wood': save.bag?.['twilight-wood'] ?? 0,
      'frayed-silk': save.bag?.['frayed-silk'] ?? 0,
      'dewdrop-crystal': save.bag?.['dewdrop-crystal'] ?? 0,
      'briar-thorn': save.bag?.['briar-thorn'] ?? 0,
      'sunlit-amber': save.bag?.['sunlit-amber'] ?? 0,
    };
    this.consumablesEquipped = [...(save.consumablesEquipped ?? [])];
    this.seenPreBossDialogueIds = new Set(save.seenPreBossDialogueIds ?? []);
    this.seenBonusNodeIds = new Set(save.seenBonusNodeIds ?? []);
    this.settings = {
      skipIntro: save.settings.skipIntro,
      godModeUnlocked: Boolean(save.settings.godModeUnlocked),
      godModeEnabled: Boolean(save.settings.godModeEnabled),
    };
  }

  private loadProgressFromStorage(): void {
    try {
      const rawCurrent = window.localStorage.getItem(SAVE_STORAGE_KEY);
      if (rawCurrent) {
        const parsed = JSON.parse(rawCurrent) as Partial<SavedState>;
        const needsUpgrade = typeof parsed?.version !== 'number' || parsed.version < CURRENT_SAVE_VERSION;
        const clean = this.sanitizeAndNormalize(parsed);
        this.applySavedState(clean);
        if (needsUpgrade) {
          this.saveProgressToStorage();
        }
        return;
      }

      // Migrate legacy v1 keys into unified versioned `matchology_save` and clean them up
      const legacyProgressRaw = window.localStorage.getItem(LEGACY_PROGRESS_KEY);
      const legacyIntroRaw = window.localStorage.getItem(LEGACY_INTRO_KEY);
      const legacySkipRaw = window.localStorage.getItem(LEGACY_SKIP_INTRO_KEY);

      if (legacyProgressRaw !== null || legacyIntroRaw !== null || legacySkipRaw !== null) {
        let legacyIds: string[] = [];
        let legacyHighest: Record<number, number> = { 0: 0 };
        if (legacyProgressRaw) {
          try {
            const p = JSON.parse(legacyProgressRaw) as {
              completedStageIds?: string[];
              highestUnlockedByChapter?: Record<number, number>;
            };
            if (Array.isArray(p.completedStageIds)) legacyIds = p.completedStageIds;
            if (p.highestUnlockedByChapter && typeof p.highestUnlockedByChapter === 'object') {
              legacyHighest = p.highestUnlockedByChapter;
            }
          } catch {
            // Fall back to empty defaults on corrupted legacy JSON
          }
        }

        const migrated = this.sanitizeAndNormalize({
          version: CURRENT_SAVE_VERSION,
          completedStageIds: legacyIds,
          highestUnlockedByChapter: legacyHighest,
          hasSeenIntro: legacyIntroRaw === '1',
          settings: {
            skipIntro: legacySkipRaw === '1',
          },
        });
        this.applySavedState(migrated);
        this.saveProgressToStorage();

        window.localStorage.removeItem(LEGACY_PROGRESS_KEY);
        window.localStorage.removeItem(LEGACY_INTRO_KEY);
        window.localStorage.removeItem(LEGACY_SKIP_INTRO_KEY);
        return;
      }

      this.applySavedState(this.createDefaultSave());
    } catch {
      this.applySavedState(this.createDefaultSave());
    }
  }

  private saveProgressToStorage(): void {
    if (this.freshMode) return;
    try {
      const payload = this.sanitizeAndNormalize({
        version: CURRENT_SAVE_VERSION,
        completedStageIds: Array.from(this.completedStageIds),
        highestUnlockedByChapter: this.highestUnlockedByChapter,
        hasSeenIntro: this.hasSeenIntro,
        heroXp: this.hero.xp,
        heroLevel: this.hero.level,
        activeChapterIndex: this.chapterIndex,
        coins: this.coins,
        bag: this.bag,
        consumablesEquipped: this.consumablesEquipped,
        seenPreBossDialogueIds: Array.from(this.seenPreBossDialogueIds),
        seenBonusNodeIds: Array.from(this.seenBonusNodeIds),
        settings: {
          skipIntro: this.settings.skipIntro,
          godModeUnlocked: this.settings.godModeUnlocked,
          godModeEnabled: this.settings.godModeEnabled,
        },
      });
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors (e.g., private browsing)
    }
  }

  public hasSeenPreBossDialogue(stageId: string): boolean {
    return this.seenPreBossDialogueIds.has(stageId);
  }

  public markPreBossDialogueSeen(stageId: string): void {
    this.seenPreBossDialogueIds.add(stageId);
    this.saveProgressToStorage();
  }

  public hasSeenBonusNode(nodeId: string): boolean {
    return this.seenBonusNodeIds.has(nodeId);
  }

  public markBonusNodeSeen(nodeId: string): void {
    this.seenBonusNodeIds.add(nodeId);
    this.saveProgressToStorage();
  }

  // Dynamic unlock & settings getters (never trust cached UI flags!)
  public isGodModeUnlocked(): boolean {
    return this.settings.godModeUnlocked;
  }

  public isGodModeEnabled(): boolean {
    return this.settings.godModeEnabled;
  }

  public tryUnlockGodMode(code: string): boolean {
    if (code.trim().toLowerCase() !== 'wwtov') return false;
    this.settings.godModeUnlocked = true;
    this.settings.godModeEnabled = true;
    this.saveProgressToStorage();
    return true;
  }

  public setGodModeEnabled(enabled: boolean): void {
    // Direct toggle enabled temporarily for testing (password gate kept intact in tryUnlockGodMode)
    if (enabled) this.settings.godModeUnlocked = true;
    this.settings.godModeEnabled = Boolean(enabled);
    this.saveProgressToStorage();
  }

  public isStoryUnlocked(): boolean {
    return this.settings.godModeEnabled || this.isStageCompleted('1-1');
  }

  public isWorldMapUnlocked(): boolean {
    return this.settings.godModeEnabled || this.isStageCompleted('1-1');
  }

  public isSanctuaryUnlocked(): boolean {
    return this.settings.godModeEnabled || this.isStageCompleted('1-8');
  }

  /**
   * Rolls cozy, predictable Stage Clear rewards per GDD Section 5:
   *   - Coins: 15–25 (Ch. 1) / 25–40 (Ch. 2)
   *   - 1–2 distinct random resource drops (1–3 units max)
   */
  public rollStageRewards(stageId: string, chapterNumber: number): StageRewardBundle {
    const randInt = (min: number, max: number) =>
      Math.floor(Math.random() * (max - min + 1)) + min;

    const coins = chapterNumber >= 2 ? randInt(25, 40) : randInt(15, 25);

    const pool: Array<{ id: ResourceId; min: number; max: number }> = [];
    if (chapterNumber <= 1) {
      pool.push({ id: 'twilight-wood', min: 1, max: 3 });
      pool.push({ id: 'frayed-silk', min: 1, max: 2 });
      const waterOrSpiritStages = new Set(['1-1', '1-3', '1-6', '1-8']);
      if (waterOrSpiritStages.has(stageId)) {
        pool.push({ id: 'dewdrop-crystal', min: 1, max: 2 });
      }
      if (stageId === '1-8') {
        pool.push({ id: 'briar-thorn', min: 1, max: 2 });
      }
    } else {
      pool.push({ id: 'sunlit-amber', min: 1, max: 3 });
      pool.push({ id: 'frayed-silk', min: 1, max: 2 });
    }

    // Always guarantee Briar Thorn on Ch. 1 Boss clear alongside 1 bonus drop
    const drops: Array<{ id: ResourceId; count: number }> = [];
    if (stageId === '1-8') {
      const thorn = pool.find((p) => p.id === 'briar-thorn');
      if (thorn) {
        drops.push({ id: thorn.id, count: randInt(thorn.min, thorn.max) });
        const rest = pool.filter((p) => p.id !== 'briar-thorn');
        if (rest.length > 0) {
          const pick = rest[randInt(0, rest.length - 1)];
          drops.push({ id: pick.id, count: randInt(pick.min, pick.max) });
        }
      }
    } else {
      const dropCount = Math.min(pool.length, Math.random() < 0.65 ? 2 : 1);
      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      for (let i = 0; i < dropCount; i++) {
        const pick = shuffled[i];
        drops.push({ id: pick.id, count: randInt(pick.min, pick.max) });
      }
    }

    return { coins, resources: drops };
  }

  public grantStageRewards(rewards: StageRewardBundle): void {
    this.coins += Math.max(0, Math.floor(rewards.coins));
    for (const r of rewards.resources) {
      this.bag[r.id] = (this.bag[r.id] ?? 0) + Math.max(0, Math.floor(r.count));
    }
    this.saveProgressToStorage();
  }

  public getTotalBagItemCount(): number {
    return Object.values(this.bag).reduce((sum, v) => sum + (v ?? 0), 0);
  }

  public hasSeenIntroComic(): boolean {
    return this.hasSeenIntro;
  }

  public markIntroComicSeen(): void {
    this.hasSeenIntro = true;
    this.saveProgressToStorage();
  }

  public isSkipIntroEnabled(): boolean {
    if (!this.settings.godModeEnabled && !this.isStageCompleted('1-1')) return false;
    return this.settings.skipIntro;
  }

  public setSkipIntroEnabled(enabled: boolean): void {
    if (enabled && !this.settings.godModeEnabled && !this.isStageCompleted('1-1')) return;
    this.settings.skipIntro = Boolean(enabled);
    this.saveProgressToStorage();
  }

  public getHighestUnlockedStageIndex(chapterIdx = this.chapterIndex): number {
    const ch = CHAPTERS[chapterIdx] ?? CHAPTERS[0];
    if (this.settings.godModeEnabled) return ch.stages.length - 1;
    const stored = this.highestUnlockedByChapter[chapterIdx] ?? 0;
    return Math.max(0, Math.min(stored, ch.stages.length - 1));
  }

  public isStageUnlocked(chapterIdx: number, stageIdx: number): boolean {
    const chapter = CHAPTERS[chapterIdx];
    if (!chapter || stageIdx < 0 || stageIdx >= chapter.stages.length) return false;
    if (this.settings.godModeEnabled) {
      // If God Mode chapter slider was used to cap progress below max, respect that cap for testing!
      if (this.godModeChapterCap !== null) {
        if (chapterIdx < this.godModeChapterCap) return true;
        if (chapterIdx === this.godModeChapterCap) {
          if (stageIdx === 0) return true;
          const prevStage = chapter.stages[stageIdx - 1];
          return Boolean(prevStage && this.completedStageIds.has(prevStage.id));
        }
        return false;
      }
      return true;
    }
    if (stageIdx <= 0 && chapterIdx === 0) return true;
    // Require previous chapter's final stage to be completed before entering a new chapter
    if (chapterIdx > 0 && stageIdx === 0) {
      const prevChapter = CHAPTERS[chapterIdx - 1];
      const prevFinalStage = prevChapter?.stages[prevChapter.stages.length - 1];
      if (!prevFinalStage || !this.completedStageIds.has(prevFinalStage.id)) {
        return false;
      }
      return true;
    }
    // Require the previous stage in sequence to actually be completed!
    if (stageIdx > 0) {
      const prevStage = chapter.stages[stageIdx - 1];
      if (!prevStage || !this.completedStageIds.has(prevStage.id)) return false;
    }
    return stageIdx <= this.getHighestUnlockedStageIndex(chapterIdx);
  }

  public isStageCompleted(stageId: string): boolean {
    return this.completedStageIds.has(stageId);
  }

  public getCompletedStageIds(): string[] {
    return Array.from(this.completedStageIds);
  }

  public resetAllProgress(): void {
    this.applySavedState(this.createDefaultSave());
    this.stagesCleared = 0;
    this.hero.xp = 0;
    this.hero.level = 1;
    this.equippedWeaponId = 'ashwood-loom';
    if (!this.freshMode) {
      try {
        window.localStorage.removeItem(SAVE_STORAGE_KEY);
        window.localStorage.removeItem(LEGACY_PROGRESS_KEY);
        window.localStorage.removeItem(LEGACY_INTRO_KEY);
        window.localStorage.removeItem(LEGACY_SKIP_INTRO_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    this.recomputeHeroStatCaps(true);
    this.loadStage(0, 0, true);
  }

  public markStageCompleted(chapterIdx = this.chapterIndex, stageIdx = this.stageIndex): void {
    const chapter = CHAPTERS[chapterIdx] ?? CHAPTERS[0];
    const stage = chapter.stages[stageIdx];
    if (!stage) return;

    this.completedStageIds.add(stage.id);

    if (stageIdx + 1 < chapter.stages.length) {
      const nextIdx = stageIdx + 1;
      const curHighest = this.highestUnlockedByChapter[chapterIdx] ?? 0;
      if (nextIdx > curHighest) {
        this.highestUnlockedByChapter[chapterIdx] = nextIdx;
      }
    } else if (chapterIdx + 1 < CHAPTERS.length) {
      if (this.highestUnlockedByChapter[chapterIdx + 1] === undefined) {
        this.highestUnlockedByChapter[chapterIdx + 1] = 0;
      }
    }

    this.saveProgressToStorage();
  }

  private createEmptyManaPool(): Record<ElementType, number> {
    return {
      fire: 0,
      water: 0,
      earth: 0,
      spirit: 0,
      light: 0,
    };
  }

  // ---------------------------------------------------------------------------
  // CHARACTER LOADOUT (HERO, WEAPON, SPELLS)
  // ---------------------------------------------------------------------------

  public getActiveHero(): HeroProfile {
    return HERO_CATALOG.find((h) => h.id === this.activeHeroId) ?? HERO_CATALOG[0];
  }

  public getEquippedWeapon(): WeaponConfig {
    return WEAPON_CATALOG.find((w) => w.id === this.equippedWeaponId) ?? WEAPON_CATALOG[0];
  }

  public getWeaponSkills(weaponId: WeaponId = this.equippedWeaponId): readonly SkillSlotSpec[] {
    return WEAPON_SKILLS_BY_ID[weaponId] ?? WEAPON_SKILLS_BY_ID['ashwood-loom'];
  }

  public getEquippedSpells(): SpellConfig[] {
    return this.equippedSpellIds
      .map((id) => STARTER_SPELLS.find((s) => s.id === id))
      .filter((s): s is SpellConfig => Boolean(s));
  }

  public selectHero(heroId: HeroId): boolean {
    const profile = HERO_CATALOG.find((h) => h.id === heroId);
    if (!profile || !profile.unlocked) return false;
    this.activeHeroId = heroId;
    this.recomputeHeroStatCaps(false);
    return true;
  }

  public isWeaponUnlocked(weaponId: WeaponId): boolean {
    const weapon = WEAPON_CATALOG.find((w) => w.id === weaponId);
    if (!weapon) return false;
    if (weapon.unlocked) return true;
    // Briar Scepter unlocks permanently once Stage 1-8 is healed!
    if (weaponId === 'briar-scepter' && this.completedStageIds.has('1-8')) return true;
    return false;
  }

  /** All 14 starter non-weapon equipment items remain locked for preview until crafting/archive unlock. */
  public isEquipmentUnlocked(_itemId: string): boolean {
    return false;
  }

  public getEquipmentForSlot(slot: EquipmentSlotId): readonly EquipmentItemConfig[] {
    return EQUIPMENT_CATALOG.filter((item) => item.slot === slot);
  }

  public equipWeapon(weaponId: WeaponId): boolean {
    const weapon = WEAPON_CATALOG.find((w) => w.id === weaponId);
    if (!weapon || !this.isWeaponUnlocked(weaponId)) return false;
    this.equippedWeaponId = weaponId;
    this.recomputeHeroStatCaps(false);
    return true;
  }

  public getXpRequiredForLevel(level: number): number {
    if (level < LEVEL_XP_THRESHOLDS.length) {
      return LEVEL_XP_THRESHOLDS[Math.max(1, level)];
    }
    return 350 + (level - 9) * 40;
  }

  public getTotalXpForLevel(level: number): number {
    const clamped = Math.max(1, Math.min(20, Math.floor(level)));
    let total = 0;
    for (let l = 1; l < clamped; l++) {
      total += this.getXpRequiredForLevel(l);
    }
    return total;
  }

  /**
   * Sets all heroes to the given level (1..20), syncing XP, HP/Shield caps,
   * and level-gated skill unlocks across the game.
   */
  public setAllHeroesLevel(level: number): void {
    const clamped = Math.max(1, Math.min(20, Math.floor(level)));
    this.hero.level = clamped;
    this.hero.xp = this.getTotalXpForLevel(clamped);
    this.recomputeHeroStatCaps(true);
    this.saveProgressToStorage();
  }

  /**
   * Returns how many chapters (0..CHAPTERS.length) are currently marked fully completed.
   * When God Mode is enabled with no chapter cap override, defaults to CHAPTERS.length (all unlocked).
   */
  public getGodModeChapterSliderValue(): number {
    if (this.settings.godModeEnabled && this.godModeChapterCap !== null) {
      return this.godModeChapterCap;
    }
    if (this.settings.godModeEnabled && this.godModeChapterCap === null) {
      return CHAPTERS.length;
    }
    let completedChapters = 0;
    for (const ch of CHAPTERS) {
      const allDone = ch.stages.every((s) => this.completedStageIds.has(s.id));
      if (allDone) completedChapters++;
      else break;
    }
    return completedChapters;
  }

  /**
   * God Mode helper: resets/sets campaign progress to exactly `completedCount` finished chapters
   * (e.g. `2` = Ch. 1 & Ch. 2 completed, Ch. 3 unlocked at 3-1 and NOT completed yet).
   * Setting `CHAPTERS.length` unlocks all chapters cleanly.
   */
  public setCompletedChaptersUpTo(completedCount: number): void {
    const clamped = Math.max(0, Math.min(CHAPTERS.length, Math.floor(completedCount)));
    this.completedStageIds.clear();
    this.seenPreBossDialogueIds.clear();
    this.seenBonusNodeIds.clear();
    this.highestUnlockedByChapter = {};

    for (let c = 0; c < CHAPTERS.length; c++) {
      const ch = CHAPTERS[c];
      if (c < clamped) {
        for (const s of ch.stages) {
          this.completedStageIds.add(s.id);
        }
        this.highestUnlockedByChapter[c] = ch.stages.length - 1;
      } else if (c === clamped) {
        this.highestUnlockedByChapter[c] = 0;
      }
    }
    if (Object.keys(this.highestUnlockedByChapter).length === 0) {
      this.highestUnlockedByChapter[0] = 0;
    }

    this.chapterIndex = Math.min(clamped, CHAPTERS.length - 1);
    this.stageIndex = 0;
    this.godModeChapterCap = clamped >= CHAPTERS.length ? null : clamped;
    this.saveProgressToStorage();
  }

  public computeLevelFromXp(totalXp: number): number {
    let lvl = 1;
    let remaining = Math.max(0, totalXp);
    while (remaining >= this.getXpRequiredForLevel(lvl) && lvl < 99) {
      remaining -= this.getXpRequiredForLevel(lvl);
      lvl++;
    }
    return lvl;
  }

  public getXpProgress(): { level: number; currentXp: number; nextLevelXp: number; ratio: number } {
    let lvl = 1;
    let remaining = Math.max(0, this.hero.xp);
    while (remaining >= this.getXpRequiredForLevel(lvl) && lvl < 99) {
      remaining -= this.getXpRequiredForLevel(lvl);
      lvl++;
    }
    const nextLevelXp = this.getXpRequiredForLevel(lvl);
    return {
      level: Math.max(this.hero.level, lvl),
      currentXp: remaining,
      nextLevelXp,
      ratio: Math.min(1, remaining / Math.max(1, nextLevelXp)),
    };
  }

  public awardXp(amount: number): { leveledUp: boolean; newLevel: number } {
    const prevLevel = this.hero.level;
    this.hero.xp += Math.max(0, Math.floor(amount));
    const computed = this.computeLevelFromXp(this.hero.xp);
    const leveledUp = computed > prevLevel;
    if (leveledUp) {
      this.hero.level = computed;
      this.recomputeHeroStatCaps(false);
    }
    this.saveProgressToStorage();
    return { leveledUp, newLevel: this.hero.level };
  }

  public recomputeHeroStatCaps(refillHp: boolean): void {
    const heroProfile = this.getActiveHero();
    const weapon = this.getEquippedWeapon();
    // Per GDD: each level gained grants +1 Max HP and +1 Max Shield
    const levelBonus = Math.max(0, this.hero.level - 1);
    const prevMax = this.hero.maxHp;

    this.hero.maxHp = heroProfile.baseMaxHp + weapon.maxHpBonus + levelBonus;
    this.hero.maxShield = 60 + weapon.shieldCapBonus + levelBonus;

    if (refillHp) {
      this.hero.hp = this.hero.maxHp;
    } else if (this.hero.maxHp > prevMax) {
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + (this.hero.maxHp - prevMax));
    } else {
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp);
    }
    this.hero.shield = Math.min(this.hero.maxShield, this.hero.shield);
  }

  private applyWeaponStartPerks(resetMana: boolean): void {
    const weapon = this.getEquippedWeapon();
    this.recomputeHeroStatCaps(resetMana);

    if (resetMana) {
      this.mana = this.createEmptyManaPool();
    }

    // Apply starting Shield perk if higher than current shield
    if (weapon.startingShield > this.hero.shield) {
      this.hero.shield = Math.min(this.hero.maxShield, weapon.startingShield);
    }

    // Apply starting elemental mana perks (e.g., Ember Shuttle +3 Fire & Water)
    if (weapon.startingManaBonus) {
      for (const el of ELEMENTS) {
        const bonus = weapon.startingManaBonus[el] ?? 0;
        if (bonus > 0) {
          this.mana[el] = Math.min(MAX_MANA, Math.max(this.mana[el], bonus));
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // CHAPTER & STAGE PROGRESSION
  // ---------------------------------------------------------------------------

  public setActiveChapter(chapterIdx: number): void {
    const clamped = Math.max(0, Math.min(chapterIdx, CHAPTERS.length - 1));
    if (this.chapterIndex !== clamped) {
      this.chapterIndex = clamped;
      this.stageIndex = 0;
      this.loadStage(clamped, 0, true);
      this.saveProgressToStorage();
    }
  }

  public getCurrentChapter(): ChapterConfig {
    return CHAPTERS[this.chapterIndex] ?? CHAPTERS[0];
  }

  public getCurrentStage(): ChapterStageConfig {
    const chapter = this.getCurrentChapter();
    return chapter.stages[this.stageIndex] ?? chapter.stages[0];
  }

  public getCurrentEncounter(): EncounterConfig | null {
    return this.getCurrentStage().encounter ?? null;
  }

  public getStageLabel(): string {
    const st = this.getCurrentStage();
    return `Stage ${st.chapterNumber}-${st.stageNumber}`;
  }

  public getMaxGlareWaves(): number {
    const enc = this.getCurrentEncounter();
    if (!enc) return 0;
    const raw = enc.maxGlareWaves ?? enc.glareWaves?.length ?? (enc.startingBlindedTiles ? 1 : 0);
    return Math.max(0, Math.min(3, raw));
  }

  public getNextGlareWaveCount(): number {
    const enc = this.getCurrentEncounter();
    if (!enc) return 0;
    const nextIdx = this.currentGlareWave; // 0-indexed (wave 1 = idx 0, wave 2 = idx 1, wave 3 = idx 2)
    if (nextIdx >= 3 || nextIdx >= this.getMaxGlareWaves()) return 0;
    if (enc.glareWaves && enc.glareWaves[nextIdx] !== undefined) {
      return enc.glareWaves[nextIdx];
    }
    return enc.startingBlindedTiles ?? 4;
  }

  public loadStage(chapterIdx: number, stageIdx: number, resetHeroAndMana: boolean): void {
    this.chapterIndex = ((chapterIdx % CHAPTERS.length) + CHAPTERS.length) % CHAPTERS.length;
    const chapter = this.getCurrentChapter();
    this.stageIndex = Math.max(0, Math.min(stageIdx, chapter.stages.length - 1));

    const stage = this.getCurrentStage();
    this.enemyAttackCount = 0;
    this.bossPhase = 1;
    this.briarFreezeActive = false;
    this.glareFreezeActive = false;
    this.currentGlareWave =
      stage.encounter?.startingBlindedTiles && stage.encounter.startingBlindedTiles > 0 ? 1 : 0;
    this.currentReflectChance = stage.encounter?.passiveBaseReflectChance ?? 0;
    this.currentRimeChance =
      stage.encounter?.passiveId === 'rime-sheen'
        ? (stage.encounter.passiveBaseChance ?? 0.2)
        : 0;
    this.spellCooldownTurns = 0;
    if (stage.type === 'combat' && stage.encounter) {
      this.objectives = stage.encounter.objectives.map((obj) => ({
        element: obj.element,
        target: obj.target,
        current: 0,
      }));
      this.turnsUntilEnemyAction = stage.encounter.attackInterval;
    } else {
      this.objectives = [];
      this.turnsUntilEnemyAction = 0;
    }

    if (resetHeroAndMana) {
      this.hero.shield = 0;
    }
    this.applyWeaponStartPerks(resetHeroAndMana);
    this.saveProgressToStorage();
  }

  public retryCurrentStage(): void {
    this.loadStage(this.chapterIndex, this.stageIndex, true);
  }

  public advanceToNextStage(): { chapterChanged: boolean; nextStage: ChapterStageConfig } {
    const prevStage = this.getCurrentStage();
    this.markStageCompleted(this.chapterIndex, this.stageIndex);

    if (prevStage.encounter) {
      this.stagesCleared++;
      this.hero.xp += prevStage.encounter.xpReward;
      const newLevel = 1 + Math.floor(this.hero.xp / 150);
      if (newLevel > this.hero.level) {
        this.hero.level = newLevel;
        this.recomputeHeroStatCaps(false);
      }
      // Refreshing rest between encounters (+35 HP)
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + 35);
    }

    const chapter = this.getCurrentChapter();
    let chapterChanged = false;
    if (this.stageIndex + 1 < chapter.stages.length) {
      this.loadStage(this.chapterIndex, this.stageIndex + 1, false);
    } else {
      chapterChanged = true;
      const nextChapterIdx = (this.chapterIndex + 1) % CHAPTERS.length;
      this.loadStage(nextChapterIdx, 0, false);
    }

    return { chapterChanged, nextStage: this.getCurrentStage() };
  }

  // ---------------------------------------------------------------------------
  // COMBAT OBJECTIVES, MANA, SPELLS & TURN COUNTER
  // ---------------------------------------------------------------------------

  public getEnemyHpPercent(): number {
    let totalTarget = 0;
    let totalCurrent = 0;
    for (const obj of this.objectives) {
      totalTarget += obj.target;
      totalCurrent += Math.min(obj.current, obj.target);
    }
    if (totalTarget <= 0) return 0;
    return Math.max(0, 1 - totalCurrent / totalTarget);
  }

  public isEncounterComplete(): boolean {
    if (this.objectives.length === 0) return true;
    return this.objectives.every((obj) => obj.current >= obj.target);
  }

  public isHeroDefeated(): boolean {
    return this.hero.hp <= 0;
  }

  public recordClearedTiles(tiles: TileData[]): {
    manaGained: Record<ElementType, number>;
    objectiveImpacts: ObjectiveTileImpact[];
  } {
    const manaGained: Record<ElementType, number> = this.createEmptyManaPool();
    const objectiveImpacts: ObjectiveTileImpact[] = [];

    for (const tile of tiles) {
      const prevMana = this.mana[tile.element];
      this.mana[tile.element] = Math.min(MAX_MANA, prevMana + 1);
      manaGained[tile.element] += 1;

      // While briar-entangled OR boss glare-freeze tiles remain on the board, objective progress & Corruption Bar are frozen!
      if (!this.briarFreezeActive && !this.glareFreezeActive) {
        const obj = this.objectives.find((o) => o.element === tile.element);
        if (obj && obj.current < obj.target) {
          obj.current += 1;
          objectiveImpacts.push({
            element: tile.element,
            row: tile.row,
            col: tile.col,
            progressAdded: 1,
          });
        }
      }
    }

    return { manaGained, objectiveImpacts };
  }

  /**
   * Records Blinded / Sun-Glazed tiles freed by adjacent matches, specials, or spells.
   * Advances any `Clear X Glare` objective (never frozen by glareFreezeActive).
   */
  public recordGlareCleared(freedTiles: TileData[]): ObjectiveTileImpact[] {
    const impacts: ObjectiveTileImpact[] = [];
    const obj = this.objectives.find((o) => o.element === 'glare');
    for (const tile of freedTiles) {
      if (obj && obj.current < obj.target) {
        obj.current += 1;
        impacts.push({
          element: 'glare',
          row: tile.row,
          col: tile.col,
          progressAdded: 1,
        });
      }
    }
    return impacts;
  }

  /**
   * Records Chapter 3 Lantern drop-objective tiles collected on the bottom row.
   */
  public recordLanternsCollected(lanternTiles: TileData[]): ObjectiveTileImpact[] {
    const impacts: ObjectiveTileImpact[] = [];
    const obj = this.objectives.find((o) => o.element === 'lantern');
    for (const tile of lanternTiles) {
      if (obj && obj.current < obj.target) {
        obj.current += 1;
        impacts.push({
          element: 'lantern',
          row: tile.row,
          col: tile.col,
          progressAdded: 1,
        });
      }
    }
    return impacts;
  }

  public getSpell(spellId: SpellId): SpellConfig {
    const found = STARTER_SPELLS.find((s) => s.id === spellId);
    if (!found) throw new Error(`Unknown spell: ${spellId}`);
    return found;
  }

  public getSpellUnlockLevel(spellId: SpellId): number {
    if (spellId === 'soothing-rain') return 1;
    if (spellId === 'elemental-breeze') return 5;
    if (spellId === 'bramble-shield') return 10;
    return 1;
  }

  public isSpellUnlocked(spellId: SpellId): boolean {
    return this.hero.level >= this.getSpellUnlockLevel(spellId);
  }

  public canCastSpell(spellId: SpellId): boolean {
    if (!this.isSpellUnlocked(spellId)) return false;
    if (this.spellCooldownTurns > 0) return false;
    if (this.isEncounterComplete() || this.isHeroDefeated()) return false;
    const spell = this.getSpell(spellId);
    return this.mana[spell.element] >= spell.cost;
  }

  public spendSpellMana(spellId: SpellId): SpellConfig | null {
    if (!this.canCastSpell(spellId)) return null;
    const spell = this.getSpell(spellId);
    this.mana[spell.element] = Math.max(0, this.mana[spell.element] - spell.cost);
    // Global 2-turn cooldown after casting ANY spell
    this.spellCooldownTurns = 2;
    return spell;
  }

  public applyHeal(amount: number): number {
    const before = this.hero.hp;
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + amount);
    return this.hero.hp - before;
  }

  public applyShield(amount: number): number {
    const before = this.hero.shield;
    this.hero.shield = Math.min(this.hero.maxShield, this.hero.shield + amount);
    return this.hero.shield - before;
  }

  /**
   * Returns the current guardian's active attack name (evolving on Boss Phase 2).
   */
  public getCurrentAttackInfo(): { name: string; desc: string } {
    const enc = this.getCurrentEncounter();
    if (!enc) return { name: 'Attack', desc: 'Strikes the Weaver.' };
    if (enc.id === 'solstice-roc' && this.bossPhase >= 2) {
      return {
        name: 'High-Noon Scorch',
        desc: 'Solar crest flares blindingly, freezing objectives with sun-glare.',
      };
    }
    if (enc.id === 'tangled-briar-golem' && this.bossPhase >= 2) {
      return {
        name: 'Overgrown Slam',
        desc: 'Crushes forward with awakened briar roots.',
      };
    }
    if (enc.id === 'permafrost-mammoth' && this.bossPhase >= 2) {
      return {
        name: 'Eternal Whiteout',
        desc: 'Freezes the middle band in glacial ice and drops 2 Lanterns.',
      };
    }
    return {
      name: enc.attackName ?? 'Attack',
      desc: enc.attackDesc ?? 'Strikes the Weaver.',
    };
  }

  /**
   * Computes the guardian's upcoming attack damage with escalating scaling per attack
   * within the current encounter (+15%/hit in Chapter 2+, +25%/hit in Chapter 1).
   */
  public getUpcomingEnemyDamage(): number {
    const enc = this.getCurrentEncounter();
    if (!enc) return 0;
    const scaleRate = this.chapterIndex >= 1 ? 1.15 : 1.25;
    return Math.round(enc.attackDamage * Math.pow(scaleRate, this.enemyAttackCount));
  }

  /**
   * Advances the enemy turn counter after a VALID player move.
   * Invalid swaps and spell casts must NOT call this method.
   */
  public tickEnemyTurn(): { attacked: boolean; outcome?: EnemyAttackOutcome } {
    const enc = this.getCurrentEncounter();
    if (!enc || this.isEncounterComplete() || this.isHeroDefeated()) {
      return { attacked: false };
    }

    // Decrement global spell cooldown once per valid player swap
    if (this.spellCooldownTurns > 0) {
      this.spellCooldownTurns = Math.max(0, this.spellCooldownTurns - 1);
    }

    this.turnsUntilEnemyAction -= 1;
    if (this.turnsUntilEnemyAction > 0) {
      return { attacked: false };
    }

    this.turnsUntilEnemyAction = enc.attackInterval;

    const rawDamage = this.getUpcomingEnemyDamage();
    this.enemyAttackCount += 1;
    const shieldAbsorbed = Math.min(this.hero.shield, rawDamage);
    this.hero.shield -= shieldAbsorbed;

    const hpDamage = rawDamage - shieldAbsorbed;
    this.hero.hp = Math.max(0, this.hero.hp - hpDamage);

    // Escalate Chapter 2 Refracted Glare passive chance after every completed Guardian attack!
    if (enc.passiveName === 'Refracted Glare') {
      const step = enc.passiveReflectStep ?? 0.025;
      const max = enc.passiveReflectMax ?? 0.2;
      this.currentReflectChance = Math.min(max, Number((this.currentReflectChance + step).toFixed(3)));
    }
    // Escalate Chapter 3 Rime Sheen passive chance after every completed Guardian attack!
    if (enc.passiveId === 'rime-sheen' || enc.passiveName === 'Rime Sheen') {
      const step = enc.passiveChanceStep ?? 0.025;
      const max = enc.passiveMaxChance ?? 0.3;
      this.currentRimeChance = Math.min(max, Number((this.currentRimeChance + step).toFixed(3)));
    }

    return {
      attacked: true,
      outcome: {
        rawDamage,
        shieldAbsorbed,
        hpDamage,
        heroDefeated: this.hero.hp <= 0,
      },
    };
  }

  public getManaValues(): Record<ElementType, number> {
    const copy = this.createEmptyManaPool();
    for (const el of ELEMENTS) copy[el] = this.mana[el];
    return copy;
  }
}

/** Shared campaign & loadout state across HomeScene, CharacterScene, and GameScene. */
export const sharedRpgState = new RpgState(0, 0);
