import Phaser from 'phaser';
import { audioSynth } from '../game/AudioSynth';
import { FONT_TITLE, applyGoldGradient } from './WildweaveText';

/**
 * Reusable procedural board VFX helpers extracted from GameScene.
 */
export function spawnParticleBurst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  tint: number,
  count = 6
): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.25, 0.25);
    const dist = Phaser.Math.FloatBetween(18, 42);
    const spark = scene.add
      .image(x, y, i % 2 === 0 ? 'fx-spark' : 'fx-orb')
      .setScale(Phaser.Math.FloatBetween(0.3, 0.56))
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(28);

    scene.tweens.add({
      targets: spark,
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      alpha: 0,
      scale: 0.05,
      duration: Phaser.Math.Between(260, 400),
      ease: 'Quad.easeOut',
      onComplete: () => spark.destroy(),
    });
  }
}

/**
 * Unobtrusive Candy Crush-style floating fantasy compliment callout over the board
 * (pure styled text with zero card background) when clearing 8+ tiles in one move.
 */
export function playComboStreakCalloutFX(
  scene: Phaser.Scene,
  tilesCleared: number,
  cx: number,
  cy: number
): void {
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

  let label = '';
  let fontSize = '38px';
  let topColor = '#ffe082';
  let botColor = '#d98a00';
  let isRainbow = false;

  if (tilesCleared >= 20) {
    label = pick(['MASTER WEAVER!', 'VEYRA AWAKENS!', 'ELEMENTAL SYMPHONY!']);
    fontSize = '42px';
    isRainbow = true;
  } else if (tilesCleared >= 16) {
    label = pick(['Arcane Cascade!', 'Grand Weave!', 'Astounding!']);
    fontSize = '42px';
    topColor = '#f0ccff';
    botColor = '#a855f7';
  } else if (tilesCleared >= 12) {
    label = pick(['Tapestry Flow!', 'Spellbound!', 'Luminous!']);
    fontSize = '39px';
    topColor = '#9effcb';
    botColor = '#0fc26c';
  } else {
    label = pick(['Woven!', 'Harmonious!', 'Radiant!']);
    fontSize = '36px';
    topColor = '#fff0a6';
    botColor = '#f5a607';
  }

  const txt = scene.add
    .text(cx, cy, label, {
      fontFamily: FONT_TITLE,
      fontSize,
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#091410',
      strokeThickness: 8,
      align: 'center',
    })
    .setOrigin(0.5)
    .setDepth(96)
    .setScale(0.35)
    .setAlpha(0);

  if (isRainbow) {
    const ctx = txt.context;
    const grad = ctx.createLinearGradient(0, 0, Math.max(240, txt.width), 0);
    grad.addColorStop(0.0, '#ff4d6d'); // Fire
    grad.addColorStop(0.25, '#ffd43b'); // Light
    grad.addColorStop(0.5, '#28e082'); // Earth
    grad.addColorStop(0.75, '#4dabf7'); // Water
    grad.addColorStop(1.0, '#c77dff'); // Spirit
    txt.setFill(grad);

    const rainbowTints = [0xe62247, 0xf5a607, 0x0fc26c, 0x1273f5, 0x8a2be2];
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18;
      const dist = Phaser.Math.FloatBetween(76, 152);
      const sp = scene.add
        .image(cx, cy, i % 2 === 0 ? 'fx-spark' : 'fx-orb')
        .setScale(Phaser.Math.FloatBetween(0.42, 0.78))
        .setTint(rainbowTints[i % rainbowTints.length])
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(95);
      scene.tweens.add({
        targets: sp,
        x: cx + Math.cos(ang) * dist,
        y: cy + Math.sin(ang) * dist * 0.55 - 24,
        alpha: 0,
        scale: 0.08,
        duration: Phaser.Math.Between(680, 960),
        ease: 'Cubic.easeOut',
        onComplete: () => sp.destroy(),
      });
    }
    audioSynth.playSpell('light');
  } else {
    applyGoldGradient(txt, topColor, botColor, '#091410', 7);
  }

  scene.tweens.add({
    targets: txt,
    scale: { from: 0.35, to: 1.12 },
    alpha: 1,
    duration: 240,
    ease: 'Back.easeOut',
    onComplete: () => {
      scene.tweens.add({
        targets: txt,
        scale: 1.0,
        y: cy - 38,
        duration: 720,
        ease: 'Sine.easeOut',
        onComplete: () => {
          scene.tweens.add({
            targets: txt,
            y: cy - 72,
            alpha: 0,
            duration: 520,
            ease: 'Quad.easeIn',
            onComplete: () => txt.destroy(),
          });
        },
      });
    },
  });
}

/**
 * Reusable passive / event flash callout (e.g., `RIME SHEEN!`, `REFRACTED GLARE!`).
 */
export function playPassiveCalloutFlash(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  colorHex = '#ffe082',
  fontSize = 28
): void {
  const txt = scene.add
    .text(x, y, label, {
      fontFamily: FONT_TITLE,
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color: colorHex,
      stroke: '#091410',
      strokeThickness: 6,
      align: 'center',
    })
    .setOrigin(0.5)
    .setDepth(92)
    .setScale(0.6)
    .setAlpha(0);

  scene.tweens.add({
    targets: txt,
    scale: 1.08,
    alpha: 1,
    duration: 220,
    ease: 'Back.easeOut',
    onComplete: () => {
      scene.tweens.add({
        targets: txt,
        y: y - 34,
        alpha: 0,
        duration: 860,
        ease: 'Quad.easeOut',
        onComplete: () => txt.destroy(),
      });
    },
  });
}
