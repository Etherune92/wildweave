import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { HomeScene } from './scenes/HomeScene';
import { IntroComicScene } from './scenes/IntroComicScene';
import { CharacterScene } from './scenes/CharacterScene';
import { SanctuaryScene } from './scenes/SanctuaryScene';
import { WorldMapScene } from './scenes/WorldMapScene';
import { GameScene } from './scenes/GameScene';

export const GAME_WIDTH = 540;
export const GAME_HEIGHT = 960;

/**
 * High-contrast Deep Enchanted Forest color palette
 * with dark-wood and burnished-gold UI framing.
 */
export const THEME = {
  bgDeep: 0x0b1f1a,
  bgMid: 0x133128,
  bgGlow: 0x1b4538,
  woodDark: 0x1f140d,
  woodMid: 0x362216,
  woodLight: 0x4f3220,
  goldBright: 0xf4c753,
  goldMid: 0xc9932e,
  goldDark: 0x7d5514,
  parchment: '#f7ebd2',
  parchmentMuted: '#c8bfa6',
  goldText: '#f7d16c',
  boardCellEven: 0x0d251e,
  boardCellOdd: 0x123027,
  hpEnemyFill: 0xe63946,
  hpEnemyGlow: 0xff7582,
  hpHeroFill: 0x14b866,
  hpHeroLow: 0xe63946,
  shieldFill: 0x26c6da,
} as const;

/**
 * Shared 9:16 portrait layout metrics:
 *   Top Area    (y:  12 .. 226): Enemy portrait, HP bar, objectives, intent
 *   Middle Area (y: 236 .. 720): 7x7 match-3 board inside dark-wood/gold frame
 *   Bottom Area (y: 730 .. 948): Hero HP/Shield, 5 mana gauges, 3 spell buttons
 */
export const LAYOUT = {
  gridRows: 7,
  gridCols: 7,
  tileSize: 62,
  tileGap: 4,
  boardFramePadding: 13,
  boardCenterX: GAME_WIDTH / 2,
  boardCenterY: 478,
  topPanel: { x: 16, y: 12, width: 508, height: 214 },
  heroPanel: { x: 16, y: 730, width: 508, height: 218 },
} as const;

export const BOARD_INNER_SIZE =
  LAYOUT.gridCols * LAYOUT.tileSize + (LAYOUT.gridCols - 1) * LAYOUT.tileGap;
export const BOARD_OUTER_SIZE = BOARD_INNER_SIZE + LAYOUT.boardFramePadding * 2;
export const BOARD_LEFT = LAYOUT.boardCenterX - BOARD_INNER_SIZE / 2;
export const BOARD_TOP = LAYOUT.boardCenterY - BOARD_INNER_SIZE / 2;

export function createPhaserConfig(): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#0b1f1a',
    antialias: true,
    roundPixels: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
    input: {
      activePointers: 2,
    },
    scene: [
      BootScene,
      HomeScene,
      IntroComicScene,
      WorldMapScene,
      CharacterScene,
      SanctuaryScene,
      GameScene,
    ],
  };
}
