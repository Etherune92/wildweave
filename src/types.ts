/**
 * Core domain types for Project Matchology (aligned with the living GDD).
 */

export type ElementType = 'fire' | 'water' | 'earth' | 'spirit' | 'light';

export type SpecialGemType =
  | 'missile-h'
  | 'missile-v'
  | 'warp-bomb'
  | 'weave-moth'
  | 'radial-pulse'
  | 'elemental-bloom';

export type SwapAxis = 'horizontal' | 'vertical';

export const ELEMENTS: readonly ElementType[] = [
  'fire',
  'water',
  'earth',
  'spirit',
  'light',
] as const;

export interface ElementMeta {
  id: ElementType;
  label: string;
  role: string;
  textureKey: string;
  assetPath: string;
  colorHex: string;
  colorNum: number;
  glowNum: number;
  darkNum: number;
}

export const ELEMENT_META: Record<ElementType, ElementMeta> = {
  fire: {
    id: 'fire',
    label: 'Fire',
    role: 'Ember',
    textureKey: 'el-fire',
    assetPath: 'assets/fire.png',
    colorHex: '#e62247',
    colorNum: 0xe62247,
    glowNum: 0xff6b82,
    darkNum: 0x5c0c1c,
  },
  water: {
    id: 'water',
    label: 'Water',
    role: 'Tide',
    textureKey: 'el-water',
    assetPath: 'assets/water.png',
    colorHex: '#1273f5',
    colorNum: 0x1273f5,
    glowNum: 0x6cb8ff,
    darkNum: 0x092c61,
  },
  earth: {
    id: 'earth',
    label: 'Earth',
    role: 'Nature',
    textureKey: 'el-earth',
    assetPath: 'assets/earth.png',
    colorHex: '#0fc26c',
    colorNum: 0x0fc26c,
    glowNum: 0x68f5ad,
    darkNum: 0x084a2a,
  },
  spirit: {
    id: 'spirit',
    label: 'Spirit',
    role: 'Arcane',
    textureKey: 'el-spirit',
    assetPath: 'assets/spirit.png',
    colorHex: '#8a2be2',
    colorNum: 0x8a2be2,
    glowNum: 0xc785ff,
    darkNum: 0x351059,
  },
  light: {
    id: 'light',
    label: 'Light',
    role: 'Air',
    textureKey: 'el-light',
    assetPath: 'assets/light.png',
    colorHex: '#f5a607',
    colorNum: 0xf5a607,
    glowNum: 0xffd966,
    darkNum: 0x664102,
  },
};

export interface GridPos {
  row: number;
  col: number;
}

export type ObjectiveKey = ElementType | 'glare' | 'lantern';

export interface TileData {
  id: number;
  row: number;
  col: number;
  element: ElementType;
  special?: SpecialGemType;
  /** Extensible flag reserved for Twisted Elements in future chapters (not active yet). */
  isTwisted?: boolean;
  /** Briar-entangled tile woven by Phase 2 Tangled Briar Golem; freezes remaining objective badge. */
  isBriarEntangled?: boolean;
  /** Sun-glazed / Blinded tile (Chapter 2: The Sunlit Canopy). Cannot be swapped directly. */
  isBlinded?: boolean;
  /** Frost-Locked / Ice tile (Chapter 3: The Frostbound Peaks). Fully opaque & immovable until cracked by adjacent clear. */
  isFrostLocked?: boolean;
  /** Lantern drop objective tile (Chapter 3: The Frostbound Peaks). Unmatchable, unbreakable, swappable sideways, collected at bottom row. */
  isLantern?: boolean;
}

export interface MatchGroup {
  element: ElementType;
  positions: GridPos[];
}

export interface SwapContext {
  from: GridPos;
  to: GridPos;
  axis: SwapAxis;
}

export interface SpecialSpawnSpec {
  row: number;
  col: number;
  element: ElementType;
  special: SpecialGemType;
}

export interface SpecialTriggerEvent {
  row: number;
  col: number;
  element: ElementType;
  special: SpecialGemType;
  affectedPositions: GridPos[];
}

export interface SwapValidationResult {
  valid: boolean;
  reason?: 'out-of-bounds' | 'not-adjacent' | 'no-match' | 'blinded' | 'frost-locked';
  matches: MatchGroup[];
  directSpecialTriggers: GridPos[];
}

export interface FallMove {
  tile: TileData;
  fromRow: number;
  toRow: number;
  col: number;
}

export interface SpawnMove {
  tile: TileData;
  row: number;
  col: number;
  spawnIndex: number;
}

export interface GravityResult {
  moved: FallMove[];
  spawned: SpawnMove[];
}

export interface PuzzleObjectiveConfig {
  element: ObjectiveKey;
  target: number;
}

export interface PuzzleObjectiveState extends PuzzleObjectiveConfig {
  current: number;
}

export interface EncounterConfig {
  id: string;
  name: string;
  subtitle: string;
  portraitKey: string;
  portraitAsset: string;
  attackInterval: number;
  attackDamage: number;
  xpReward: number;
  objectives: PuzzleObjectiveConfig[];
  flipX?: boolean;
  scale?: number;
  tint?: number;
  // Bestiary & Chapter 2 fields
  attackName?: string;
  attackDesc?: string;
  attackEffect?:
    | 'none'
    | 'blind-1'
    | 'blind-center-1'
    | 'shield-or-blind'
    | 'frost-2'
    | 'frost-1-ward-2'
    | 'frost-1-siphon-2'
    | 'frost-2-lower'
    | 'spit-2-frost-1'
    | 'frost-2-siphon-2'
    | 'frost-2-ward-2';
  startingBlindedTiles?: number;
  clusterBlindedTiles?: boolean;
  /** Optional wave-based glare tile counts (strictly capped at 3 waves total per encounter). */
  glareWaves?: number[];
  /** Explicit cap on total glare waves per encounter (always <= 3). */
  maxGlareWaves?: number;
  // Chapter 3 Frost-Lock & Lantern fields
  /** Exclusive element that never spawns naturally and is 100% revealed when cracking Frost-Lock ice. */
  icedObjectiveElement?: ElementType;
  startingFrostTiles?: number;
  startingLanterns?: number;
  primaryElement?: ElementType;
  passiveId?: 'refracted-glare' | 'rime-sheen';
  passiveName?: string;
  passiveBaseReflectChance?: number;
  passiveReflectStep?: number;
  passiveReflectMax?: number;
  passiveBaseChance?: number;
  passiveChanceStep?: number;
  passiveMaxChance?: number;
  passiveFrostCount?: number;
}

export type StageType = 'combat' | 'narrative';

export interface DialogueLine {
  speaker: string;
  portraitKey: string;
  text: string;
  accentColor?: number;
}

export interface ChapterBonusNodeConfig {
  id: string;
  title: string;
  kind: 'minigame' | 'shop' | 'quest';
  subtitle: string;
  /** Triggered after clearing this stage ID (e.g., '3-4'). */
  unlockAfterStageId: string;
  /** Logical map coordinates on the chapter's 540x960 world map. */
  x: number;
  y: number;
}

export interface ChapterStageConfig {
  id: string;
  chapterNumber: number;
  stageNumber: number;
  title: string;
  type: StageType;
  isBoss?: boolean;
  encounter?: EncounterConfig;
  openingDialogue?: DialogueLine[];
  preBossDialogue?: DialogueLine[];
  narrativeDialogue?: DialogueLine[];
  endingDialogue?: DialogueLine[];
}

export interface ChapterConfig {
  chapterNumber: number;
  name: string;
  subtitle: string;
  stages: ChapterStageConfig[];
}

export type SpellId = 'elemental-breeze' | 'soothing-rain' | 'bramble-shield';

export interface SpellConfig {
  id: SpellId;
  name: string;
  shortDesc: string;
  element: ElementType;
  cost: number;
  effectType: 'clear-row' | 'heal' | 'shield';
  power: number;
}

export type ResourceId =
  | 'twilight-wood'
  | 'frayed-silk'
  | 'dewdrop-crystal'
  | 'briar-thorn'
  | 'sunlit-amber';

export interface ResourceConfig {
  id: ResourceId;
  name: string;
  textureKey: string;
  description: string;
  accentColor: number;
}

export interface StageRewardBundle {
  coins: number;
  resources: Array<{ id: ResourceId; count: number }>;
}

export type EquipmentSlotId =
  | 'cloak'
  | 'charm'
  | 'armor'
  | 'offhand'
  | 'gloves'
  | 'boots'
  | 'ring';

export interface EquipmentItemConfig {
  id: string;
  slot: EquipmentSlotId;
  name: string;
  sourceHint: string;
  statPreview: string;
  lore: string;
  accentColor: number;
  unlocked: boolean;
}

export interface BestiaryEntryConfig {
  id: string;
  chapter: 1 | 2 | 3;
  name: string;
  stages: string;
  portraitKey: string;
  cadence: string;
  attackName: string;
  damage: string;
  boardEffect: string;
  description: string;
  accentColor: number;
}

export interface SkillSlotSpec {
  id: string;
  source: 'hero' | 'weapon';
  kind: 'active' | 'passive';
  name: string;
  shortDesc: string;
  unlockLevel: number;
  element?: ElementType;
}

export type HeroId = 'weaver' | 'ember-channeler' | 'tidebinder' | 'earthweaver';

export interface HeroProfile {
  id: HeroId;
  name: string;
  title: string;
  description: string;
  /** Legacy alias kept for compatibility — circular avatar key. */
  portraitKey: string;
  /** Circular framed avatar used in dialogue modals, character cards, and small UI badges. */
  avatarKey: string;
  /** Unframed transparent-background full/upper-body portrait for the bottom-left combat Hero dock. */
  bodyPortraitKey: string;
  affinity: ElementType;
  baseMaxHp: number;
  unlocked: boolean;
  unlockHint?: string;
}

export type WeaponId = 'ashwood-loom' | 'dewdrop-spindle' | 'ember-shuttle' | 'briar-scepter';

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  textureKey: string;
  statSummary: string;
  element: ElementType;
  maxHpBonus: number;
  shieldCapBonus: number;
  startingShield: number;
  startingManaBonus?: Partial<Record<ElementType, number>>;
  unlocked: boolean;
  unlockHint?: string;
}

export interface HeroStats {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  xp: number;
  level: number;
}

export interface EnemyAttackOutcome {
  rawDamage: number;
  shieldAbsorbed: number;
  hpDamage: number;
  heroDefeated: boolean;
}

export interface ObjectiveTileImpact {
  element: ObjectiveKey;
  row: number;
  col: number;
  progressAdded: number;
}
