import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, THEME } from '../config';
import { sharedRpgState } from '../game/RpgState';
import { audioSynth } from '../game/AudioSynth';
import { SettingsModal } from '../ui/SettingsModal';
import { drawWildweaveButton } from '../ui/WildweaveButton';
import { revealMistOnEnter, runMistTransition, isMistTransitionPending } from '../ui/MistTransition';
import {
  FONT_BODY,
  FONT_DECORATIVE,
  FONT_SUBTITLE,
  FONT_TITLE,
  applyGoldGradient,
} from '../ui/WildweaveText';

interface Firefly {
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
  speedY: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  twinkleSpeed: number;
}

/**
 * Entry point Home Screen:
 * Deep Enchanted Forest backdrop, 5 Elemental Symbol crest, warm gold title,
 * glowing Play button (triggers IntroComicScene on first play), Character navigation,
 * grayed-out placeholder buttons for Sanctuary & Settings, and dedicated
 * Music On/Off + SFX On/Off toggle buttons along the bottom of the screen.
 */
export class HomeScene extends Phaser.Scene {
  private fireflies: Firefly[] = [];
  private toastText?: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'HomeScene' });
  }

  public create(): void {
    this.fireflies = [];
    if (!isMistTransitionPending()) {
      this.cameras.main.fadeIn(350, 11, 31, 26);
    }
    audioSynth.setMusicTrack('ambient');

    const bgKey =
      sharedRpgState.chapterIndex === 2 && this.textures.exists('frostbound-peaks-bg')
        ? 'frostbound-peaks-bg'
        : sharedRpgState.chapterIndex === 1 && this.textures.exists('sunlit-canopy-bg')
          ? 'sunlit-canopy-bg'
          : 'forest-bg';
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, bgKey);
    const coverScale = Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height);
    bg.setScale(coverScale);

    const vignette = this.add.graphics();
    vignette.fillGradientStyle(0x071511, 0x071511, 0x0b1f1a, 0x06120e, 0.38, 0.38, 0.58, 0.58);
    vignette.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    this.spawnFireflies(28);
    this.createStoryButton();
    this.createBrandHero();
    this.createPlayButton();
    this.createNavigationButtons();

    this.input.once('pointerdown', () => {
      audioSynth.unlock();
    });

    this.toastText = this.add
      .text(GAME_WIDTH / 2, 912, '', {
        fontFamily: FONT_BODY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: THEME.goldText,
        backgroundColor: '#132a22',
        padding: { left: 16, right: 16, top: 8, bottom: 8 },
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(20);

    revealMistOnEnter(this);
  }

  public update(_time: number, delta: number): void {
    const dt = delta / 1000;
    for (const f of this.fireflies) {
      f.phase += dt * f.swaySpeed;
      f.baseY -= f.speedY * dt;
      if (f.baseY < -20) {
        f.baseY = GAME_HEIGHT + 20;
        f.baseX = Phaser.Math.Between(24, GAME_WIDTH - 24);
      }
      f.sprite.x = f.baseX + Math.sin(f.phase) * f.swayAmp;
      f.sprite.y = f.baseY;
      f.sprite.alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(f.phase * f.twinkleSpeed));
    }
  }

  private spawnFireflies(count: number): void {
    const tints = [0xffdf73, 0xffc84a, 0x8ef5c0, 0xfff0b3];
    for (let i = 0; i < count; i++) {
      const x = Phaser.Math.Between(20, GAME_WIDTH - 20);
      const y = Phaser.Math.Between(30, GAME_HEIGHT - 30);
      const sprite = this.add.image(x, y, 'fx-orb');
      sprite.setScale(Phaser.Math.FloatBetween(0.22, 0.52));
      sprite.setTint(tints[i % tints.length]);
      sprite.setBlendMode(Phaser.BlendModes.ADD);
      sprite.setDepth(2);

      this.fireflies.push({
        sprite,
        baseX: x,
        baseY: y,
        speedY: Phaser.Math.FloatBetween(8, 22),
        swayAmp: Phaser.Math.FloatBetween(10, 26),
        swaySpeed: Phaser.Math.FloatBetween(0.8, 1.8),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        twinkleSpeed: Phaser.Math.FloatBetween(1.4, 2.8),
      });
    }
  }

  private createStoryButton(): void {
    const btnX = 56;
    const btnY = 42;
    const btnW = 82;
    const btnH = 32;
    const storyUnlocked = sharedRpgState.isStoryUnlocked();

    const bg = this.add.graphics().setDepth(10).setAlpha(storyUnlocked ? 1 : 0.5);
    drawWildweaveButton(bg, btnX, btnY, btnW, btnH, storyUnlocked ? 'wood' : 'disabled', 12);

    const storyTxt = this.add
      .text(btnX, btnY, 'Story', {
        fontFamily: FONT_TITLE,
        fontSize: '15.5px',
        fontStyle: 'bold',
        color: storyUnlocked ? THEME.goldText : '#8a9490',
      })
      .setOrigin(0.5)
      .setDepth(11)
      .setAlpha(storyUnlocked ? 1 : 0.65);
    if (storyUnlocked) applyGoldGradient(storyTxt, '#FFE082', '#D98A00', '#0B1F1A', 3);

    if (storyUnlocked) {
      const hit = this.add
        .zone(btnX, btnY, btnW + 6, btnH + 6)
        .setInteractive({ useHandCursor: true })
        .setDepth(12);

      hit.on('pointerdown', () => {
        audioSynth.unlock();
        audioSynth.playSelect();
        runMistTransition(this, 'IntroComicScene', { fromStoryButton: true });
      });
    }
  }

  /**
   * Layers the carved golden knotwork wheel (`logo-crest`) with a meditative slow rotation
   * directly behind the official burnished-gold `logo-wordmark` and parchment subtitle.
   */
  private createBrandHero(): void {
    const cx = GAME_WIDTH / 2;
    const heroY = 268;

    // Soft ambient forest-gold glow halo behind the crest
    const glow = this.add
      .image(cx, heroY, 'fx-orb')
      .setScale(7.4)
      .setTint(0xf4c753)
      .setAlpha(0.24)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(3);

    this.tweens.add({
      targets: glow,
      alpha: { from: 0.16, to: 0.3 },
      duration: 3200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Slowly rotating carved golden knotwork wheel framing the full wordmark + ribbon
    if (this.textures.exists('logo-crest')) {
      const crest = this.add
        .image(cx, heroY - 10, 'logo-crest')
        .setDepth(4)
        .setAlpha(0.86);
      const crestSize = 352;
      crest.setDisplaySize(crestSize, crestSize);

      this.tweens.add({
        targets: crest,
        angle: 360,
        duration: 80000,
        repeat: -1,
        ease: 'Linear',
      });
    }

    // Subtle dark-emerald backing right behind the wordmark so gold pops crisply
    this.add
      .image(cx, heroY, 'fx-orb')
      .setScale(6.2, 2.8)
      .setTint(0x061510)
      .setAlpha(0.55)
      .setDepth(5);

    // Official full WILDWEAVE wordmark (with baked-in "TAPESTRY OF VEYRA" ribbon)
    if (this.textures.exists('logo-wordmark-full')) {
      const wordmark = this.add.image(cx, heroY, 'logo-wordmark-full').setDepth(6);
      const targetW = 478;
      const scale = targetW / wordmark.width;
      wordmark.setScale(scale);
    } else if (this.textures.exists('logo-wordmark')) {
      const wordmark = this.add.image(cx, heroY - 10, 'logo-wordmark').setDepth(6);
      wordmark.setScale(472 / wordmark.width);
    } else {
      this.add
        .text(cx, heroY, 'WILDWEAVE', {
          fontFamily: FONT_DECORATIVE,
          fontSize: '46px',
          fontStyle: 'bold',
          color: THEME.goldText,
          stroke: '#0B1F1A',
          strokeThickness: 7,
        })
        .setOrigin(0.5)
        .setDepth(6);
    }

    // Chapter line only (Stage label hangs on a dark-wood/gold banner beneath PLAY)
    const chapter = sharedRpgState.getCurrentChapter();
    this.add
      .text(cx, 424, `Chapter ${chapter.chapterNumber}: ${chapter.name}`, {
        fontFamily: FONT_SUBTITLE,
        fontSize: '28px',
        fontStyle: 'bold',
        color: THEME.parchment,
        stroke: '#071410',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(6);
  }

  private createPlayButton(): void {
    const cx = GAME_WIDTH / 2;
    const btnY = 496;
    const btnW = 278;
    const btnH = 76;

    const outerGlow = this.add.graphics().setDepth(5);
    outerGlow.fillStyle(0xf4c753, 0.24);
    outerGlow.fillRoundedRect(cx - btnW / 2 - 12, btnY - btnH / 2 - 12, btnW + 24, btnH + 24, 28);

    this.tweens.add({
      targets: outerGlow,
      alpha: { from: 0.45, to: 1 },
      duration: 1250,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const container = this.add.container(cx, btnY).setDepth(6);

    const bg = this.add.graphics();
    drawWildweaveButton(bg, 0, 0, btnW, btnH, 'primary', 22);

    const label = this.add
      .text(0, -7, 'PLAY', {
        fontFamily: FONT_TITLE,
        fontSize: '35px',
        fontStyle: 'bold',
        color: '#fff6da',
        stroke: '#0B1F1A',
        strokeThickness: 5,
        letterSpacing: 3,
      })
      .setOrigin(0.5);
    applyGoldGradient(label, '#FFF2B2', '#E5A122', '#0B1F1A', 5);

    // Hanging dark-wood & burnished-gold Stage banner: 50% on PLAY button, 50% off, ~60% of PLAY width
    const bannerW = Math.round(btnW * 0.6);
    const bannerH = 31;
    const bannerY = btnH / 2;
    const bannerGfx = this.add.graphics();
    bannerGfx.fillStyle(0x06120e, 0.85);
    bannerGfx.fillRoundedRect(-bannerW / 2, bannerY - bannerH / 2 + 2, bannerW, bannerH, 11);
    bannerGfx.fillGradientStyle(0x4a2c19, 0x4a2c19, 0x1d1109, 0x1d1109, 1);
    bannerGfx.fillRoundedRect(-bannerW / 2, bannerY - bannerH / 2, bannerW, bannerH, 11);
    bannerGfx.lineStyle(2.2, THEME.goldBright, 0.98);
    bannerGfx.strokeRoundedRect(-bannerW / 2, bannerY - bannerH / 2, bannerW, bannerH, 11);
    bannerGfx.lineStyle(1, THEME.goldMid, 0.45);
    bannerGfx.strokeRoundedRect(-bannerW / 2 + 2, bannerY - bannerH / 2 + 2, bannerW - 4, bannerH - 4, 9);

    const stageBannerText = this.add
      .text(0, bannerY, sharedRpgState.getStageLabel(), {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 3,
        letterSpacing: 1.0,
      })
      .setOrigin(0.5);
    applyGoldGradient(stageBannerText, '#FFE082', '#D98A00', '#0B1F1A', 3);

    container.add([bg, label, bannerGfx, stageBannerText]);
    container.setSize(btnW, btnH);
    container.setInteractive({ useHandCursor: true });

    container.on('pointerover', () => {
      this.tweens.add({ targets: container, scale: 1.04, duration: 110, ease: 'Quad.easeOut' });
    });

    container.on('pointerout', () => {
      this.tweens.add({ targets: container, scale: 1, duration: 120, ease: 'Quad.easeOut' });
    });

    container.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSpell('earth');
      this.tweens.add({
        targets: container,
        scale: 0.95,
        duration: 80,
        yoyo: true,
        onComplete: () => {
          const isStageOneOne =
            sharedRpgState.chapterIndex === 0 && sharedRpgState.stageIndex === 0;
          const skip = sharedRpgState.isSkipIntroEnabled();
          const shouldPlayIntro =
            (isStageOneOne && !skip) || (!sharedRpgState.hasSeenIntroComic() && !skip);

          if (shouldPlayIntro) {
            this.scene.start('IntroComicScene');
          } else {
            sharedRpgState.loadStage(sharedRpgState.chapterIndex, sharedRpgState.stageIndex, true);
            this.scene.start('GameScene', { rpgState: sharedRpgState });
          }
        },
      });
    });
  }

  private createNavigationButtons(): void {
    const cx = GAME_WIDTH / 2;

    // Scaled 2x2 grid (~80% of PLAY's 278px width -> 104 + 14 + 104 = 222px)
    const tileW = 104;
    const tileH = 72;
    const gap = 14;
    const leftX = cx - gap / 2 - tileW / 2;
    const rightX = cx + gap / 2 + tileW / 2;

    // Pop-out crest icons: 90px bottom-anchored just inside the lower border
    // so ~24% rises boldly above the top edge of the 72px carved wood frame.
    const iconSize = 90;
    const iconBottomY = tileH / 2 - 4;
    const shadowY = tileH / 2 - 9;

    const row1Y = 636;
    const row1LabelY = row1Y + tileH / 2 + 19;

    // -------------------------------------------------------------------------
    // ROW 1 — LEFT: WORLD MAP (strictly disabled until Stage 1-1 is completed)
    // -------------------------------------------------------------------------
    const mapUnlocked = sharedRpgState.isWorldMapUnlocked();
    const mapContainer = this.add.container(leftX, row1Y).setDepth(6);

    const mapG = this.add.graphics().setAlpha(mapUnlocked ? 1 : 0.68);
    drawWildweaveButton(mapG, 0, 0, tileW, tileH, mapUnlocked ? 'wood' : 'disabled', 17);
    const mapShadow = this.add
      .ellipse(0, shadowY, 72, 20, 0x050c09, 0.58);
    const mapIconKey = mapUnlocked ? 'icon-world-map' : this.getGrayscaleTextureKey('icon-world-map');
    const mapIcon = this.add
      .image(0, iconBottomY, mapIconKey)
      .setOrigin(0.5, 1)
      .setDisplaySize(iconSize, iconSize);
    if (!mapUnlocked) {
      mapIcon.setAlpha(0.86);
    }
    mapContainer.add([mapG, mapShadow, mapIcon]);
    mapContainer.setSize(tileW, tileH + 24);

    const mapLabel = this.add
      .text(leftX, row1LabelY, 'World Map', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '22px',
        fontStyle: 'bold',
        color: mapUnlocked ? THEME.goldText : '#98a49e',
        stroke: '#071410',
        strokeThickness: 3.5,
      })
      .setOrigin(0.5)
      .setDepth(6)
      .setAlpha(mapUnlocked ? 1 : 0.8);
    if (mapUnlocked) applyGoldGradient(mapLabel, '#FFE082', '#D98A00', '#0B1F1A', 3);

    if (mapUnlocked) {
      mapContainer.setInteractive({ useHandCursor: true });
      mapContainer.on('pointerover', () => {
        this.tweens.add({ targets: mapContainer, scale: 1.05, duration: 110 });
      });
      mapContainer.on('pointerout', () => {
        this.tweens.add({ targets: mapContainer, scale: 1, duration: 110 });
      });
      mapContainer.on('pointerdown', () => {
        audioSynth.unlock();
        audioSynth.playSelect();
        runMistTransition(this, 'WorldMapScene', {
          chapterIndex: sharedRpgState.chapterIndex,
          autoStartNext: false,
        });
      });
    }

    // -------------------------------------------------------------------------
    // ROW 1 — RIGHT: HERO (always enabled, opens CharacterScene)
    // -------------------------------------------------------------------------
    const heroContainer = this.add.container(rightX, row1Y).setDepth(6);
    const heroG = this.add.graphics();
    drawWildweaveButton(heroG, 0, 0, tileW, tileH, 'wood', 17);
    const heroShadow = this.add.ellipse(0, shadowY, 72, 20, 0x050c09, 0.58);
    const heroIcon = this.add
      .image(0, iconBottomY, 'icon-hero')
      .setOrigin(0.5, 1)
      .setDisplaySize(iconSize, iconSize);
    heroContainer.add([heroG, heroShadow, heroIcon]);
    heroContainer.setSize(tileW, tileH + 24);
    heroContainer.setInteractive({ useHandCursor: true });

    const heroLabel = this.add
      .text(rightX, row1LabelY, 'Hero', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '22px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#071410',
        strokeThickness: 3.5,
      })
      .setOrigin(0.5)
      .setDepth(6);
    applyGoldGradient(heroLabel, '#FFE082', '#D98A00', '#0B1F1A', 3);

    heroContainer.on('pointerover', () => {
      this.tweens.add({ targets: heroContainer, scale: 1.05, duration: 110 });
    });
    heroContainer.on('pointerout', () => {
      this.tweens.add({ targets: heroContainer, scale: 1, duration: 110 });
    });
    heroContainer.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      runMistTransition(this, 'CharacterScene');
    });

    // -------------------------------------------------------------------------
    // ROW 2 — SANCTUARY (unlocks after Stage 1-8!) & PORTAL (Coming Soon)
    // -------------------------------------------------------------------------
    const row2Y = 794;
    const row2LabelY = row2Y + tileH / 2 + 19;
    const sancUnlocked = sharedRpgState.isSanctuaryUnlocked();

    const sancContainer = this.add.container(leftX, row2Y).setDepth(6);
    const sancG = this.add.graphics().setAlpha(sancUnlocked ? 1 : 0.72);
    drawWildweaveButton(sancG, 0, 0, tileW, tileH, sancUnlocked ? 'wood' : 'disabled', 17);
    const sancShadow = this.add.ellipse(0, shadowY, 70, 20, 0x050c09, 0.54);
    const sancIconKey = sancUnlocked
      ? 'icon-sanctuary'
      : this.getGrayscaleTextureKey('icon-sanctuary');
    const sancIcon = this.add
      .image(0, iconBottomY, sancIconKey)
      .setOrigin(0.5, 1)
      .setDisplaySize(iconSize, iconSize)
      .setAlpha(sancUnlocked ? 1 : 0.86);
    sancContainer.add([sancG, sancShadow, sancIcon]);
    sancContainer.setSize(tileW, tileH + 24);
    sancContainer.setInteractive({ useHandCursor: sancUnlocked });
    if (sancUnlocked) {
      sancContainer.on('pointerover', () => {
        this.tweens.add({ targets: sancContainer, scale: 1.05, duration: 110 });
      });
      sancContainer.on('pointerout', () => {
        this.tweens.add({ targets: sancContainer, scale: 1, duration: 110 });
      });
    }
    sancContainer.on('pointerdown', () => {
      audioSynth.unlock();
      if (!sancUnlocked) {
        this.showToast('Sanctuary unlocks at Chapter 2 (Stage 1-8)');
        return;
      }
      audioSynth.playSelect();
      runMistTransition(this, 'SanctuaryScene');
    });

    const sancLabel = this.add
      .text(leftX, row2LabelY, 'Sanctuary', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '21px',
        fontStyle: 'bold',
        color: sancUnlocked ? THEME.goldText : '#9ca8a3',
        stroke: '#071410',
        strokeThickness: 3.5,
      })
      .setOrigin(0.5)
      .setDepth(6);
    if (sancUnlocked) applyGoldGradient(sancLabel, '#FFE082', '#D98A00', '#0B1F1A', 3);
    if (!sancUnlocked) {
      this.add
        .text(leftX, row2LabelY + 20, 'Ch. 2 Unlock', {
          fontFamily: FONT_BODY,
          fontSize: '16px',
          color: '#889590',
        })
        .setOrigin(0.5)
        .setDepth(6);
    }

    const portalContainer = this.add.container(rightX, row2Y).setDepth(6);
    const portalG = this.add.graphics().setAlpha(0.72);
    drawWildweaveButton(portalG, 0, 0, tileW, tileH, 'disabled', 17);
    const portalShadow = this.add.ellipse(0, shadowY, 70, 20, 0x050c09, 0.54);
    const portalIcon = this.add
      .image(0, iconBottomY, this.getGrayscaleTextureKey('icon-portal'))
      .setOrigin(0.5, 1)
      .setDisplaySize(iconSize, iconSize)
      .setAlpha(0.86);
    portalContainer.add([portalG, portalShadow, portalIcon]);
    portalContainer.setSize(tileW, tileH + 24);
    portalContainer.setInteractive({ useHandCursor: false });
    portalContainer.on('pointerdown', () => {
      audioSynth.unlock();
      this.showToast('Portal is coming in a future update');
    });

    this.add
      .text(rightX, row2LabelY, 'Portal', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#9ca8a3',
        stroke: '#071410',
        strokeThickness: 3.5,
      })
      .setOrigin(0.5)
      .setDepth(6);
    this.add
      .text(rightX, row2LabelY + 20, 'Coming Soon', {
        fontFamily: FONT_BODY,
        fontSize: '16px',
        color: '#889590',
      })
      .setOrigin(0.5)
      .setDepth(6);

    // 4. Bottom-right carved dark-wood & burnished-gold Settings Gear icon button
    const gearX = GAME_WIDTH - 42;
    const gearY = GAME_HEIGHT - 44;
    const gearSize = 46;
    const gearContainer = this.add.container(gearX, gearY).setDepth(12);

    const gearBg = this.add.graphics();
    drawWildweaveButton(gearBg, 0, 0, gearSize, gearSize, 'wood', 15);

    const gearIcon = this.add.graphics().setScale(0.86);
    const teeth = 8;
    gearIcon.fillStyle(THEME.goldBright, 1);
    for (let i = 0; i < teeth; i++) {
      const ang = (Math.PI * 2 * i) / teeth;
      const tx = Math.cos(ang) * 11.5;
      const ty = Math.sin(ang) * 11.5;
      gearIcon.fillCircle(tx, ty, 3.6);
    }
    gearIcon.fillCircle(0, 0, 10.5);
    gearIcon.fillStyle(0x28180e, 1);
    gearIcon.fillCircle(0, 0, 4.8);
    gearIcon.lineStyle(1.4, 0xfff3c4, 0.7);
    gearIcon.strokeCircle(0, 0, 4.8);

    gearContainer.add([gearBg, gearIcon]);
    gearContainer.setSize(gearSize, gearSize);
    gearContainer.setInteractive({ useHandCursor: true });

    gearContainer.on('pointerover', () => {
      this.tweens.add({ targets: gearContainer, scale: 1.07, duration: 100 });
      this.tweens.add({ targets: gearIcon, angle: 45, duration: 240, ease: 'Quad.easeOut' });
    });
    gearContainer.on('pointerout', () => {
      this.tweens.add({ targets: gearContainer, scale: 1, duration: 100 });
      this.tweens.add({ targets: gearIcon, angle: 0, duration: 240, ease: 'Quad.easeOut' });
    });
    gearContainer.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      new SettingsModal(this);
    });
  }

  /**
   * Builds and caches a true luminance-grayscale texture copy for disabled Home icons
   * (works identically in both WebGL and Canvas renderers while preserving alpha).
   */
  private getGrayscaleTextureKey(sourceKey: string): string {
    const grayKey = `${sourceKey}-gray`;
    if (this.textures.exists(grayKey) || !this.textures.exists(sourceKey)) {
      return this.textures.exists(grayKey) ? grayKey : sourceKey;
    }

    const srcImg = this.textures.get(sourceKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const w = srcImg.width;
    const h = srcImg.height;
    const canvasTex = this.textures.createCanvas(grayKey, w, h);
    if (!canvasTex) return sourceKey;

    const ctx = canvasTex.getContext();
    ctx.drawImage(srcImg, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      d[i] = lum;
      d[i + 1] = lum;
      d[i + 2] = lum;
    }
    ctx.putImageData(imgData, 0, 0);
    canvasTex.refresh();
    return grayKey;
  }

  private showToast(message: string): void {
    if (!this.toastText) return;
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(message).setAlpha(1);
    this.tweens.add({
      targets: this.toastText,
      alpha: 0,
      delay: 1600,
      duration: 400,
    });
  }
}
