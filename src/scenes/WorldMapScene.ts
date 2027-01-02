import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, THEME } from '../config';
import { CHAPTER_3_BONUS_NODES, sharedRpgState } from '../game/RpgState';
import { audioSynth } from '../game/AudioSynth';
import { ChapterBonusNodeConfig, ELEMENT_META, ElementType, ObjectiveKey } from '../types';
import { drawWildweaveButton } from '../ui/WildweaveButton';
import { revealMistOnEnter, runMistTransition } from '../ui/MistTransition';
import {
  FONT_BODY,
  FONT_DECORATIVE,
  FONT_SUBTITLE,
  FONT_TITLE,
  applyGoldGradient,
} from '../ui/WildweaveText';

export interface WorldMapSceneInitData {
  chapterIndex?: number;
  fromStageIndex?: number;
  toStageIndex?: number;
  /** @deprecated Auto-start is intentionally disabled; player confirms via Stage Preview Popup. */
  autoStartNext?: boolean;
}

interface NodeCoord {
  x: number;
  y: number;
  isNarrative?: boolean;
  isBoss?: boolean;
}

/**
 * Exact Chapter 1 node coordinates mapped visually onto `public/assets/world-map-ch1.png`
 * ascending bottom-to-top from Stage 1-1 (forest edge) to Stage 1-8 (mossy boss grove).
 */
const CHAPTER_1_NODE_COORDS: readonly NodeCoord[] = [
  { x: 356, y: 859 }, // 1-1 Forest edge lantern clearing
  { x: 124, y: 787 }, // 1-2 Lower-left mushroom clearing
  { x: 324, y: 646 }, // 1-3 Forest brook & footbridge bend
  { x: 159, y: 533, isNarrative: true }, // 1-4 The Ancient Stone Arch (Narrative)
  { x: 338, y: 422 }, // 1-5 Firefly old-growth roots bend
  { x: 211, y: 288 }, // 1-6 Violet twilight willow grove bend
  { x: 246, y: 187 }, // 1-7 Moonlit clearing approach
  { x: 362, y: 122, isBoss: true }, // 1-8 Tangled Briar Grove Shrine (Boss)
];

const CHAPTER_2_NODE_COORDS: readonly NodeCoord[] = [
  { x: 270, y: 848 }, // 2-1 Golden Overlook
  { x: 374, y: 744 }, // 2-2 Sunbeam Bridge
  { x: 170, y: 644 }, // 2-3 Amber Sap Falls
  { x: 270, y: 526, isNarrative: true }, // 2-4 The Sun-Dial Loom (Narrative)
  { x: 382, y: 422 }, // 2-5 Windchime Terrace
  { x: 172, y: 326 }, // 2-6 Sky-Bough Crossing
  { x: 364, y: 228 }, // 2-7 Cloudline Spire
  { x: 270, y: 126, isBoss: true }, // 2-8 Crown of the Canopy (Boss)
];

const CHAPTER_3_NODE_COORDS: readonly NodeCoord[] = [
  { x: 270, y: 868 }, // 3-1 Snowdrift Trail
  { x: 366, y: 794 }, // 3-2 Frozen Creek Crossing
  { x: 174, y: 720 }, // 3-3 Pine-Rime Outpost
  { x: 270, y: 644, isNarrative: true }, // 3-4 The Silent Hearth (Narrative)
  { x: 374, y: 562 }, // 3-5 Lantern-Lit Pass
  { x: 174, y: 486 }, // 3-6 Echoing Ravine
  { x: 366, y: 408 }, // 3-7 Whiteout Ascent
  { x: 178, y: 326 }, // 3-8 Frost-Veil Ridge
  { x: 356, y: 244 }, // 3-9 Aurora Hollow
  { x: 270, y: 146, isBoss: true }, // 3-10 Summit Citadel (Boss)
];

/**
 * Candy Crush–style bottom-to-top Overworld Map for Chapter 1 (The Twilight Woods):
 * - Displays `world-map-ch1` with glowing dotted golden path connecting all 8 clearings.
 * - Completed nodes show emerald/gold healed medallions + checkmarks and remain replayable.
 * - Current unlocked node pulses gold with `hero-map-token` standing atop it.
 * - Future locked nodes appear muted dark-wood/slate with a lock glyph.
 * - Supports `travel` mode (tweening the hero token smoothly along the path with sparkles,
 *   optionally auto-entering the next stage on arrival, skippable on tap).
 */
export class WorldMapScene extends Phaser.Scene {
  private initData: WorldMapSceneInitData = {};
  private heroToken?: Phaser.GameObjects.Image;
  private isTraveling = false;
  private travelTween?: Phaser.Tweens.Tween;
  private travelTimer?: Phaser.Time.TimerEvent;
  private sparkleEvent?: Phaser.Time.TimerEvent;
  private idleBobTween?: Phaser.Tweens.Tween;
  private targetAutoStartStage = 0;
  private previewOverlay?: Phaser.GameObjects.Container;
  private activeNodeCoords: readonly NodeCoord[] = CHAPTER_1_NODE_COORDS;

  constructor() {
    super({ key: 'WorldMapScene' });
  }

  public init(data?: WorldMapSceneInitData): void {
    this.initData = data ?? {};
    this.isTraveling = false;
    this.travelTween = undefined;
    this.travelTimer = undefined;
    this.sparkleEvent = undefined;
    this.idleBobTween = undefined;
    this.previewOverlay = undefined;
  }

  public create(): void {
    const chapterIndex = this.initData.chapterIndex ?? sharedRpgState.chapterIndex;
    sharedRpgState.setActiveChapter(chapterIndex);
    const chapter = sharedRpgState.getCurrentChapter();
    const stages = chapter.stages;
    this.activeNodeCoords =
      chapterIndex === 2
        ? CHAPTER_3_NODE_COORDS
        : chapterIndex === 1
          ? CHAPTER_2_NODE_COORDS
          : CHAPTER_1_NODE_COORDS;

    // 1. Illustrated overworld backdrop filling 9:16 viewport (Ch. 1, Ch. 2, or Ch. 3!)
    const mapKey =
      chapterIndex === 2 && this.textures.exists('world-map-ch3')
        ? 'world-map-ch3'
        : chapterIndex === 1 && this.textures.exists('world-map-ch2')
          ? 'world-map-ch2'
          : 'world-map-ch1';
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, mapKey);
    const coverScale = Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height);
    bg.setScale(coverScale);

    // Gentle floating twilight fireflies (Ch. 1) or golden pollen motes (Ch. 2)
    this.spawnAmbientFireflies(14, chapterIndex === 1);

    // 2. Dotted golden route connecting nodes bottom-to-top
    this.drawDottedGoldenPath(chapterIndex);

    // 3. Draw the 8 interactive stage nodes
    const highestUnlocked = sharedRpgState.getHighestUnlockedStageIndex(chapterIndex);
    const activeTokenIdx =
      this.initData.fromStageIndex !== undefined
        ? Math.min(this.initData.fromStageIndex, this.activeNodeCoords.length - 1)
        : Math.min(sharedRpgState.stageIndex, highestUnlocked);

    stages.forEach((stage, idx) => {
      const coord = this.activeNodeCoords[idx];
      if (!coord) return;
      const unlocked = sharedRpgState.isStageUnlocked(chapterIndex, idx);
      const completed = sharedRpgState.isStageCompleted(stage.id);
      const isCurrent = idx === highestUnlocked && !completed;
      this.createStageNode(
        stage.id,
        chapter.chapterNumber,
        stage.stageNumber,
        coord,
        idx,
        unlocked,
        completed,
        isCurrent,
        chapterIndex
      );
    });

    // 4. Hero Map Token sitting on the starting/current clearing
    const startCoord = this.activeNodeCoords[activeTokenIdx] ?? this.activeNodeCoords[0];
    this.heroToken = this.add
      .image(startCoord.x, startCoord.y - 34, 'hero-map-token')
      .setDisplaySize(58, 58)
      .setDepth(25);

    this.startTokenIdleBob(startCoord.y - 34);

    // 4b. Chapter Transition Portals (CH. 1 <-> CH. 2 <-> CH. 3)
    if (chapterIndex === 0) {
      const ch2Unlocked =
        sharedRpgState.isStageCompleted('1-8') || sharedRpgState.isGodModeEnabled();
      this.createChapterPortal(468, 198, 'CH. 2', ch2Unlocked, 1);
    } else if (chapterIndex === 1) {
      this.createChapterPortal(92, 846, 'CH. 1', true, 0);
      const ch3Unlocked =
        sharedRpgState.isStageCompleted('2-8') || sharedRpgState.isGodModeEnabled();
      this.createChapterPortal(456, 134, 'CH. 3', ch3Unlocked, 2);
    } else if (chapterIndex === 2) {
      this.createChapterPortal(86, 868, 'CH. 2', true, 1);
    }

    // 4c. Chapter 3+ Dynamic Bonus Side-Nodes (alcove minigame / shop / quest)
    if (chapterIndex === 2) {
      this.renderChapter3BonusNodes();
    }

    // 5. Header chrome: Home button (left), Chapter title (center), logo-icon badge (right)
    this.createHeader(chapter.chapterNumber, chapter.name);

    // 6. Optional travel animation (fromStageIndex -> toStageIndex)
    const fromIdx = this.initData.fromStageIndex;
    const toIdx = this.initData.toStageIndex;
    if (
      fromIdx !== undefined &&
      toIdx !== undefined &&
      fromIdx !== toIdx &&
      this.activeNodeCoords[fromIdx] &&
      this.activeNodeCoords[toIdx]
    ) {
      audioSynth.setMusicTrack('transition');
      this.targetAutoStartStage = toIdx;
      this.runHeroTravelAnimation(fromIdx, toIdx, chapterIndex);
    } else {
      audioSynth.setMusicTrack('ambient');
    }

    // Expose inspection helper for debugging/verification
    (window as unknown as Record<string, unknown>).__worldMapDebug = {
      getState: () => ({
        chapterIndex,
        highestUnlocked,
        completedIds: sharedRpgState.getCompletedStageIds(),
        isTraveling: this.isTraveling,
        nodeCoords: this.activeNodeCoords,
      }),
    };

    // Part misty-fog smoothly if arriving via runMistTransition
    revealMistOnEnter(this);
  }

  /**
   * Renders unlocked Chapter 3 alcove bonus side-nodes (Glacier Hole Casting,
   * Sera's Hearth-Cart, Lost Lantern). If any unlocked node hasn't been revealed yet,
   * runs the Bonus Node Reveal Camera Sequence:
   *   1) Smoothly pan camera to the alcove node
   *   2) Glow & pulse the node softly
   *   3) Show a decorative dark-wood/burnished-gold notification popup
   *   4) On confirm, mark seen & pan smoothly back to the main path
   */
  private renderChapter3BonusNodes(): void {
    const newlyUnlocked: ChapterBonusNodeConfig[] = [];

    const ch3CompleteViaGodMode =
      sharedRpgState.isGodModeEnabled() && sharedRpgState.getGodModeChapterSliderValue() >= 3;

    for (const node of CHAPTER_3_BONUS_NODES) {
      const unlocked =
        sharedRpgState.isStageCompleted(node.unlockAfterStageId) || ch3CompleteViaGodMode;
      if (!unlocked) continue;

      const accent =
        node.kind === 'minigame'
          ? 0x6cb8ff
          : node.kind === 'shop'
            ? 0xf5a607
            : 0xc785ff;
      const badgeGlyph =
        node.kind === 'minigame' ? '❄' : node.kind === 'shop' ? '✦' : '✧';

      const nodeContainer = this.add.container(node.x, node.y).setDepth(18);
      const glow = this.add.graphics();
      glow.fillStyle(accent, 0.24);
      glow.fillCircle(0, 0, 34);
      glow.lineStyle(3, accent, 0.65);
      glow.strokeCircle(0, 0, 30);

      const disc = this.add.graphics();
      disc.fillStyle(THEME.woodDark, 0.96);
      disc.fillCircle(0, 0, 23);
      disc.lineStyle(2.6, THEME.goldBright, 1);
      disc.strokeCircle(0, 0, 23);

      const iconTxt = this.add
        .text(0, -1, badgeGlyph, {
          fontFamily: FONT_TITLE,
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#ffe082',
        })
        .setOrigin(0.5);

      const labelTxt = this.add
        .text(0, 32, node.title, {
          fontFamily: FONT_TITLE,
          fontSize: '11.5px',
          fontStyle: 'bold',
          color: THEME.parchment,
          stroke: '#06111c',
          strokeThickness: 4,
          align: 'center',
          wordWrap: { width: 112 },
        })
        .setOrigin(0.5, 0);

      nodeContainer.add([glow, disc, iconTxt, labelTxt]);

      this.tweens.add({
        targets: glow,
        alpha: { from: 0.45, to: 1 },
        scale: { from: 0.92, to: 1.18 },
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      const hit = this.add.zone(0, 0, 56, 56).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        if (this.previewOverlay || this.isTraveling) return;
        audioSynth.unlock();
        audioSynth.playSelect();
        this.openBonusNodePopup(node, false);
      });
      nodeContainer.add(hit);

      if (!sharedRpgState.hasSeenBonusNode(node.id)) {
        newlyUnlocked.push(node);
      }
    }

    if (newlyUnlocked.length > 0) {
      this.time.delayedCall(450, () => {
        this.playBonusNodeRevealSequence(newlyUnlocked, 0);
      });
    }
  }

  private playBonusNodeRevealSequence(
    queue: ChapterBonusNodeConfig[],
    idx: number
  ): void {
    const node = queue[idx];
    if (!node) {
      this.cameras.main.pan(GAME_WIDTH / 2, GAME_HEIGHT / 2, 540, 'Sine.easeInOut');
      this.cameras.main.zoomTo(1, 540, 'Sine.easeInOut');
      return;
    }

    const cam = this.cameras.main;
    const targetScrollX = Phaser.Math.Clamp(node.x - GAME_WIDTH / 2, -64, 64);
    const targetScrollY = Phaser.Math.Clamp(node.y - GAME_HEIGHT / 2, -64, 64);

    cam.pan(GAME_WIDTH / 2 + targetScrollX, GAME_HEIGHT / 2 + targetScrollY, 560, 'Sine.easeInOut');
    cam.zoomTo(1.12, 560, 'Sine.easeInOut');

    this.time.delayedCall(620, () => {
      audioSynth.playSpell('light');
      this.openBonusNodePopup(node, true, () => {
        const nextIdx = idx + 1;
        if (nextIdx < queue.length) {
          this.playBonusNodeRevealSequence(queue, nextIdx);
        } else {
          this.cameras.main.pan(GAME_WIDTH / 2, GAME_HEIGHT / 2, 540, 'Sine.easeInOut');
          this.cameras.main.zoomTo(1, 540, 'Sine.easeInOut');
        }
      });
    });
  }

  private openBonusNodePopup(
    node: ChapterBonusNodeConfig,
    fromReveal: boolean,
    onAfterClose?: () => void
  ): void {
    if (this.previewOverlay) return;

    // Anchor popup directly at the camera's world midpoint with inverse-zoom scaling
    // so Phaser pointer hit-testing stays 100% accurate even when panned & zoomed!
    const cam = this.cameras.main;
    const invZoom = 1 / Math.max(0.5, cam.zoom);
    const centerX = cam.midPoint.x;
    const centerY = cam.midPoint.y;

    const root = this.add.container(centerX, centerY).setDepth(140).setScale(invZoom);
    this.previewOverlay = root;

    const scrim = this.add
      .rectangle(0, 0, GAME_WIDTH * 1.6, GAME_HEIGHT * 1.6, 0x050e18, 0.56)
      .setInteractive({ useHandCursor: true });
    root.add(scrim);

    const cardW = 420;
    const cardH = 264;
    const card = this.add.container(0, 0).setScale(0.9).setAlpha(0);

    const bg = this.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.98);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);
    bg.lineStyle(3.2, THEME.goldBright, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);

    const eyebrow = this.add
      .text(0, -cardH / 2 + 34, fromReveal ? 'NEW BONUS ALCOVE UNLOCKED' : 'BONUS ACTIVITY', {
        fontFamily: FONT_TITLE,
        fontSize: '13.5px',
        fontStyle: 'bold',
        color: '#a8e6ff',
      })
      .setOrigin(0.5);

    const title = this.add
      .text(0, -cardH / 2 + 68, node.title, {
        fontFamily: FONT_TITLE,
        fontSize: '25px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5);
    applyGoldGradient(title, '#FFE082', '#D98A00', '#0B1F1A', 4);

    const desc = this.add
      .text(0, 2, node.subtitle, {
        fontFamily: FONT_BODY,
        fontSize: '19px',
        color: THEME.parchment,
        align: 'center',
        wordWrap: { width: cardW - 56 },
        lineSpacing: 5,
      })
      .setOrigin(0.5);

    let closed = false;
    const closeAndReturn = () => {
      if (closed) return;
      closed = true;
      audioSynth.playSelect();
      if (fromReveal) {
        sharedRpgState.markBonusNodeSeen(node.id);
      }
      root.destroy(true);
      this.time.delayedCall(20, () => {
        if (this.previewOverlay === root) {
          this.previewOverlay = undefined;
        }
      });
      if (onAfterClose) {
        onAfterClose();
      } else if (fromReveal) {
        this.cameras.main.pan(GAME_WIDTH / 2, GAME_HEIGHT / 2, 540, 'Sine.easeInOut');
        this.cameras.main.zoomTo(1, 540, 'Sine.easeInOut');
      }
    };

    const btnY = cardH / 2 - 42;
    const btnGfx = this.add.graphics();
    drawWildweaveButton(btnGfx, 0, btnY, 196, 48, 'primary', 14);
    const btnTxt = this.add
      .text(0, btnY, fromReveal ? 'Got It' : 'Close', {
        fontFamily: FONT_TITLE,
        fontSize: '18px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5);
    applyGoldGradient(btnTxt, '#FFE082', '#D98A00', '#0B1F1A', 3);

    const btnHit = this.add
      .rectangle(0, btnY, 196, 48, 0xffffff, 0)
      .setInteractive({ useHandCursor: true });
    btnHit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation();
      closeAndReturn();
    });

    // Tapping outside the card on the scrim also dismisses smoothly
    scrim.on('pointerdown', closeAndReturn);

    card.add([bg, eyebrow, title, desc, btnGfx, btnTxt, btnHit]);
    root.add(card);

    this.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 240,
      ease: 'Back.easeOut',
    });
  }

  private createChapterPortal(
    x: number,
    y: number,
    label: string,
    unlocked: boolean,
    targetChapterIndex: number
  ): void {
    const portal = this.add.container(x, y).setDepth(22);

    // Rich glowing aura behind the Wildweave crest portal
    const glow = this.add
      .image(0, 0, 'fx-orb')
      .setScale(unlocked ? 3.2 : 1.7)
      .setTint(targetChapterIndex === 1 ? 0xf5c84c : 0x28e082)
      .setAlpha(unlocked ? 0.62 : 0.18)
      .setBlendMode(Phaser.BlendModes.ADD);
    portal.add(glow);

    if (this.textures.exists('logo-crest')) {
      const crest = this.add
        .image(0, 0, 'logo-crest')
        .setDisplaySize(66, 66)
        .setAlpha(unlocked ? 0.98 : 0.36);
      if (!unlocked) crest.setTint(0x6e7874);
      portal.add(crest);

      if (unlocked) {
        this.tweens.add({
          targets: crest,
          angle: 360,
          duration: 28000,
          repeat: -1,
          ease: 'Linear',
        });
      }
    }

    // Compact glowing core or padlock at the center of the crest
    const core = this.add.graphics();
    if (unlocked) {
      core.fillStyle(targetChapterIndex === 1 ? 0xffe885 : 0x68f5ad, 0.92);
      core.fillCircle(0, 0, 8);
      core.fillStyle(0xffffff, 0.9);
      core.fillCircle(0, 0, 4);
    } else {
      core.fillStyle(0x160d07, 0.92);
      core.fillCircle(0, 0, 14);
      core.lineStyle(2.2, 0x8e9591, 0.95);
      core.strokeRoundedRect(-6, -1, 12, 10, 2);
      core.beginPath();
      core.arc(0, -1, 4.5, Math.PI, 0, false);
      core.strokePath();
    }
    portal.add(core);

    const tag = this.add
      .text(0, 44, label, {
        fontFamily: FONT_TITLE,
        fontSize: '12px',
        fontStyle: 'bold',
        color: unlocked ? THEME.goldText : '#8a9490',
        backgroundColor: '#160d07',
        padding: { left: 7, right: 7, top: 2, bottom: 2 },
      })
      .setOrigin(0.5);
    if (unlocked) applyGoldGradient(tag, '#FFE082', '#D98A00', '#0B1F1A', 2);
    portal.add(tag);

    if (unlocked) {
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.38, to: 0.85 },
        scale: { from: 2.7, to: 3.45 },
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      portal.setSize(74, 86).setInteractive({ useHandCursor: true });
      portal.on('pointerover', () => {
        this.tweens.add({ targets: portal, scale: 1.09, duration: 110 });
      });
      portal.on('pointerout', () => {
        this.tweens.add({ targets: portal, scale: 1, duration: 110 });
      });
      portal.on('pointerdown', () => {
        audioSynth.unlock();
        audioSynth.playSpell(targetChapterIndex === 1 ? 'light' : 'earth');
        sharedRpgState.setActiveChapter(targetChapterIndex);
        runMistTransition(this, 'WorldMapScene', { chapterIndex: targetChapterIndex });
      });
    } else {
      portal.setSize(74, 86).setInteractive({ useHandCursor: false });
      portal.on('pointerdown', () => {
        audioSynth.unlock();
        audioSynth.playInvalidSwap();
        this.tweens.add({
          targets: portal,
          x: x + 5,
          duration: 55,
          yoyo: true,
          repeat: 2,
          onComplete: () => portal.setX(x),
        });
      });
    }
  }

  private spawnAmbientFireflies(count: number, isCanopy = false): void {
    const tints = isCanopy
      ? [0xffe875, 0xffc83b, 0xfff3b8]
      : [0xffde70, 0x8ef5c0, 0xffc652];
    for (let i = 0; i < count; i++) {
      const x = Phaser.Math.Between(24, GAME_WIDTH - 24);
      const y = Phaser.Math.Between(40, GAME_HEIGHT - 40);
      const orb = this.add
        .image(x, y, 'fx-orb')
        .setScale(Phaser.Math.FloatBetween(0.2, 0.38))
        .setTint(tints[i % tints.length])
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.55)
        .setDepth(3);

      this.tweens.add({
        targets: orb,
        y: y - Phaser.Math.Between(16, 36),
        alpha: { from: 0.25, to: 0.85 },
        duration: Phaser.Math.Between(1800, 3200),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private drawDottedGoldenPath(chapterIndex: number): void {
    const g = this.add.graphics().setDepth(4);
    const highestUnlocked = sharedRpgState.getHighestUnlockedStageIndex(chapterIndex);

    for (let i = 0; i < this.activeNodeCoords.length - 1; i++) {
      const a = this.activeNodeCoords[i];
      const b = this.activeNodeCoords[i + 1];
      const segmentUnlocked = i < highestUnlocked;

      const dotCount = 7;
      for (let d = 1; d < dotCount; d++) {
        const t = d / dotCount;
        const px = Phaser.Math.Linear(a.x, b.x, t);
        const py = Phaser.Math.Linear(a.y, b.y, t);
        if (segmentUnlocked) {
          g.fillStyle(0xf4c753, 0.32);
          g.fillCircle(px, py, 7);
          g.fillStyle(0xffe999, 0.92);
          g.fillCircle(px, py, 3.6);
        } else {
          g.fillStyle(0x6e6450, 0.45);
          g.fillCircle(px, py, 3.2);
        }
      }
    }
  }

  private createStageNode(
    stageId: string,
    chapterNumber: number,
    stageNumber: number,
    coord: NodeCoord,
    stageIdx: number,
    unlocked: boolean,
    completed: boolean,
    isCurrent: boolean,
    chapterIndex: number
  ): void {
    const radius = coord.isBoss ? 31 : coord.isNarrative ? 25 : 23;
    const node = this.add.container(coord.x, coord.y).setDepth(10 + stageIdx);

    // Pulsing golden ring for the current unlocked frontier node
    if (isCurrent || (coord.isBoss && unlocked && !completed)) {
      const pulseRing = this.add.graphics();
      pulseRing.lineStyle(3.5, THEME.goldBright, 0.9);
      pulseRing.strokeCircle(0, 0, radius + 9);
      node.add(pulseRing);
      this.tweens.add({
        targets: pulseRing,
        scale: { from: 0.94, to: 1.18 },
        alpha: { from: 0.95, to: 0.2 },
        duration: 1150,
        repeat: -1,
        ease: 'Sine.easeOut',
      });
    }

    // Soft outer halo for completed healed stages
    if (completed) {
      const halo = this.add
        .image(0, 0, 'fx-orb')
        .setScale(coord.isBoss ? 2.5 : 2.0)
        .setTint(0x28e082)
        .setAlpha(0.32)
        .setBlendMode(Phaser.BlendModes.ADD);
      node.add(halo);
    }

    // Medallion base
    const base = this.add.graphics();
    // Drop shadow
    base.fillStyle(0x050d0a, 0.7);
    base.fillCircle(0, 4, radius + 2);

    if (!unlocked) {
      base.fillStyle(0x232422, 0.96);
      base.fillCircle(0, 0, radius);
      base.lineStyle(3, 0x565a57, 0.9);
      base.strokeCircle(0, 0, radius);
    } else if (completed) {
      base.fillStyle(0x0c4a31, 0.98);
      base.fillCircle(0, 0, radius);
      base.lineStyle(3.5, THEME.goldBright, 1);
      base.strokeCircle(0, 0, radius);
    } else if (coord.isBoss) {
      base.fillStyle(0x471722, 0.98);
      base.fillCircle(0, 0, radius);
      base.lineStyle(4, THEME.goldBright, 1);
      base.strokeCircle(0, 0, radius);
    } else if (coord.isNarrative) {
      base.fillStyle(0x4f3518, 0.98);
      base.fillCircle(0, 0, radius);
      base.lineStyle(3.5, THEME.goldBright, 1);
      base.strokeCircle(0, 0, radius);
    } else {
      base.fillStyle(0x2b1d12, 0.98);
      base.fillCircle(0, 0, radius);
      base.lineStyle(3.5, THEME.goldBright, 1);
      base.strokeCircle(0, 0, radius);
    }
    node.add(base);

    // Center glyph: Lock / Narrative scroll / Boss crown / Stage number
    if (!unlocked) {
      const lock = this.add.graphics();
      lock.lineStyle(2.5, 0x8e9591, 1);
      lock.strokeRoundedRect(-6, -1, 12, 10, 2);
      lock.beginPath();
      lock.arc(0, -1, 4.5, Math.PI, 0, false);
      lock.strokePath();
      node.add(lock);
    } else if (coord.isNarrative) {
      // Parchment scroll glyph for Story Stage 1-4
      const scroll = this.add.graphics();
      scroll.fillStyle(0xf7ebd2, 1);
      scroll.fillRoundedRect(-9, -11, 18, 22, 4);
      scroll.lineStyle(2, 0x5c3c18, 1);
      scroll.strokeRoundedRect(-9, -11, 18, 22, 4);
      scroll.lineStyle(1.6, 0x7d5514, 0.9);
      scroll.lineBetween(-5, -5, 5, -5);
      scroll.lineBetween(-5, 0, 5, 0);
      scroll.lineBetween(-5, 5, 3, 5);
      node.add(scroll);
    } else if (coord.isBoss) {
      const bossLabel = this.add
        .text(0, -1, `${chapterNumber}-${stageNumber}`, {
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#fff3c4',
          stroke: '#160b06',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      node.add(bossLabel);

      // Tiny crown crest above boss label
      const tag = this.add
        .text(0, radius + 14, 'BOSS', {
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#ffd978',
          backgroundColor: '#2a1116',
          padding: { left: 6, right: 6, top: 2, bottom: 2 },
        })
        .setOrigin(0.5);
      node.add(tag);
    } else {
      const numTxt = this.add
        .text(0, 0, `${chapterNumber}-${stageNumber}`, {
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: unlocked ? '#fff5d6' : '#8e9591',
          stroke: '#120a05',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      node.add(numTxt);
    }

    // Small emerald checkmark badge on completed nodes
    if (completed) {
      const ckBg = this.add.graphics();
      ckBg.fillStyle(0x0fc26c, 1);
      ckBg.fillCircle(radius * 0.72, -radius * 0.72, 10);
      ckBg.lineStyle(2, 0x072617, 1);
      ckBg.strokeCircle(radius * 0.72, -radius * 0.72, 10);
      const ck = this.add
        .text(radius * 0.72, -radius * 0.72, '✓', {
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#062114',
        })
        .setOrigin(0.5);
      node.add([ckBg, ck]);
    }

    // Stage subtitle pill below node for Story (1-4) and Start (1-1)
    if (coord.isNarrative) {
      const pill = this.add
        .text(0, radius + 13, 'STORY', {
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: THEME.goldText,
          backgroundColor: '#26180d',
          padding: { left: 6, right: 6, top: 2, bottom: 2 },
        })
        .setOrigin(0.5);
      node.add(pill);
    }

    if (unlocked) {
      node.setSize(radius * 2 + 12, radius * 2 + 12);
      node.setInteractive({ useHandCursor: true });

      node.on('pointerover', () => {
        if (!this.isTraveling) {
          this.tweens.add({ targets: node, scale: 1.1, duration: 100 });
        }
      });
      node.on('pointerout', () => {
        if (!this.isTraveling) {
          this.tweens.add({ targets: node, scale: 1, duration: 100 });
        }
      });
      node.on('pointerdown', () => {
        audioSynth.unlock();
        if (this.isTraveling) {
          this.skipTravelToTarget(chapterIndex);
          return;
        }
        audioSynth.playSelect();
        this.openStagePreview(chapterIndex, stageIdx);
      });
    } else {
      node.setSize(radius * 2, radius * 2);
      node.setInteractive({ useHandCursor: false });
      node.on('pointerdown', () => {
        audioSynth.unlock();
        audioSynth.playInvalidSwap();
        this.tweens.add({
          targets: node,
          x: coord.x + 5,
          duration: 55,
          yoyo: true,
          repeat: 2,
          onComplete: () => node.setX(coord.x),
        });
      });
    }

    // Store stageId reference minimally
    node.setData('stageId', stageId);
  }

  private createHeader(chapterNumber: number, chapterName: string): void {
    // Prominent top-left Home button (Wildweave dark-wood/gold styling)
    const homeX = 62;
    const homeY = 39;
    const homeW = 98;
    const homeH = 42;
    const homeBg = this.add.graphics().setDepth(30);
    drawWildweaveButton(homeBg, homeX, homeY, homeW, homeH, 'wood', 13);

    const homeTxt = this.add
      .text(homeX, homeY, '‹ HOME', {
        fontFamily: FONT_TITLE,
        fontSize: '15px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5)
      .setDepth(31);
    applyGoldGradient(homeTxt, '#FFE082', '#D98A00', '#0B1F1A', 3);

    const homeHit = this.add
      .zone(homeX, homeY, homeW + 10, homeH + 10)
      .setInteractive({ useHandCursor: true })
      .setDepth(32);

    homeHit.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      runMistTransition(this, 'HomeScene');
    });

    // Centered Chapter ribbon pill
    const pillBg = this.add.graphics().setDepth(28);
    pillBg.fillStyle(THEME.woodDark, 0.9);
    pillBg.fillRoundedRect(GAME_WIDTH / 2 - 140, 18, 280, 42, 14);
    pillBg.lineStyle(2, THEME.goldMid, 0.95);
    pillBg.strokeRoundedRect(GAME_WIDTH / 2 - 140, 18, 280, 42, 14);

    this.add
      .text(GAME_WIDTH / 2, 29, `CHAPTER ${chapterNumber}`, {
        fontFamily: FONT_TITLE,
        fontSize: '12px',
        fontStyle: 'bold',
        color: THEME.parchmentMuted,
        letterSpacing: 2,
      })
      .setOrigin(0.5)
      .setDepth(29);

    const chapterTxt = this.add
      .text(GAME_WIDTH / 2, 47, chapterName, {
        fontFamily: FONT_DECORATIVE,
        fontSize: '16.5px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5)
      .setDepth(29);
    applyGoldGradient(chapterTxt, '#FFE082', '#D98A00', '#0B1F1A', 3);

    // Top-right Wildweave monogram icon badge
    if (this.textures.exists('logo-icon')) {
      this.add.image(GAME_WIDTH - 36, 38, 'logo-icon').setDisplaySize(40, 40).setDepth(30);
    }
  }

  private startTokenIdleBob(baseY: number): void {
    if (!this.heroToken) return;
    this.idleBobTween?.stop();
    this.idleBobTween = this.tweens.add({
      targets: this.heroToken,
      y: baseY - 6,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private runHeroTravelAnimation(
    fromIdx: number,
    toIdx: number,
    chapterIndex: number
  ): void {
    if (!this.heroToken) return;
    this.isTraveling = true;
    this.idleBobTween?.stop();

    const from = this.activeNodeCoords[fromIdx];
    const to = this.activeNodeCoords[toIdx];
    const startY = from.y - 34;
    const endY = to.y - 34;
    const ctrlX = (from.x + to.x) / 2 + (from.x < to.x ? 44 : -44);
    const ctrlY = (startY + endY) / 2 - 24;

    this.heroToken.setPosition(from.x, startY);

    // Allow tapping anywhere to skip the travel animation immediately
    const skipZone = this.add
      .zone(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT)
      .setDepth(28)
      .setInteractive({ useHandCursor: true });

    skipZone.once('pointerdown', () => {
      skipZone.destroy();
      this.skipTravelToTarget(chapterIndex);
    });

    // Trailing golden sparkle particles while walking
    this.sparkleEvent = this.time.addEvent({
      delay: 75,
      loop: true,
      callback: () => {
        if (!this.heroToken) return;
        const sp = this.add
          .image(
            this.heroToken.x + Phaser.Math.Between(-8, 8),
            this.heroToken.y + 18 + Phaser.Math.Between(-6, 6),
            'fx-spark'
          )
          .setScale(Phaser.Math.FloatBetween(0.28, 0.55))
          .setTint(0xffe178)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(24);
        this.tweens.add({
          targets: sp,
          alpha: 0,
          scale: 0.08,
          y: sp.y + 14,
          duration: 420,
          onComplete: () => sp.destroy(),
        });
      },
    });

    const state = { t: 0 };
    this.travelTween = this.tweens.add({
      targets: state,
      t: 1,
      duration: 2100,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (!this.heroToken) return;
        const u = 1 - state.t;
        const x = u * u * from.x + 2 * u * state.t * ctrlX + state.t * state.t * to.x;
        const baseY = u * u * startY + 2 * u * state.t * ctrlY + state.t * state.t * endY;
        const bounce = Math.abs(Math.sin(state.t * Math.PI * 3)) * 12;
        this.heroToken.setPosition(x, baseY - bounce);
      },
      onComplete: () => {
        skipZone.destroy();
        this.sparkleEvent?.remove();
        this.isTraveling = false;
        this.heroToken?.setPosition(to.x, endY);
        audioSynth.playSpell('light');

        // Brief arrival pulse ring on the newly reached node
        const ring = this.add
          .image(to.x, to.y, 'fx-ring')
          .setScale(0.45)
          .setTint(0xffe07a)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(23);
        this.tweens.add({
          targets: ring,
          scale: 1.55,
          alpha: 0,
          duration: 920,
          ease: 'Quad.easeOut',
          onComplete: () => ring.destroy(),
        });

        this.startTokenIdleBob(endY);

        // Always open the Stage Preview Popup instead of auto-entering combat
        this.travelTimer = this.time.delayedCall(260, () => {
          this.openStagePreview(chapterIndex, toIdx);
        });
      },
    });
  }

  private skipTravelToTarget(chapterIndex: number): void {
    this.travelTween?.stop();
    this.travelTimer?.remove();
    this.sparkleEvent?.remove();
    this.isTraveling = false;
    const toCoord = this.activeNodeCoords[this.targetAutoStartStage];
    if (toCoord && this.heroToken) {
      const endY = toCoord.y - 34;
      this.heroToken.setPosition(toCoord.x, endY);
      this.startTokenIdleBob(endY);
    }
    this.openStagePreview(chapterIndex, this.targetAutoStartStage);
  }

  private closeStagePreview(): void {
    if (!this.previewOverlay) return;
    const overlay = this.previewOverlay;
    this.previewOverlay = undefined;
    this.tweens.add({
      targets: overlay,
      alpha: 0,
      duration: 160,
      ease: 'Quad.easeOut',
      onComplete: () => overlay.destroy(true),
    });
  }

  private openStagePreview(chapterIndex: number, stageIdx: number): void {
    if (this.previewOverlay) {
      this.previewOverlay.destroy(true);
      this.previewOverlay = undefined;
    }

    const chapter = sharedRpgState.getCurrentChapter();
    const stage = chapter.stages[stageIdx];
    if (!stage) return;

    const root = this.add.container(0, 0).setDepth(120);
    this.previewOverlay = root;

    // Dismiss scrim
    const scrim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.72)
      .setInteractive({ useHandCursor: true });
    scrim.on('pointerdown', () => {
      audioSynth.playSelect();
      this.closeStagePreview();
    });
    root.add(scrim);

    const isNarrative = stage.type === 'narrative';
    const isBoss = Boolean(stage.isBoss);
    const cardW = 446;
    const cardH = isNarrative ? 330 : isBoss ? 440 : 418;
    const card = this.add.container(GAME_WIDTH / 2, isBoss ? GAME_HEIGHT / 2 + 16 : GAME_HEIGHT / 2).setScale(0.88).setAlpha(0);

    const bg = this.add.graphics();
    bg.fillStyle(0x040b09, 0.75);
    bg.fillRoundedRect(-cardW / 2 - 2, -cardH / 2 + 6, cardW + 4, cardH + 2, 24);
    bg.fillStyle(THEME.woodDark, 0.98);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    bg.fillStyle(THEME.bgDeep, 0.92);
    bg.fillRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 16);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    bg.lineStyle(1.2, THEME.goldMid, 0.55);
    bg.strokeRoundedRect(-cardW / 2 + 5, -cardH / 2 + 5, cardW - 10, cardH - 10, 18);

    // Block clicks inside card from dismissing scrim
    const blocker = this.add.zone(0, 0, cardW, cardH).setInteractive();
    card.add([bg, blocker]);

    // Pre-battle Boss Crest medallion overlapping the top border (matching the victory W trophy spot!)
    if (isBoss) {
      const crest = this.add.container(0, -cardH / 2 - 4).setScale(0.4);
      const glowOrb = this.add
        .image(0, 0, 'fx-orb')
        .setScale(2.7)
        .setTint(0xc77dff)
        .setAlpha(0.75)
        .setBlendMode(Phaser.BlendModes.ADD);

      const medal = this.add.graphics();
      medal.fillStyle(0x06120e, 0.88);
      medal.fillCircle(0, 4, 48);
      medal.fillStyle(0x301424, 1);
      medal.fillCircle(0, 0, 46);
      medal.fillStyle(0x160b1c, 0.96);
      medal.fillCircle(0, 0, 40);
      medal.lineStyle(4, THEME.goldBright, 1);
      medal.strokeCircle(0, 0, 46);
      medal.lineStyle(1.5, 0xfff3c4, 0.72);
      medal.strokeCircle(0, 0, 40);

      // Ornate painted-style horned guardian / monster-head boss emblem with burnished-gold outline
      const head = this.add.graphics();
      head.lineStyle(2.8, THEME.goldBright, 1);

      // Sweeping curved dark-gold horns
      head.fillStyle(0xd99b26, 1);
      // Left horn
      head.beginPath();
      head.moveTo(-14, -8);
      head.lineTo(-28, -22);
      head.lineTo(-24, -4);
      head.lineTo(-16, 4);
      head.closePath();
      head.fillPath();
      head.strokePath();
      // Right horn
      head.beginPath();
      head.moveTo(14, -8);
      head.lineTo(28, -22);
      head.lineTo(24, -4);
      head.lineTo(16, 4);
      head.closePath();
      head.fillPath();
      head.strokePath();

      // Thorny brow spikes
      head.fillStyle(0x0fc26c, 1);
      head.fillTriangle(-6, -15, 0, -27, 6, -15);
      head.strokeTriangle(-6, -15, 0, -27, 6, -15);

      // Sculpted angular obsidian-bronze monster head / jaw silhouette
      head.fillStyle(0x2b1b15, 1);
      head.beginPath();
      head.moveTo(0, -18);
      head.lineTo(18, -10);
      head.lineTo(20, 6);
      head.lineTo(10, 22);
      head.lineTo(0, 26);
      head.lineTo(-10, 22);
      head.lineTo(-20, 6);
      head.lineTo(-18, -10);
      head.closePath();
      head.fillPath();
      head.strokePath();

      // Burnished-gold cheek & brow trim
      head.lineStyle(2, 0xf4c753, 0.9);
      head.beginPath();
      head.moveTo(-16, -6);
      head.lineTo(-6, -1);
      head.lineTo(0, -6);
      head.lineTo(6, -1);
      head.lineTo(16, -6);
      head.strokePath();

      // Fierce glowing narrowed monster eyes (amethyst-emerald fire!)
      head.fillStyle(0xc77dff, 1);
      head.fillTriangle(-14, 1, -4, 4, -10, 9);
      head.fillTriangle(14, 1, 4, 4, 10, 9);
      head.fillStyle(0xeafff5, 1);
      head.fillCircle(-9, 4, 1.8);
      head.fillCircle(9, 4, 1.8);

      // Glowing emerald brow gem & jaw fangs
      head.fillStyle(0x68f5ad, 1);
      head.fillTriangle(0, -14, 4, -8, 0, -2);
      head.fillTriangle(0, -14, -4, -8, 0, -2);

      head.fillStyle(0xf4c753, 1);
      head.fillTriangle(-8, 17, -4, 22, -2, 16);
      head.fillTriangle(8, 17, 4, 22, 2, 16);

      crest.add([glowOrb, medal, head]);
      card.add(crest);

      this.tweens.add({
        targets: crest,
        scale: 1,
        delay: 80,
        duration: 420,
        ease: 'Back.easeOut',
      });
      this.tweens.add({
        targets: glowOrb,
        alpha: { from: 0.45, to: 0.88 },
        scale: { from: 2.35, to: 2.95 },
        duration: 1450,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Header: Stage label & title
    const completed = sharedRpgState.isStageCompleted(stage.id);
    const stageTag = isBoss
      ? `STAGE ${stage.id} · BOSS`
      : completed
        ? `STAGE ${stage.id} · HEALED`
        : `STAGE ${stage.id}`;
    const tagTxt = this.add
      .text(0, -cardH / 2 + (isBoss ? 56 : 34), stageTag, {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        fontStyle: 'bold',
        color: isBoss ? '#ffd166' : completed ? '#7ef5ba' : THEME.goldText,
        letterSpacing: 2,
      })
      .setOrigin(0.5);
    applyGoldGradient(tagTxt, '#FFE082', '#D98A00', '#0B1F1A', 3);

    const titleTxt = this.add
      .text(0, -cardH / 2 + (isBoss ? 88 : 68), stage.title, {
        fontFamily: FONT_SUBTITLE,
        fontSize: '31px',
        fontStyle: 'bold',
        color: THEME.parchment,
        stroke: '#0B1F1A',
        strokeThickness: 4,
        align: 'center',
        wordWrap: { width: cardW - 44 },
      })
      .setOrigin(0.5);
    card.add([tagTxt, titleTxt]);

    if (isNarrative) {
      // Pure narrative story stage preview
      const badgeW = 160;
      const badgeH = 34;
      const badgeG = this.add.graphics();
      badgeG.fillStyle(0x4f3518, 0.96);
      badgeG.fillRoundedRect(-badgeW / 2, -26, badgeW, badgeH, 11);
      badgeG.lineStyle(2, THEME.goldBright, 0.95);
      badgeG.strokeRoundedRect(-badgeW / 2, -26, badgeW, badgeH, 11);

      const badgeTxt = this.add
        .text(0, -9, 'STORY SCENE', {
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: THEME.goldText,
          letterSpacing: 1.4,
        })
        .setOrigin(0.5);

      const desc = this.add
        .text(0, 34, 'Pause beneath the ancient arch and witness\nthe next chapter of Veyra unfold.', {
          fontFamily: FONT_BODY,
          fontSize: '19px',
          color: THEME.parchment,
          align: 'center',
          lineSpacing: 5,
        })
        .setOrigin(0.5);

      card.add([badgeG, badgeTxt, desc]);
    } else if (stage.encounter) {
      const enc = stage.encounter;
      const freeKey = this.textures.exists(`${enc.portraitKey}-free`)
        ? `${enc.portraitKey}-free`
        : enc.portraitKey;

      // Subtle glowing halo behind guardian portrait (data-driven from primaryElement)
      const primaryEl: ElementType = enc.primaryElement ?? 'water';
      const primaryMeta = ELEMENT_META[primaryEl];
      const halo = this.add
        .image(0, -56, 'fx-orb')
        .setScale(3.1)
        .setTint(primaryMeta.glowNum)
        .setAlpha(0.32)
        .setBlendMode(Phaser.BlendModes.ADD);

      const portrait = this.add.image(0, -56, freeKey).setDisplaySize(124, 124);
      portrait.setFlipX(Boolean(enc.flipX));
      if (enc.tint !== undefined) portrait.setTint(enc.tint);

      const encName = this.add
        .text(0, 14, enc.name, {
          fontFamily: FONT_DECORATIVE,
          fontSize: '19px',
          fontStyle: 'bold',
          color: THEME.goldText,
          stroke: '#0B1F1A',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      applyGoldGradient(encName, '#FFE082', '#D98A00', '#0B1F1A', 4);

      // Elemental type badge (data-driven from primaryElement)
      const typeLabel =
        enc.objectives.length > 1
          ? enc.objectives
              .filter((o) => o.element !== 'glare' && o.element !== 'lantern')
              .map((o) => ELEMENT_META[o.element as ElementType].label)
              .slice(0, 2)
              .join(' / ') || primaryMeta.label
          : primaryMeta.label;
      const typeW = 166;
      const typeG = this.add.graphics();
      typeG.fillStyle(primaryMeta.darkNum, 0.94);
      typeG.fillRoundedRect(-typeW / 2, 34, typeW, 28, 10);
      typeG.lineStyle(2, primaryMeta.colorNum, 1);
      typeG.strokeRoundedRect(-typeW / 2, 34, typeW, 28, 10);
      const typeIcon = this.add
        .image(-typeW / 2 + 20, 48, primaryMeta.textureKey)
        .setDisplaySize(18, 18);
      const typeTxt = this.add
        .text(6, 48, `Type: ${typeLabel}`, {
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          fontSize: '14.5px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);

      card.add([halo, portrait, encName, typeG, typeIcon, typeTxt]);

      // Objective / weakness icon pills
      const objCount = enc.objectives.length;
      const pillW = 168;
      const pillGap = 14;
      const totalObjW = objCount * pillW + (objCount - 1) * pillGap;
      const objStartX = -totalObjW / 2;
      const objY = 78;

      enc.objectives.forEach((obj, idx) => {
        const key: ObjectiveKey = obj.element;
        const isGlare = key === 'glare';
        const isLantern = key === 'lantern';
        const colorNum = isGlare
          ? 0xf5c84c
          : isLantern
            ? 0xffb347
            : ELEMENT_META[key].colorNum;
        const darkNum = isGlare
          ? 0x4d3408
          : isLantern
            ? 0x4d2a08
            : ELEMENT_META[key].darkNum;
        const texKey = isGlare
          ? 'sun-glare-tile'
          : isLantern
            ? this.textures.exists('lantern-tile')
              ? 'lantern-tile'
              : 'el-light'
            : ELEMENT_META[key].textureKey;
        const label = isGlare ? 'Glare' : isLantern ? 'Lantern' : ELEMENT_META[key].label;
        const px = objStartX + idx * (pillW + pillGap);
        const pill = this.add.graphics();
        pill.fillStyle(darkNum, 0.92);
        pill.fillRoundedRect(px, objY, pillW, 38, 11);
        pill.lineStyle(2, colorNum, 1);
        pill.strokeRoundedRect(px, objY, pillW, 38, 11);

        const ic = this.add.image(px + 24, objY + 19, texKey).setDisplaySize(24, 24);
        const tx = this.add
          .text(px + 44, objY + 19, `${label} ×${obj.target}`, {
            fontFamily: '"Segoe UI", system-ui, sans-serif',
            fontSize: '16px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0, 0.5);
        card.add([pill, ic, tx]);
      });
    }

    // Enter & Back buttons
    const btnY = cardH / 2 - 48;
    const enterW = 196;
    const backW = 144;
    const btnH = 50;

    const backBtn = this.makePreviewButton(-96, btnY, backW, btnH, 'Back', 'wood', () => {
      audioSynth.playSelect();
      this.closeStagePreview();
    });

    const enterBtn = this.makePreviewButton(86, btnY, enterW, btnH, 'Enter', 'primary', () => {
      audioSynth.playSelect();
      this.closeStagePreview();
      sharedRpgState.loadStage(chapterIndex, stageIdx, true);
      runMistTransition(this, 'GameScene', {
        rpgState: sharedRpgState,
        chapterIndex,
        stageIndex: stageIdx,
      });
    });

    card.add([backBtn, enterBtn]);
    root.add(card);

    this.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 240,
      ease: 'Back.easeOut',
    });
  }

  private makePreviewButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    variant: 'primary' | 'wood',
    onClick: () => void
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    drawWildweaveButton(g, 0, 0, w, h, variant, 14);
    const txt = this.add
      .text(0, 0, label.toUpperCase(), {
        fontFamily: FONT_TITLE,
        fontSize: variant === 'primary' ? '19px' : '16px',
        fontStyle: 'bold',
        color: '#fff8e1',
        stroke: '#0B1F1A',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    applyGoldGradient(txt, '#FFF2B2', '#E5A122', '#0B1F1A', 4);
    c.add([g, txt]);
    c.setSize(w, h);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', onClick);
    return c;
  }
}
