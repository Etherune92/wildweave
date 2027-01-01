import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, THEME } from '../config';
import { audioSynth } from '../game/AudioSynth';
import { drawWildweaveButton } from './WildweaveButton';
import { FONT_BODY, FONT_SUBTITLE, FONT_TITLE, applyGoldGradient } from './WildweaveText';

export interface UnlockPopupItem {
  kind: 'WEAPON' | 'SKILL';
  name: string;
  description: string;
  textureKey: string;
  accentColor?: number;
}

/**
 * Celebratory dark-wood & burnished-gold popup shown whenever a new weapon or skill
 * is unlocked. Features glowing halo, rotating crest shimmer, continuous golden
 * sparkles, the unlocked item's artwork, what it does, and Continue / Hero Panel buttons.
 */
export function showUnlockPopup(
  scene: Phaser.Scene,
  item: UnlockPopupItem,
  opts: {
    onContinue: () => void;
    onGoToHero: () => void;
  }
): void {
  const accent = item.accentColor ?? 0xf4c753;
  const root = scene.add.container(0, 0).setDepth(210);

  const scrim = scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040c09, 0.82)
    .setInteractive();
  root.add(scrim);

  const cardW = 436;
  const cardH = 472;
  const card = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.78).setAlpha(0);

  // Subtle ambient glow behind the card
  const backGlow = scene.add
    .image(0, -30, 'fx-orb')
    .setScale(7.2)
    .setTint(accent)
    .setAlpha(0.28)
    .setBlendMode(Phaser.BlendModes.ADD);
  card.add(backGlow);

  // Carved dark-wood & burnished-gold frame
  const bg = scene.add.graphics();
  bg.fillStyle(THEME.woodDark, 0.99);
  bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 24);
  bg.fillStyle(THEME.bgDeep, 0.94);
  bg.fillRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 18);
  bg.lineStyle(4, THEME.goldBright, 1);
  bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 24);
  bg.lineStyle(1.4, THEME.goldMid, 0.55);
  bg.strokeRoundedRect(-cardW / 2 + 5, -cardH / 2 + 5, cardW - 10, cardH - 10, 20);
  card.add(bg);

  // Header badge
  const kindLabel = scene.add
    .text(0, -cardH / 2 + 34, `${item.kind} UNLOCKED!`, {
      fontFamily: FONT_TITLE,
      fontSize: '23px',
      fontStyle: 'bold',
      color: THEME.goldText,
      stroke: '#0B1F1A',
      strokeThickness: 5,
      letterSpacing: 2.5,
    })
    .setOrigin(0.5);
  applyGoldGradient(kindLabel, '#FFF2B2', '#D98A00', '#0B1F1A', 5);
  card.add(kindLabel);

  const divider = scene.add.graphics();
  divider.lineStyle(1.5, THEME.goldMid, 0.5);
  divider.lineBetween(-cardW / 2 + 34, -cardH / 2 + 60, cardW / 2 - 34, -cardH / 2 + 60);
  card.add(divider);

  // Showcase pedestal with rotating golden crest & glowing aura
  const artY = -58;
  if (scene.textures.exists('logo-crest')) {
    const crest = scene.add
      .image(0, artY, 'logo-crest')
      .setDisplaySize(196, 196)
      .setAlpha(0.28);
    scene.tweens.add({
      targets: crest,
      angle: 360,
      duration: 28000,
      repeat: -1,
      ease: 'Linear',
    });
    card.add(crest);
  }

  const artGlow = scene.add
    .image(0, artY, 'fx-orb')
    .setScale(3.6)
    .setTint(accent)
    .setAlpha(0.52)
    .setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({
    targets: artGlow,
    scale: { from: 3.1, to: 4.1 },
    alpha: { from: 0.36, to: 0.62 },
    duration: 1400,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  card.add(artGlow);

  const ped = scene.add.graphics();
  ped.fillStyle(0x10241d, 0.92);
  ped.fillCircle(0, artY, 76);
  ped.lineStyle(3, accent, 0.95);
  ped.strokeCircle(0, artY, 76);
  ped.lineStyle(1.5, 0xfff3c4, 0.5);
  ped.strokeCircle(0, artY, 68);
  card.add(ped);

  const iconKey = scene.textures.exists(item.textureKey) ? item.textureKey : 'logo-icon';
  const art = scene.add.image(0, artY, iconKey);
  const maxDim = 122;
  const artScale = maxDim / Math.max(1, art.width, art.height);
  art.setScale(artScale);
  scene.tweens.add({
    targets: art,
    y: artY - 7,
    duration: 1800,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  card.add(art);

  // Item Name & Description
  const nameTxt = scene.add
    .text(0, 56, item.name, {
      fontFamily: FONT_SUBTITLE,
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#fff6da',
      stroke: '#0B1F1A',
      strokeThickness: 4,
      align: 'center',
      wordWrap: { width: cardW - 52 },
    })
    .setOrigin(0.5);
  applyGoldGradient(nameTxt, '#FFE8A3', '#E5A122', '#0B1F1A', 4);
  card.add(nameTxt);

  const descTxt = scene.add
    .text(0, 108, item.description, {
      fontFamily: FONT_BODY,
      fontSize: '19px',
      color: THEME.parchment,
      align: 'center',
      lineSpacing: 5,
      wordWrap: { width: cardW - 60 },
    })
    .setOrigin(0.5);
  card.add(descTxt);

  // Ambient rising sparkles around the unlocked item
  const sparkleTimer = scene.time.addEvent({
    delay: 140,
    loop: true,
    callback: () => {
      if (!root.active) return;
      const sx = Phaser.Math.FloatBetween(-120, 120);
      const sy = artY + Phaser.Math.FloatBetween(-60, 70);
      const sp = scene.add
        .image(sx, sy, Math.random() < 0.65 ? 'fx-spark' : 'fx-orb')
        .setScale(Phaser.Math.FloatBetween(0.32, 0.72))
        .setTint(Math.random() < 0.5 ? 0xfff8d6 : accent)
        .setBlendMode(Phaser.BlendModes.ADD);
      card.add(sp);
      scene.tweens.add({
        targets: sp,
        y: sy - Phaser.Math.Between(36, 78),
        x: sx + Phaser.Math.Between(-18, 18),
        alpha: 0,
        scale: 0.08,
        duration: Phaser.Math.Between(650, 980),
        ease: 'Quad.easeOut',
        onComplete: () => sp.destroy(),
      });
    },
  });

  // Celebratory radial sparkle burst on open
  for (let i = 0; i < 20; i++) {
    const ang = (Math.PI * 2 * i) / 20;
    const dist = Phaser.Math.FloatBetween(76, 150);
    const sp = scene.add
      .image(0, artY, i % 2 === 0 ? 'fx-spark' : 'fx-orb')
      .setScale(Phaser.Math.FloatBetween(0.45, 0.9))
      .setTint(i % 2 === 0 ? 0xfff8d6 : accent)
      .setBlendMode(Phaser.BlendModes.ADD);
    card.add(sp);
    scene.tweens.add({
      targets: sp,
      x: Math.cos(ang) * dist,
      y: artY + Math.sin(ang) * dist,
      alpha: 0,
      scale: 0.1,
      duration: Phaser.Math.Between(520, 820),
      ease: 'Cubic.easeOut',
      onComplete: () => sp.destroy(),
    });
  }

  const cleanup = (cb: () => void) => {
    sparkleTimer.remove();
    scene.tweens.add({
      targets: card,
      scale: 0.9,
      alpha: 0,
      duration: 160,
      onComplete: () => {
        root.destroy(true);
        cb();
      },
    });
  };

  // Two clean buttons: Hero Panel (left) & Continue (right)
  const btnY = cardH / 2 - 48;
  const heroBtn = scene.add.container(-96, btnY);
  const hG = scene.add.graphics();
  drawWildweaveButton(hG, 0, 0, 174, 50, 'wood', 14);
  const hT = scene.add
    .text(0, 0, 'HERO PANEL', {
      fontFamily: FONT_TITLE,
      fontSize: '15px',
      fontStyle: 'bold',
      color: THEME.goldText,
    })
    .setOrigin(0.5);
  applyGoldGradient(hT, '#FFE082', '#D98A00', '#0B1F1A', 3);
  heroBtn.add([hG, hT]);
  heroBtn.setSize(174, 50).setInteractive({ useHandCursor: true });
  heroBtn.on('pointerdown', () => {
    audioSynth.unlock();
    audioSynth.playSelect();
    cleanup(opts.onGoToHero);
  });

  const contBtn = scene.add.container(96, btnY);
  const cG = scene.add.graphics();
  drawWildweaveButton(cG, 0, 0, 174, 50, 'primary', 14);
  const cT = scene.add
    .text(0, 0, 'CONTINUE', {
      fontFamily: FONT_TITLE,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fff6da',
      stroke: '#0B1F1A',
      strokeThickness: 4,
    })
    .setOrigin(0.5);
  applyGoldGradient(cT, '#FFF2B2', '#E5A122', '#0B1F1A', 4);
  contBtn.add([cG, cT]);
  contBtn.setSize(174, 50).setInteractive({ useHandCursor: true });
  contBtn.on('pointerdown', () => {
    audioSynth.unlock();
    audioSynth.playSelect();
    cleanup(opts.onContinue);
  });

  card.add([heroBtn, contBtn]);
  root.add(card);

  audioSynth.playSpell('light');
  scene.tweens.add({
    targets: card,
    scale: 1,
    alpha: 1,
    duration: 280,
    ease: 'Back.easeOut',
  });
}
