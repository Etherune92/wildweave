import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, THEME } from '../config';
import { ELEMENTS, ELEMENT_META } from '../types';
import { sharedRpgState } from '../game/RpgState';
import { audioSynth } from '../game/AudioSynth';
import { drawWildweaveButton } from '../ui/WildweaveButton';
import { revealMistOnEnter, runMistTransition, isMistTransitionPending } from '../ui/MistTransition';

export interface IntroComicPanelScript {
  id: number;
  title: string;
  caption: string;
  accentColor: number;
}

/**
 * Single-sourced opening 5-panel Shattered Tapestry script.
 * Shared by IntroComicScene and SanctuaryScene's Tapestry Archive (Lore accordion).
 */
export const INTRO_COMIC_SCRIPT: readonly IntroComicPanelScript[] = [
  {
    id: 1,
    title: 'The World of Veyra',
    accentColor: 0xf4c753,
    caption:
      'In Veyra, harmony flows from the Shattered Tapestry—a towering curtain of woven light carrying Fire, Water, Earth, Spirit, and Light.',
  },
  {
    id: 2,
    title: 'The Corrupter',
    accentColor: 0x8a2be2,
    caption:
      'A mysterious force known only as The Corrupter began unraveling the Tapestry to siphon its power, plunging Veyra into darkness.',
  },
  {
    id: 3,
    title: 'Veyra Spirits',
    accentColor: 0x1273f5,
    caption:
      'As the weave frays, Veyra Spirits—like the Mossy Dew Spirit, Canopy Ember Wisp, and Tangled Briar Golem—grow restless and lose their balance.',
  },
  {
    id: 4,
    title: 'Order of Weavers',
    accentColor: 0x0fc26c,
    caption:
      'You are a Weaver of Loomhaven—a peaceful order that quietly mended minor frays—now stepping into the Twilight Woods to restore balance.',
  },
  {
    id: 5,
    title: 'Restore the Light',
    accentColor: 0xf5a607,
    caption:
      "Match the five elemental symbols, soothe the restless guardians, and reclaim the forest's light.",
  },
] as const;

export interface IntroComicInitData {
  fromStoryButton?: boolean;
}

export function hasSeenIntroComic(): boolean {
  return sharedRpgState.hasSeenIntroComic();
}

export function markIntroComicSeen(): void {
  sharedRpgState.markIntroComicSeen();
}

interface ComicPanelSpec {
  id: number;
  title: string;
  caption: string;
  accentColor: number;
  drawArt: (scene: Phaser.Scene, container: Phaser.GameObjects.Container, w: number, h: number) => void;
}

/**
 * Vertical-scrolling 5-panel intro comic aligned with the living GDD:
 * Introduces Veyra, the Shattered Tapestry, The Corrupter, restless woodland spirits,
 * and the Order of Weavers from Loomhaven.
 * Ends with the glowing "BEGIN JOURNEY" button that marks the intro seen and loads Stage 1-1.
 */
export class IntroComicScene extends Phaser.Scene {
  private scrollContent!: Phaser.GameObjects.Container;
  private scrollbarThumb!: Phaser.GameObjects.Graphics;
  private scrollHintText!: Phaser.GameObjects.Text;

  private scrollY = 0;
  private targetScrollY = 0;
  private maxScrollY = 0;
  private velocityY = 0;
  private lastPointerY = 0;
  private lastMoveTime = 0;
  private fromStoryButton = false;

  private isDragging = false;
  private dragStartY = 0;
  private dragStartScrollY = 0;

  private readonly viewTop = 76;
  private readonly viewHeight = GAME_HEIGHT - 86;

  constructor() {
    super({ key: 'IntroComicScene' });
  }

  public init(data?: IntroComicInitData): void {
    this.fromStoryButton = Boolean(data?.fromStoryButton);
    this.scrollY = 0;
    this.targetScrollY = 0;
    this.velocityY = 0;
    this.isDragging = false;
  }

  public create(): void {
    if (!isMistTransitionPending()) {
      this.cameras.main.fadeIn(300, 11, 31, 26);
    }
    audioSynth.setMusicTrack('ambient');

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'forest-bg');
    const coverScale = Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height);
    bg.setScale(coverScale);

    const shade = this.add.graphics();
    shade.fillStyle(0x06130f, 0.72);
    shade.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Fixed top title bar
    const topBar = this.add.graphics().setDepth(20);
    topBar.fillStyle(THEME.woodDark, 0.96);
    topBar.fillRect(0, 0, GAME_WIDTH, this.viewTop - 4);
    topBar.lineStyle(2.5, THEME.goldMid, 1);
    topBar.lineBetween(0, this.viewTop - 4, GAME_WIDTH, this.viewTop - 4);

    if (this.textures.exists('logo-icon')) {
      this.add.image(34, 36, 'logo-icon').setDisplaySize(38, 38).setDepth(21);
    }

    this.add
      .text(GAME_WIDTH / 2 + 6, 36, 'CHRONICLES OF VEYRA', {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '23px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#140b06',
        strokeThickness: 4,
        letterSpacing: 2,
      })
      .setOrigin(0.5)
      .setDepth(21);

    // Scrollable comic content container clipped beneath the top bar
    this.scrollContent = this.add.container(0, this.viewTop).setDepth(5);

    const maskGfx = this.make.graphics({ x: 0, y: 0 }, false);
    maskGfx.fillStyle(0xffffff);
    maskGfx.fillRect(0, this.viewTop, GAME_WIDTH, GAME_HEIGHT - this.viewTop);
    this.scrollContent.setMask(maskGfx.createGeometryMask());

    const panels = this.getComicPanels();
    let cursorY = 20;
    const panelW = 492;
    const panelX = (GAME_WIDTH - panelW) / 2;

    panels.forEach((spec, idx) => {
      const panelGroup = this.buildComicPanel(spec, panelX, cursorY, panelW, idx + 1);
      this.scrollContent.add(panelGroup);
      cursorY += panelGroup.height + 28;
    });

    // End of scroll: glowing "BEGIN JOURNEY" button
    const endBtnY = cursorY + 46;
    const endBtn = this.createBeginJourneyButton(GAME_WIDTH / 2, endBtnY);
    this.scrollContent.add(endBtn);

    const totalContentHeight = endBtnY + 98;
    this.maxScrollY = Math.max(0, totalContentHeight - this.viewHeight);
    this.scrollY = 0;
    this.targetScrollY = 0;

    // Subtle right-edge scrollbar thumb
    this.scrollbarThumb = this.add.graphics().setDepth(25);
    this.drawScrollbar();

    // Gentle scroll prompt that fades once user scrolls down
    this.scrollHintText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 28, 'Scroll to read  ↓', {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: THEME.goldText,
        backgroundColor: '#12261f',
        padding: { left: 16, right: 16, top: 6, bottom: 6 },
      })
      .setOrigin(0.5)
      .setDepth(26);

    this.tweens.add({
      targets: this.scrollHintText,
      y: GAME_HEIGHT - 22,
      duration: 780,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Faster, responsive touch-drag with inertial momentum & snappy mouse-wheel scrolling
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      audioSynth.unlock();
      if (pointer.y < this.viewTop) return;
      this.isDragging = true;
      this.velocityY = 0;
      this.dragStartY = pointer.y;
      this.lastPointerY = pointer.y;
      this.lastMoveTime = performance.now();
      this.dragStartScrollY = this.targetScrollY;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isDragging || !pointer.isDown) return;
      const now = performance.now();
      const dt = Math.max(8, now - this.lastMoveTime);
      const stepDy = (this.lastPointerY - pointer.y) * 1.5;
      this.lastPointerY = pointer.y;
      this.lastMoveTime = now;

      const totalDy = (this.dragStartY - pointer.y) * 1.5;
      this.targetScrollY = Phaser.Math.Clamp(this.dragStartScrollY + totalDy, 0, this.maxScrollY);
      this.velocityY = (stepDy / dt) * 16.67;
    });

    const endDrag = () => {
      this.isDragging = false;
    };
    this.input.on('pointerup', endDrag);
    this.input.on('pointerupoutside', endDrag);

    this.input.on(
      'wheel',
      (_pointer: Phaser.Input.Pointer, _objs: unknown, _dx: number, dy: number) => {
        this.velocityY = 0;
        this.targetScrollY = Phaser.Math.Clamp(this.targetScrollY + dy * 1.4, 0, this.maxScrollY);
      }
    );

    revealMistOnEnter(this);
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    if (!this.isDragging && Math.abs(this.velocityY) > 0.2) {
      this.targetScrollY = Phaser.Math.Clamp(this.targetScrollY + this.velocityY * (dt * 60), 0, this.maxScrollY);
      const friction = Math.pow(0.91, dt * 60);
      this.velocityY *= friction;
      if (this.targetScrollY <= 0 || this.targetScrollY >= this.maxScrollY) {
        this.velocityY = 0;
      }
    }

    const lerp = Math.min(1, dt * 26);
    this.scrollY = Phaser.Math.Linear(this.scrollY, this.targetScrollY, lerp);
    this.scrollContent.y = this.viewTop - this.scrollY;
    this.drawScrollbar();

    if (this.scrollY > 80 && this.scrollHintText.alpha > 0) {
      this.scrollHintText.setAlpha(Math.max(0, 1 - (this.scrollY - 80) / 140));
    }
  }

  private drawScrollbar(): void {
    this.scrollbarThumb.clear();
    if (this.maxScrollY <= 0) return;

    const trackTop = this.viewTop + 8;
    const trackH = GAME_HEIGHT - this.viewTop - 20;
    const thumbH = Math.max(46, (this.viewHeight / (this.viewHeight + this.maxScrollY)) * trackH);
    const ratio = this.scrollY / this.maxScrollY;
    const thumbY = trackTop + ratio * (trackH - thumbH);

    this.scrollbarThumb.fillStyle(THEME.goldBright, 0.55);
    this.scrollbarThumb.fillRoundedRect(GAME_WIDTH - 10, thumbY, 5, thumbH, 3);
  }

  private buildComicPanel(
    spec: ComicPanelSpec,
    x: number,
    y: number,
    w: number,
    panelNumber: number
  ): Phaser.GameObjects.Container {
    const artH = 212;
    const group = this.add.container(x, y);

    // Pre-measure caption height so text NEVER clips regardless of wrap
    const caption = this.add
      .text(w / 2, 0, spec.caption, {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '23px',
        color: THEME.parchment,
        align: 'center',
        lineSpacing: 6,
        wordWrap: { width: w - 40 },
      })
      .setOrigin(0.5, 0);

    const captionPadTop = 18;
    const captionPadBottom = 22;
    const captionH = Math.max(128, caption.height + captionPadTop + captionPadBottom);
    const totalH = artH + captionH;

    caption.y = artH + (captionH - caption.height) / 2;

    // Outer dark-wood & burnished-gold comic panel border
    const frame = this.add.graphics();
    frame.fillStyle(THEME.woodDark, 0.96);
    frame.fillRoundedRect(0, 0, w, totalH, 18);
    frame.lineStyle(3.5, spec.accentColor, 1);
    frame.strokeRoundedRect(0, 0, w, totalH, 18);
    frame.lineStyle(1, THEME.goldBright, 0.35);
    frame.strokeRoundedRect(5, 5, w - 10, totalH - 10, 14);
    group.add(frame);

    // Art window container
    const artW = w - 16;
    const artWinH = artH - 8;
    const artBg = this.add.graphics();
    artBg.fillStyle(0x0b1f1a, 1);
    artBg.fillRoundedRect(8, 8, artW, artWinH, 12);
    group.add(artBg);

    const artLayer = this.add.container(8, 8);
    spec.drawArt(this, artLayer, artW, artWinH);
    group.add(artLayer);

    // Panel divider
    const divider = this.add.graphics();
    divider.lineStyle(2, THEME.goldMid, 0.85);
    divider.lineBetween(10, artH + 2, w - 10, artH + 2);
    group.add(divider);

    // Top-left panel number badge + subtle chapter/beat pill
    const badgeBg = this.add.graphics();
    badgeBg.fillStyle(THEME.woodDark, 0.92);
    badgeBg.fillRoundedRect(16, 16, 32, 32, 10);
    badgeBg.lineStyle(2, THEME.goldBright, 0.95);
    badgeBg.strokeRoundedRect(16, 16, 32, 32, 10);
    const badgeNum = this.add
      .text(32, 32, `${panelNumber}`, {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5);

    const tagBg = this.add.graphics();
    const tagTxt = this.add
      .text(64, 32, spec.title.toUpperCase(), {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: THEME.goldText,
        letterSpacing: 1,
      })
      .setOrigin(0, 0.5);
    const tagW = tagTxt.width + 20;
    tagBg.fillStyle(THEME.woodDark, 0.88);
    tagBg.fillRoundedRect(54, 19, tagW, 26, 8);
    tagBg.lineStyle(1.5, THEME.goldMid, 0.9);
    tagBg.strokeRoundedRect(54, 19, tagW, 26, 8);

    group.add([badgeBg, badgeNum, tagBg, tagTxt, caption]);
    group.setSize(w, totalH);

    return group;
  }

  private getComicPanels(): ComicPanelSpec[] {
    const addCoverArt = (
      scene: Phaser.Scene,
      layer: Phaser.GameObjects.Container,
      key: string,
      w: number,
      h: number
    ) => {
      const img = scene.add.image(w / 2, h / 2, key);
      const scale = Math.max(w / img.width, h / img.height);
      img.setScale(scale);

      // Strictly center-crop to exact panel art dimensions so artwork NEVER clips over borders!
      const cropW = Math.min(img.width, w / scale);
      const cropH = Math.min(img.height, h / scale);
      const cropX = Math.max(0, (img.width - cropW) / 2);
      const cropY = Math.max(0, (img.height - cropH) / 2);
      img.setCrop(cropX, cropY, cropW, cropH);

      layer.add(img);
    };

    return [
      {
        ...INTRO_COMIC_SCRIPT[0],
        drawArt: (scene, layer, w, h) => {
          addCoverArt(scene, layer, 'panel-1-veyra', w, h);

          // Subtle breathing golden harmony sheen over the intact tapestry
          const sheen = scene.add
            .image(w / 2, h / 2, 'fx-orb')
            .setScale(3.6)
            .setTint(0xffdf70)
            .setAlpha(0.16)
            .setBlendMode(Phaser.BlendModes.ADD);
          layer.add(sheen);
          scene.tweens.add({
            targets: sheen,
            alpha: { from: 0.1, to: 0.24 },
            duration: 2400,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        },
      },
      {
        ...INTRO_COMIC_SCRIPT[1],
        drawArt: (scene, layer, w, h) => {
          addCoverArt(scene, layer, 'panel-2-corrupter', w, h);

          // Subtle pulsing violet void shimmer centered on the painted fracture
          const voidPulse = scene.add
            .image(w / 2, h / 2, 'fx-orb')
            .setScale(2.8)
            .setTint(0x9b4dff)
            .setAlpha(0.22)
            .setBlendMode(Phaser.BlendModes.ADD);
          layer.add(voidPulse);
          scene.tweens.add({
            targets: voidPulse,
            alpha: { from: 0.12, to: 0.3 },
            scale: { from: 2.5, to: 3.1 },
            duration: 1800,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        },
      },
      {
        ...INTRO_COMIC_SCRIPT[2],
        drawArt: (scene, layer, w, h) => {
          addCoverArt(scene, layer, 'panel-3-spirits', w, h);

          // Soft dark-emerald depth vignette so the three spirits pop vividly
          const shade = scene.add.graphics();
          shade.fillStyle(0x061410, 0.25);
          shade.fillRect(0, 0, w, h);
          layer.add(shade);

          const spirits = [
            { key: 'spirit-mossy-dew-free', x: w * 0.21, size: 138, delay: 0 },
            { key: 'spirit-tangled-briar-free', x: w * 0.5, size: 168, delay: 280 },
            { key: 'spirit-canopy-ember-free', x: w * 0.79, size: 138, delay: 560 },
          ];
          spirits.forEach((s) => {
            const img = scene.add.image(s.x, h / 2 + 12, s.key).setDisplaySize(s.size, s.size);
            const baseSY = img.scaleY;
            const baseSX = img.scaleX;
            layer.add(img);
            // Gentle living breathing motion
            scene.tweens.add({
              targets: img,
              y: img.y - 4,
              scaleX: baseSX * 1.028,
              scaleY: baseSY * 1.028,
              duration: 2100 + s.delay,
              yoyo: true,
              repeat: -1,
              ease: 'Sine.easeInOut',
            });
          });
        },
      },
      {
        ...INTRO_COMIC_SCRIPT[3],
        drawArt: (scene, layer, w, h) => {
          addCoverArt(scene, layer, 'panel-4-loomhaven', w, h);

          const glow = scene.add
            .image(w / 2, h / 2 + 10, 'fx-orb')
            .setScale(3.6)
            .setTint(0x28c78a)
            .setAlpha(0.24)
            .setBlendMode(Phaser.BlendModes.ADD);
          layer.add(glow);

          const weaverKey = scene.textures.exists('hero-weaver-free')
            ? 'hero-weaver-free'
            : 'hero-weaver';
          const weaver = scene.add.image(w / 2, h / 2 + 12, weaverKey).setDisplaySize(172, 172);
          const baseSX = weaver.scaleX;
          const baseSY = weaver.scaleY;
          layer.add(weaver);

          // Gentle living breathing bob on the Hero Weaver (matching the guardians!)
          scene.tweens.add({
            targets: weaver,
            y: weaver.y - 4.5,
            scaleX: baseSX * 1.03,
            scaleY: baseSY * 1.03,
            duration: 2200,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        },
      },
      {
        ...INTRO_COMIC_SCRIPT[4],
        drawArt: (scene, layer, w, h) => {
          addCoverArt(scene, layer, 'panel-5-restore', w, h);

          // Gently floating elemental symbols along the radiant clearing
          ELEMENTS.forEach((el, idx) => {
            const x = 68 + idx * ((w - 136) / 4);
            const y = h - 54 + (idx % 2 === 0 ? -8 : 8);
            const sym = scene.add.image(x, y, ELEMENT_META[el].textureKey).setDisplaySize(48, 48);
            layer.add(sym);
            scene.tweens.add({
              targets: sym,
              y: y - 7,
              duration: 1700 + idx * 180,
              yoyo: true,
              repeat: -1,
              ease: 'Sine.easeInOut',
            });
          });
        },
      },
    ];
  }

  private createBeginJourneyButton(cx: number, cy: number): Phaser.GameObjects.Container {
    const btnW = 314;
    const btnH = 74;
    const container = this.add.container(cx, cy);

    const glow = this.add.graphics();
    glow.fillStyle(0xf4c753, 0.28);
    glow.fillRoundedRect(-btnW / 2 - 10, -btnH / 2 - 10, btnW + 20, btnH + 20, 26);
    this.tweens.add({
      targets: glow,
      alpha: { from: 0.45, to: 1 },
      duration: 1000,
      yoyo: true,
      repeat: -1,
    });

    const bg = this.add.graphics();
    drawWildweaveButton(
      bg,
      0,
      0,
      btnW,
      btnH,
      this.fromStoryButton ? 'wood' : 'primary',
      20
    );

    const labelText = this.fromStoryButton ? 'BACK' : 'BEGIN JOURNEY';
    const label = this.add
      .text(0, 0, labelText, {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: this.fromStoryButton ? THEME.goldText : '#fff6da',
        stroke: '#10291b',
        strokeThickness: 4,
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    container.add([glow, bg, label]);
    container.setSize(btnW, btnH);
    container.setInteractive({ useHandCursor: true });

    container.on('pointerdown', () => {
      audioSynth.unlock();
      if (this.fromStoryButton) {
        audioSynth.playSelect();
        runMistTransition(this, 'HomeScene');
      } else {
        audioSynth.playSpell('light');
        markIntroComicSeen();
        sharedRpgState.loadStage(0, 0, true);
        runMistTransition(this, 'GameScene', { rpgState: sharedRpgState });
      }
    });

    return container;
  }
}
