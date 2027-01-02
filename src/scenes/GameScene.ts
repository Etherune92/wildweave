import Phaser from 'phaser';
import {
  playComboStreakCalloutFX,
  spawnParticleBurst,
} from '../ui/BoardEffects';
import {
  openObjectiveHelpModalUI,
  showRoundStartTipCardUI,
} from '../ui/CombatModals';
import {
  BOARD_INNER_SIZE,
  BOARD_LEFT,
  BOARD_OUTER_SIZE,
  BOARD_TOP,
  GAME_HEIGHT,
  GAME_WIDTH,
  LAYOUT,
  THEME,
} from '../config';
import {
  ChapterStageConfig,
  ELEMENTS,
  ELEMENT_META,
  ElementType,
  GridPos,
  MatchGroup,
  ObjectiveKey,
  ObjectiveTileImpact,
  SpecialTriggerEvent,
  SpellConfig,
  SpellId,
  SwapContext,
  TileData,
} from '../types';
import { MatchBoard } from '../game/MatchBoard';
import { RESOURCE_MAP, RpgState, WEAPON_CATALOG, sharedRpgState } from '../game/RpgState';
import { audioSynth } from '../game/AudioSynth';
import { DialogueModal } from '../ui/DialogueModal';
import { UnlockPopupItem, showUnlockPopup } from '../ui/UnlockModal';
import { drawWildweaveButton } from '../ui/WildweaveButton';
import { revealMistOnEnter, runMistTransition, isMistTransitionPending } from '../ui/MistTransition';
import {
  FONT_BODY,
  FONT_DECORATIVE,
  FONT_SUBTITLE,
  FONT_TITLE,
  applyGoldGradient,
} from '../ui/WildweaveText';

interface GameSceneInitData {
  rpgState?: RpgState;
  chapterIndex?: number;
  stageIndex?: number;
}

type MoveMood = 'good' | 'bad' | 'neutral';

interface ObjectiveBadgeUI {
  element: ObjectiveKey;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  fill: Phaser.GameObjects.Graphics;
  labelText: Phaser.GameObjects.Text;
  countText: Phaser.GameObjects.Text;
  width: number;
  height: number;
}

interface SpellButtonUI {
  spell: SpellConfig;
  container: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Graphics;
  frame: Phaser.GameObjects.Graphics;
  chargeFill: Phaser.GameObjects.Graphics;
  costText: Phaser.GameObjects.Text;
  lockOverlay: Phaser.GameObjects.Container;
  lockLevelText: Phaser.GameObjects.Text;
  cooldownOverlay: Phaser.GameObjects.Container;
  cooldownRingGfx: Phaser.GameObjects.Graphics;
  cooldownNumberText: Phaser.GameObjects.Text;
  lastCooldown: number;
  readyTween?: Phaser.Tweens.Tween;
  wasReady: boolean;
  width: number;
  height: number;
}

interface AmbientFirefly {
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
  speedY: number;
  phase: number;
}

/**
 * Main playable Chapter Stage & Match-3 RPG Combat Scene.
 *
 * Supports:
 *   - Data-driven Chapter/Stage flow (`combat` stages AND pure `narrative` stages like 1-4)
 *   - Stylized RPG DialogueModal for Opening (1-1), Mid-Chapter (1-4), and Ending (1-8) story beats
 *   - 5 High-Contrast Elemental Symbols (Fire, Water, Earth, Spirit, Light)
 *   - Large, box-free living Forest Spirit centered at the top watching the board & reacting
 *   - Auto-firing 2x2 square / Match-4 directional Magic Missiles & Match-5+ Magic Warp Bombs
 *   - Hero HP & Shield, 5 Elemental Mana gauges, and 3 Equipped Spells below the board
 */
export class GameScene extends Phaser.Scene {
  private board!: MatchBoard;
  private rpgState!: RpgState;
  private currentStage!: ChapterStageConfig;
  private isNarrativeStage = false;

  // Board tile visuals tracked by TileData.id
  private tileContainers = new Map<number, Phaser.GameObjects.Container>();
  private boardLayer!: Phaser.GameObjects.Container;
  private selectionRing!: Phaser.GameObjects.Graphics;

  // Input state (unified tap-to-swap and drag-to-swap)
  private selectedPos: GridPos | null = null;
  private dragOriginPos: GridPos | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragConsumed = false;
  private tappedAlreadySelected = false;
  private isBusy = false;
  private overlayActive = false;
  private activeDialogue?: DialogueModal;

  // Objective badge vine/glare freeze overlays (Phase 2 bosses)
  private badgeVineOverlays = new Map<ObjectiveKey, Phaser.GameObjects.Container>();

  // Top centered box-free living enemy rig & watching state
  private enemyRig?: Phaser.GameObjects.Container;
  private enemyAura?: Phaser.GameObjects.Image;
  private enemyPortrait?: Phaser.GameObjects.Image;
  private bossRuneOverlay?: Phaser.GameObjects.Graphics;
  private enemyReactionContainer?: Phaser.GameObjects.Container;
  private enemyReactionBg?: Phaser.GameObjects.Graphics;
  private enemyReactionText?: Phaser.GameObjects.Text;
  private readonly enemyBaseX = GAME_WIDTH / 2;
  private enemyBaseY = 86;
  private enemyBaseScale = 1;
  private watchTargetNorm = 0;
  private watchCurrentNorm = 0;
  private watchLeanTarget = 0;
  private watchLeanCurrent = 0;
  private lastBoardInteractionAt = 0;
  private enemyAnimOverride = false;
  private lastEnemyReaction = 'none';

  // Top HUD bars & flanking cards
  private enemyHpBarFill!: Phaser.GameObjects.Graphics;
  private enemyHpFlash!: Phaser.GameObjects.Rectangle;
  private enemyHpText!: Phaser.GameObjects.Text;
  private enemyIntentBg!: Phaser.GameObjects.Graphics;
  private enemyIntentTopText!: Phaser.GameObjects.Text;
  private enemyIntentSubText!: Phaser.GameObjects.Text;
  private enemyHpTargetX = GAME_WIDTH / 2;
  private enemyHpTargetY = 205;
  private displayedEnemyHpPct = 1;
  private objectiveBadges: ObjectiveBadgeUI[] = [];
  private muteBtnText!: Phaser.GameObjects.Text;

  // Bottom hero UI refs & animated Hero portrait + wand rig
  private heroPanelGroup!: Phaser.GameObjects.Container;
  private heroRig!: Phaser.GameObjects.Container;
  private heroPortrait!: Phaser.GameObjects.Image;
  private heroPortraitBaseScale = 1;
  private heroWand!: Phaser.GameObjects.Container;
  private heroWandGlow!: Phaser.GameObjects.Image;
  private heroBaseX = 0;
  private heroBaseY = 0;
  private heroCastOverride = false;
  private pauseOverlay?: Phaser.GameObjects.Container;
  private isAutoPaused = false;
  private enemyInfoOverlay?: Phaser.GameObjects.Container;
  private heroInfoOverlay?: Phaser.GameObjects.Container;
  private leaveOverlay?: Phaser.GameObjects.Container;
  private heroShieldAura!: Phaser.GameObjects.Graphics;
  private heroHpFill!: Phaser.GameObjects.Graphics;
  private heroHpText!: Phaser.GameObjects.Text;
  private heroShieldFill!: Phaser.GameObjects.Graphics;
  private heroShieldText!: Phaser.GameObjects.Text;
  private spellButtons = new Map<SpellId, SpellButtonUI>();

  // Ambient fireflies & overlays
  private fireflies: AmbientFirefly[] = [];
  private overlayContainer?: Phaser.GameObjects.Container;
  private bannerText?: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'GameScene' });
  }

  public init(data?: GameSceneInitData): void {
    this.rpgState = data?.rpgState ?? sharedRpgState;
    if (data?.chapterIndex !== undefined || data?.stageIndex !== undefined) {
      this.rpgState.loadStage(
        data.chapterIndex ?? this.rpgState.chapterIndex,
        data.stageIndex ?? this.rpgState.stageIndex,
        false
      );
    }

    this.currentStage = this.rpgState.getCurrentStage();
    this.isNarrativeStage = this.currentStage.type === 'narrative';

    this.board = new MatchBoard(LAYOUT.gridRows, LAYOUT.gridCols);
    // Chapter 3 exclusive iced element: exclude from natural initial spawns & refills!
    const initEnc = this.currentStage.encounter;
    if (initEnc?.icedObjectiveElement) {
      this.board.setExcludedElements([initEnc.icedObjectiveElement]);
      this.board.generateInitialBoard();
    } else {
      this.board.setExcludedElements([]);
    }
    this.tileContainers.clear();
    this.objectiveBadges = [];
    this.badgeVineOverlays.clear();
    this.spellButtons.clear();
    this.fireflies = [];
    this.selectedPos = null;
    this.dragOriginPos = null;
    this.dragConsumed = false;
    this.tappedAlreadySelected = false;
    this.isBusy = false;
    this.overlayActive = false;
    this.isAutoPaused = false;
    this.pauseOverlay = undefined;
    this.enemyInfoOverlay = undefined;
    this.heroInfoOverlay = undefined;
    this.leaveOverlay = undefined;
    this.activeDialogue = undefined;
    this.enemyRig = undefined;
    this.enemyAura = undefined;
    this.enemyPortrait = undefined;
    this.bossRuneOverlay = undefined;
    this.enemyBaseY = this.currentStage.isBoss ? 104 : 86;
    this.enemyBaseScale = 1;
    this.enemyReactionContainer = undefined;
    this.displayedEnemyHpPct = this.rpgState.getEnemyHpPercent();
    this.watchTargetNorm = 0;
    this.watchCurrentNorm = 0;
    this.watchLeanTarget = 0;
    this.watchLeanCurrent = 0;
    this.lastBoardInteractionAt = 0;
    this.enemyAnimOverride = false;
    this.lastEnemyReaction = 'none';
  }

  public create(): void {
    if (!isMistTransitionPending()) {
      this.cameras.main.fadeIn(520, 11, 31, 26);
    }
    this.createBackdrop();

    // Pure narrative stage (e.g., Stage 1-4: The Ancient Stone Arch — no combat board!)
    if (this.isNarrativeStage) {
      audioSynth.setMusicTrack('ambient');
      this.renderNarrativeStage();
      this.exposeInspectionHelpers();
      revealMistOnEnter(this);
      return;
    }

    // Match battle music across all 5 elements + multi-element/boss encounters
    const enc = this.rpgState.getCurrentEncounter();
    if (enc) {
      if (this.currentStage.isBoss) {
        audioSynth.setMusicTrack(this.rpgState.bossPhase >= 2 ? 'boss-elevated' : 'battle-multi');
      } else if (enc.id === 'canopy-ember-wisp' || enc.primaryElement === 'fire') {
        audioSynth.setMusicTrack('battle-fire');
      } else if (enc.id === 'mossy-dew-spirit' || enc.primaryElement === 'water') {
        audioSynth.setMusicTrack('battle-water');
      } else if (enc.primaryElement === 'earth') {
        audioSynth.setMusicTrack('battle-earth');
      } else if (enc.primaryElement === 'spirit') {
        audioSynth.setMusicTrack('battle-spirit');
      } else if (enc.primaryElement === 'light') {
        audioSynth.setMusicTrack('battle-light');
      } else {
        const el = enc.objectives[0]?.element;
        if (el === 'fire' || el === 'water' || el === 'earth' || el === 'spirit' || el === 'light') {
          audioSynth.setMusicTrack(`battle-${el}`);
        } else {
          audioSynth.setMusicTrack('battle-multi');
        }
      }
    }

    // Standard combat stage
    this.createTopEnemyStage();
    this.createBoardFrameAndGrid();
    this.createBottomHeroPanel();
    this.createFloatingBanner();

    // Spawn starting Blinded / Sun-Glazed tiles for Chapter 2 stages
    if (enc?.startingBlindedTiles && enc.startingBlindedTiles > 0) {
      this.board.blindRandomTiles(enc.startingBlindedTiles, Boolean(enc.clusterBlindedTiles));
    }

    // Spawn starting opaque Frost-Locked ice blocks (100% hiding `icedObjectiveElement`) for Chapter 3 stages
    if (enc?.startingFrostTiles && enc.startingFrostTiles > 0) {
      this.board.frostRandomTiles(
        enc.startingFrostTiles,
        enc.icedObjectiveElement ?? []
      );
    }

    // Spawn starting Lantern drop-objective pieces for Chapter 3 stages
    if (enc?.startingLanterns && enc.startingLanterns > 0) {
      for (let i = 0; i < enc.startingLanterns; i++) {
        const preferredCol = Math.min(
          LAYOUT.gridCols - 1,
          Math.max(0, Math.round(((i + 0.5) / enc.startingLanterns) * LAYOUT.gridCols) - 1)
        );
        this.board.spawnLanternAtTop(preferredCol);
      }
    }

    this.spawnAllTileVisuals();
    this.setupBoardPointerInput();
    this.refreshAllUi(true);
    this.exposeInspectionHelpers();
    this.registerFocusPauseHandlers();
    revealMistOnEnter(this);

    // Pre-boss narrative beat (e.g., Stage 3-10) tracked with a seen flag so retries skip straight to the board
    const preBossLines =
      this.currentStage.preBossDialogue &&
      this.currentStage.preBossDialogue.length > 0 &&
      !this.rpgState.hasSeenPreBossDialogue(this.currentStage.id)
        ? this.currentStage.preBossDialogue
        : null;

    // Trigger Opening Scene Dialogue Popup automatically when configured (e.g. Stage 1-1 / 3-10 pre-boss)
    const entryLines = preBossLines ?? this.currentStage.openingDialogue ?? null;
    if (entryLines && entryLines.length > 0) {
      if (preBossLines) {
        this.rpgState.markPreBossDialogueSeen(this.currentStage.id);
      }
      this.overlayActive = true;
      this.time.delayedCall(260, () => {
        this.activeDialogue = new DialogueModal(this, {
          headerLabel: `${this.rpgState.getStageLabel()} · ${this.currentStage.title}`,
          lines: entryLines,
          finalPrompt: 'Begin Encounter ▸',
          onComplete: () => {
            this.activeDialogue = undefined;
            this.overlayActive = false;
            if (this.currentStage.isBoss) {
              void this.playBossPhaseIntroCinematic(
                1,
                `BOSS: ${enc?.name.toUpperCase() ?? 'GUARDIAN'}`
              ).then(() => this.showRoundStartTipCard());
            } else {
              this.showRoundStartTipCard();
            }
          },
        });
      });
    } else if (this.currentStage.isBoss && enc) {
      // Full-screen Phase 1 Boss Intro Cinematic before unlocking the board
      this.time.delayedCall(280, () => {
        void this.playBossPhaseIntroCinematic(1, `BOSS: ${enc.name.toUpperCase()}`).then(() =>
          this.showRoundStartTipCard()
        );
      });
    } else {
      this.time.delayedCall(380, () => this.showRoundStartTipCard());
    }
  }

  public update(time: number, delta: number): void {
    const dt = delta / 1000;

    for (const f of this.fireflies) {
      f.phase += dt * 1.4;
      f.baseY -= f.speedY * dt;
      if (f.baseY < -16) {
        f.baseY = GAME_HEIGHT + 16;
        f.baseX = Phaser.Math.Between(16, GAME_WIDTH - 16);
      }
      f.sprite.x = f.baseX + Math.sin(f.phase) * 14;
      f.sprite.y = f.baseY;
      f.sprite.alpha = 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(f.phase * 2.1));
    }

    if (this.enemyRig && !this.enemyAnimOverride) {
      const idleDuration = time - this.lastBoardInteractionAt;
      if (idleDuration > 2400) {
        this.watchTargetNorm = Math.sin(time * 0.00095) * 0.7;
        this.watchLeanTarget = 0;
      }

      const lerp = Math.min(1, dt * 6.5);
      this.watchCurrentNorm = Phaser.Math.Linear(this.watchCurrentNorm, this.watchTargetNorm, lerp);
      this.watchLeanCurrent = Phaser.Math.Linear(this.watchLeanCurrent, this.watchLeanTarget, lerp);

      const bobY = Math.sin(time * 0.0029) * 4.5;
      const breathX = 1 + Math.sin(time * 0.0029) * 0.026;
      const breathY = 1 - Math.sin(time * 0.0029) * 0.024;

      this.enemyRig.x = this.enemyBaseX + this.watchCurrentNorm * 13;
      this.enemyRig.y = this.enemyBaseY + bobY + this.watchLeanCurrent * 6;
      this.enemyRig.rotation = this.watchCurrentNorm * 0.075;
      this.enemyRig.scaleX = (breathX + this.watchLeanCurrent * 0.03) * this.enemyBaseScale;
      this.enemyRig.scaleY = (breathY + this.watchLeanCurrent * 0.03) * this.enemyBaseScale;
    }

    if (this.enemyAura) {
      this.enemyAura.alpha = 0.34 + 0.14 * Math.sin(time * 0.0034);
    }
  }

  // ---------------------------------------------------------------------------
  // PURE NARRATIVE STAGE (e.g., Stage 1-4: The Ancient Stone Arch)
  // ---------------------------------------------------------------------------

  private renderNarrativeStage(): void {
    const chapter = this.rpgState.getCurrentChapter();

    // Top controls
    this.createSmallHeaderButton(48, 28, 68, 28, 'Home', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      this.scene.start('HomeScene');
    });

    this.muteBtnText = this.createSmallHeaderButton(
      GAME_WIDTH - 48,
      28,
      74,
      28,
      audioSynth.isMuted() ? 'Audio Off' : 'Audio On',
      () => {
        const muted = audioSynth.toggleMute();
        this.muteBtnText.setText(muted ? 'Audio Off' : 'Audio On');
        if (!muted) audioSynth.playSelect();
      }
    );

    // Chapter & Narrative Stage Header
    const chHeader = this.add
      .text(GAME_WIDTH / 2, 100, `CHAPTER ${chapter.chapterNumber} · ${this.rpgState.getStageLabel().toUpperCase()}`, {
        fontFamily: FONT_DECORATIVE,
        fontSize: '18px',
        fontStyle: 'bold',
        color: THEME.goldText,
        letterSpacing: 2,
      })
      .setOrigin(0.5)
      .setDepth(10);
    applyGoldGradient(chHeader, '#FFE082', '#D98A00', '#0B1F1A', 3);

    this.add
      .text(GAME_WIDTH / 2, 140, this.currentStage.title, {
        fontFamily: FONT_SUBTITLE,
        fontSize: '36px',
        fontStyle: 'bold',
        color: THEME.parchment,
        stroke: '#0B1F1A',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(10);

    // Stylized glowing Ancient Stone Arch centerpiece above the dialogue popup
    const archG = this.add.graphics().setDepth(6);
    const cx = GAME_WIDTH / 2;
    const archCy = 316;

    const halo = this.add
      .image(cx, archCy, 'fx-orb')
      .setScale(6.2)
      .setTint(0x1f6e52)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.45)
      .setDepth(5);
    this.tweens.add({
      targets: halo,
      alpha: { from: 0.3, to: 0.6 },
      duration: 2100,
      yoyo: true,
      repeat: -1,
    });

    archG.lineStyle(18, 0x243b33, 0.95);
    archG.beginPath();
    archG.arc(cx, archCy + 28, 120, Math.PI, 0, false);
    archG.strokePath();
    archG.lineStyle(3, THEME.goldBright, 0.8);
    archG.beginPath();
    archG.arc(cx, archCy + 28, 120, Math.PI, 0, false);
    archG.strokePath();

    // Orbiting elemental symbols gleaming in the stone arch
    ELEMENTS.forEach((el, idx) => {
      const ang = Math.PI + (idx / 4) * Math.PI;
      const rx = cx + Math.cos(ang) * 120;
      const ry = archCy + 28 + Math.sin(ang) * 120;
      const sym = this.add
        .image(rx, ry, ELEMENT_META[el].textureKey)
        .setDisplaySize(34, 34)
        .setDepth(8);
      this.tweens.add({
        targets: sym,
        y: ry - 6,
        duration: 1600 + idx * 180,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // Launch the Mid-Chapter Narrative DialogueModal (no combat board!)
    this.overlayActive = true;
    const lines = this.currentStage.narrativeDialogue ?? [];
    this.activeDialogue = new DialogueModal(this, {
      headerLabel: `${this.rpgState.getStageLabel()} · Story Scene`,
      lines,
      finalPrompt: 'Continue to Stage 1-5 ▸',
      dimBackdrop: false,
      onComplete: () => {
        this.activeDialogue = undefined;
        const fromIdx = this.rpgState.stageIndex;
        const chIdx = this.rpgState.chapterIndex;
        this.rpgState.markStageCompleted(chIdx, fromIdx);
        const chapter = this.rpgState.getCurrentChapter();
        const toIdx = Math.min(fromIdx + 1, chapter.stages.length - 1);

        this.buildModalOverlay({
          title: 'Story Complete!',
          subtitle: `You finished "${this.currentStage.title}".\nThe path ahead through the Twilight Woods is open.`,
          accentColor: 0x0fc26c,
          showTrophyCrest: true,
          primaryLabel: 'Next Stage',
          onPrimary: () => {
            runMistTransition(this, 'WorldMapScene', {
              chapterIndex: chIdx,
              fromStageIndex: fromIdx,
              toStageIndex: toIdx,
              autoStartNext: false,
            });
          },
          secondaryLabel: 'Return to Map',
          onSecondary: () => {
            runMistTransition(this, 'WorldMapScene', {
              chapterIndex: chIdx,
              autoStartNext: false,
            });
          },
        });
      },
    });
  }

  // ---------------------------------------------------------------------------
  // BACKDROP & AMBIENCE
  // ---------------------------------------------------------------------------

  private createBackdrop(): void {
    const isCanopy = this.rpgState.chapterIndex === 1;
    const isFrost = this.rpgState.chapterIndex === 2;
    const bgKey =
      isFrost && this.textures.exists('frostbound-peaks-bg')
        ? 'frostbound-peaks-bg'
        : isCanopy && this.textures.exists('sunlit-canopy-bg')
          ? 'sunlit-canopy-bg'
          : 'forest-bg';
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, bgKey);
    const coverScale = Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height);
    bg.setScale(coverScale);

    const shade = this.add.graphics();
    if (isFrost) {
      shade.fillGradientStyle(0x091324, 0x091324, 0x06101c, 0x06101c, 0.24, 0.24, 0.52, 0.52);
    } else if (isCanopy) {
      shade.fillGradientStyle(0x1f1606, 0x1f1606, 0x0b1f1a, 0x0b1f1a, 0.24, 0.24, 0.52, 0.52);
    } else {
      shade.fillGradientStyle(0x061410, 0x061410, 0x071713, 0x071713, 0.28, 0.28, 0.58, 0.58);
    }
    shade.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Chapter 2 floats warm golden pollen motes instead of green twilight fireflies
    const tints = isCanopy
      ? [0xffe875, 0xffc83b, 0xfff3b8, 0xffb347]
      : [0xffde70, 0x8ef5c0, 0xffc652];
    for (let i = 0; i < 16; i++) {
      const x = Phaser.Math.Between(16, GAME_WIDTH - 16);
      const y = Phaser.Math.Between(20, GAME_HEIGHT - 20);
      const sprite = this.add.image(x, y, 'fx-orb');
      sprite.setScale(Phaser.Math.FloatBetween(0.18, 0.36));
      sprite.setTint(tints[i % tints.length]);
      sprite.setBlendMode(Phaser.BlendModes.ADD);
      this.fireflies.push({
        sprite,
        baseX: x,
        baseY: y,
        speedY: Phaser.Math.FloatBetween(6, 15),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }
  }

  // ---------------------------------------------------------------------------
  // TOP STAGE: BIGGER CENTERED BOX-FREE LIVING ENEMY + FLANKING HUD + HP BAR
  // ---------------------------------------------------------------------------

  private createTopEnemyStage(): void {
    const enc = this.rpgState.getCurrentEncounter()!;
    const isBoss = Boolean(this.currentStage.isBoss);
    const spiritTint =
      enc.id === 'canopy-ember-wisp'
        ? 0xff6238
        : enc.id === 'tangled-briar-golem'
          ? 0xa44aff
          : 0x26d99a;

    // Towering box-free framing: bosses sit slightly behind top HUD cards & Corruption Bar (depth 4)
    this.enemyRig = this.add.container(this.enemyBaseX, this.enemyBaseY).setDepth(2);

    this.enemyAura = this.add
      .image(0, 4, 'fx-orb')
      .setScale(isBoss ? 6.2 : 4.0)
      .setTint(spiritTint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(isBoss ? 0.46 : 0.38);

    const freeKey = this.textures.exists(`${enc.portraitKey}-free`)
      ? `${enc.portraitKey}-free`
      : enc.portraitKey;
    const baseSize = isBoss ? 330 : 216; // +30% larger guardians & beasts across all chapters
    const variantScale = enc.scale ?? 1.0;
    this.enemyPortrait = this.add.image(0, 0, freeKey);
    this.enemyPortrait.setDisplaySize(baseSize * variantScale, baseSize * variantScale);
    this.enemyPortrait.setFlipX(Boolean(enc.flipX));
    if (enc.tint !== undefined) {
      this.enemyPortrait.setTint(enc.tint);
    } else {
      this.enemyPortrait.clearTint();
    }

    // Glowing rune crack overlay revealed on Boss Phase 2 (Briar Awakened)
    this.bossRuneOverlay = this.add.graphics().setAlpha(0);
    if (isBoss && enc.id === 'tangled-briar-golem') {
      const r = this.bossRuneOverlay;
      r.lineStyle(4, 0xc77dff, 0.95);
      r.beginPath();
      r.moveTo(-26, -10);
      r.lineTo(-4, 14);
      r.lineTo(18, -6);
      r.lineTo(36, 18);
      r.strokePath();
      r.lineStyle(2.5, 0x0fc26c, 0.95);
      r.beginPath();
      r.moveTo(-12, 34);
      r.lineTo(2, 12);
      r.lineTo(16, 40);
      r.strokePath();
      r.fillStyle(0xe6b8ff, 0.95);
      r.fillCircle(-4, 14, 7);
    }

    this.enemyRig.add([this.enemyAura, this.enemyPortrait, this.bossRuneOverlay]);

    // Interactive tap area on the guardian portrait to open the Enemy Inspect popup
    this.enemyPortrait.setInteractive({ useHandCursor: true });
    this.enemyPortrait.on('pointerdown', () => {
      if (this.isInputLocked()) return;
      audioSynth.unlock();
      audioSynth.playSelect();
      this.openEnemyInfoModal();
    });

    // Expressive reaction speech/emote bubble anchored beside the spirit's upper brow
    this.enemyReactionContainer = this.add
      .container(this.enemyBaseX + 74, this.enemyBaseY - 46)
      .setDepth(26)
      .setAlpha(0)
      .setScale(0.6);

    this.enemyReactionBg = this.add.graphics();
    this.enemyReactionText = this.add
      .text(0, 0, '', {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fff8e1',
        stroke: '#160d07',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.enemyReactionContainer.add([this.enemyReactionBg, this.enemyReactionText]);

    // Top-left Leave button (opens confirmation modal during active combat)
    this.createSmallHeaderButton(50, 24, 72, 28, 'Leave', () => {
      if (this.isInputLocked()) return;
      audioSynth.unlock();
      audioSynth.playSelect();
      this.openLeaveConfirmModal();
    });

    const stageLabel = this.currentStage.isBoss
      ? `${this.rpgState.getStageLabel().toUpperCase()} · BOSS`
      : `${this.rpgState.getStageLabel().toUpperCase()} · LV.${this.rpgState.hero.level}`;
    const stageLblText = this.add
      .text(16, 46, stageLabel, {
        fontFamily: FONT_TITLE,
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: this.currentStage.isBoss ? '#ffd166' : THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 3,
      })
      .setDepth(8);
    applyGoldGradient(stageLblText, '#FFE082', '#D98A00', '#0B1F1A', 3);

    // Left flank: Enemy Next-Action Intent Card
    this.enemyIntentBg = this.add.graphics().setDepth(7);
    this.enemyIntentTopText = this.add
      .text(94, 86, '', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: THEME.parchment,
        stroke: '#0d1915',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(8);
    this.enemyIntentSubText = this.add
      .text(94, 108, '', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#e8c48e',
      })
      .setOrigin(0.5)
      .setDepth(8);

    // Top-right Audio toggle
    this.muteBtnText = this.createSmallHeaderButton(
      GAME_WIDTH - 48,
      24,
      74,
      28,
      audioSynth.isMuted() ? 'Audio Off' : 'Audio On',
      () => {
        const muted = audioSynth.toggleMute();
        this.muteBtnText.setText(muted ? 'Audio Off' : 'Audio On');
        if (!muted) audioSynth.playSelect();
      }
    );

    // Right flank: Compact Active Objective Badge(s)
    this.createFlankingObjectiveBadges();

    // Centered Boss Nameplate & Wide High-Contrast Corruption Bar
    const bossPlate = this.add
      .text(GAME_WIDTH / 2, 172, enc.name, {
        fontFamily: FONT_DECORATIVE,
        fontSize: '21px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 6,
        shadow: {
          offsetX: 0,
          offsetY: 3,
          color: '#040c09',
          blur: 6,
          fill: true,
        },
      })
      .setOrigin(0.5)
      .setDepth(12);
    applyGoldGradient(bossPlate, '#FFE082', '#D98A00', '#0B1F1A', 5);

    const hpBarW = 456;
    const hpBarH = 26;
    const hpBarX = (GAME_WIDTH - hpBarW) / 2;
    const hpBarY = 192;
    this.enemyHpTargetX = GAME_WIDTH / 2;
    this.enemyHpTargetY = hpBarY + hpBarH / 2;

    const hpTrack = this.add.graphics().setDepth(10);
    hpTrack.fillStyle(0x140b09, 0.96);
    hpTrack.fillRoundedRect(hpBarX, hpBarY, hpBarW, hpBarH, 11);
    hpTrack.lineStyle(2.5, THEME.goldMid, 1);
    hpTrack.strokeRoundedRect(hpBarX, hpBarY, hpBarW, hpBarH, 11);

    this.enemyHpBarFill = this.add.graphics().setDepth(11);
    this.enemyHpFlash = this.add
      .rectangle(GAME_WIDTH / 2, hpBarY + hpBarH / 2, hpBarW - 4, hpBarH - 4, 0xfff0b3, 0)
      .setDepth(12);

    this.enemyHpText = this.add
      .text(GAME_WIDTH / 2, hpBarY + hpBarH / 2, 'Corruption: 100%', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1a0a0c',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(13);
  }

  private createSmallHeaderButton(
    cx: number,
    cy: number,
    w: number,
    h: number,
    label: string,
    onClick: () => void
  ): Phaser.GameObjects.Text {
    const g = this.add.graphics().setDepth(8);
    drawWildweaveButton(g, cx, cy, w, h, 'wood', 9);

    const txt = this.add
      .text(cx, cy, label, {
        fontFamily: FONT_TITLE,
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5)
      .setDepth(9);
    applyGoldGradient(txt, '#FFE082', '#D98A00', '#0B1F1A', 2.5);

    const zone = this.add
      .zone(cx, cy, w + 6, h + 6)
      .setInteractive({ useHandCursor: true })
      .setDepth(10);
    zone.on('pointerdown', onClick);
    return txt;
  }

  private createFlankingObjectiveBadges(): void {
    const objectives = this.rpgState.objectives;
    const count = objectives.length;
    const badgeW = 160;
    const badgeH = count === 1 ? 56 : 44;
    const startX = GAME_WIDTH - 14 - badgeW;
    const startY = count === 1 ? 68 : 48;
    const gap = 8;

    objectives.forEach((obj, idx) => {
      const objMeta = this.getObjectiveMeta(obj.element);
      const by = startY + idx * (badgeH + gap);
      const container = this.add.container(startX, by).setDepth(8);

      const bg = this.add.graphics();
      const fill = this.add.graphics();
      const icon = this.add.image(23, badgeH / 2, objMeta.textureKey).setDisplaySize(28, 28);

      const labelText = this.add
        .text(44, count === 1 ? 16 : 13, objMeta.label, {
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          fontSize: count === 1 ? '16px' : '14px',
          fontStyle: 'bold',
          color: THEME.parchmentMuted,
        })
        .setOrigin(0, 0.5);

      const countText = this.add
        .text(44, count === 1 ? 39 : 31, '', {
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          fontSize: count === 1 ? '22px' : '18px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#0d1915',
          strokeThickness: 3,
        })
        .setOrigin(0, 0.5);

      // Bold high-contrast Phaser-generated woven brown & purple briar vine border (temporary replacement)
      const vineOverlay = this.add.container(0, 0).setAlpha(0);
      const vineGlow = this.add.graphics();
      vineGlow.fillStyle(0x7c2ae8, 0.14);
      vineGlow.fillRoundedRect(-4, -4, badgeW + 8, badgeH + 8, 15);
      vineGlow.lineStyle(5, 0xc77dff, 0.24);
      vineGlow.strokeRoundedRect(-1, -1, badgeW + 2, badgeH + 2, 13);

      const vineGfx = this.add.graphics();
      this.drawWovenBriarBorder(vineGfx, 0, 0, badgeW, badgeH, 13, 1.0);

      const lockCx = badgeW - 22;
      const lockCy = badgeH / 2 + 1;
      const lockIcon = this.add.graphics().setPosition(lockCx, lockCy).setScale(0.72);
      // Shackle
      lockIcon.lineStyle(4, THEME.goldBright, 1);
      lockIcon.beginPath();
      lockIcon.arc(0, -10, 10, Math.PI, 0, false);
      lockIcon.strokePath();
      // Padlock body
      lockIcon.fillStyle(0x2a180d, 1);
      lockIcon.fillRoundedRect(-14, -8, 28, 22, 5);
      lockIcon.lineStyle(2.5, THEME.goldBright, 1);
      lockIcon.strokeRoundedRect(-14, -8, 28, 22, 5);
      // Keyhole
      lockIcon.fillStyle(0xffe082, 1);
      lockIcon.fillCircle(0, 1, 3);
      lockIcon.fillRect(-1.5, 2, 3, 7);

      vineOverlay.add([vineGlow, vineGfx, lockIcon]);
      this.badgeVineOverlays.set(obj.element, vineOverlay);

      // Gentle breathing pulse on the glow halo so frozen objectives stand out at a glance
      this.tweens.add({
        targets: vineGlow,
        alpha: { from: 0.45, to: 0.8 },
        duration: 1050,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      // Chapter 3: Consistent pale-cyan icy glow / frosted ring on icedObjectiveElement badge
      // (both single-objective 3-1 and dual-objective 3-2..3-10 stages!)
      const isIcedBadge = this.currentStage.encounter?.icedObjectiveElement === obj.element;
      const children: Phaser.GameObjects.GameObject[] = [bg, fill, icon, labelText, countText, vineOverlay];
      if (isIcedBadge) {
        const frostGlow = this.add.graphics();
        frostGlow.lineStyle(5, 0xa8e6ff, 0.32);
        frostGlow.strokeRoundedRect(-4, -4, badgeW + 8, badgeH + 8, 16);
        frostGlow.lineStyle(2.4, 0xd8f6ff, 0.92);
        frostGlow.strokeRoundedRect(-1, -1, badgeW + 2, badgeH + 2, 13.5);
        this.tweens.add({
          targets: frostGlow,
          alpha: { from: 0.55, to: 1.0 },
          duration: 1150,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        children.unshift(frostGlow);
      }

      const badgeHit = this.add
        .rectangle(badgeW / 2, badgeH / 2, badgeW, badgeH, 0xffffff, 0)
        .setInteractive({ useHandCursor: true });
      badgeHit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        pointer.event?.stopPropagation();
        if (this.isInputLocked()) return;
        audioSynth.unlock();
        audioSynth.playSelect();
        this.openObjectiveHelpModal();
      });
      children.push(badgeHit);

      container.add(children);
      this.objectiveBadges.push({
        element: obj.element,
        container,
        bg,
        fill,
        labelText,
        countText,
        width: badgeW,
        height: badgeH,
      });
    });
  }

  // ---------------------------------------------------------------------------
  // LIVING ENEMY REACTIONS (GOOD, BAD, NEUTRAL) & WATCHING HELPER
  // ---------------------------------------------------------------------------

  private lookTowardBoardX(screenX: number, lean = true): void {
    const norm = Phaser.Math.Clamp((screenX - GAME_WIDTH / 2) / (BOARD_INNER_SIZE / 2), -1, 1);
    this.watchTargetNorm = norm;
    this.watchLeanTarget = lean ? 1 : 0;
    this.lastBoardInteractionAt = this.time.now;
  }

  private triggerEnemyReaction(mood: MoveMood, customText?: string): void {
    if (!this.enemyRig || !this.enemyReactionContainer || !this.enemyReactionBg || !this.enemyReactionText || !this.enemyPortrait || this.overlayActive) {
      return;
    }

    this.lastEnemyReaction = mood;
    this.tweens.killTweensOf(this.enemyRig);
    this.tweens.killTweensOf(this.enemyReactionContainer);
    this.enemyAnimOverride = true;

    const goodWords = ['Gah!', 'Whoa!', 'Hey!', 'Oof!'];
    const badWords = ['Heh!', 'Nope!', 'Nice try!'];
    const neutralWords = ['Hmm...', '...', 'Watching...'];

    const text =
      customText ??
      (mood === 'good'
        ? goodWords[Math.floor(Math.random() * goodWords.length)]
        : mood === 'bad'
          ? badWords[Math.floor(Math.random() * badWords.length)]
          : neutralWords[Math.floor(Math.random() * neutralWords.length)]);

    this.enemyReactionText.setText(text);
    const padX = 14;
    const bw = Math.max(54, this.enemyReactionText.width + padX * 2);
    const bh = 28;

    const bgFill = mood === 'good' ? 0x5c1824 : mood === 'bad' ? 0x16422c : 0x241911;
    const borderCol = mood === 'good' ? 0xff7582 : mood === 'bad' ? 0x68f5ad : THEME.goldMid;

    this.enemyReactionBg.clear();
    this.enemyReactionBg.fillStyle(bgFill, 0.96);
    this.enemyReactionBg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
    this.enemyReactionBg.lineStyle(2, borderCol, 1);
    this.enemyReactionBg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
    this.enemyReactionBg.fillStyle(bgFill, 1);
    this.enemyReactionBg.fillTriangle(-bw / 2 + 6, bh / 2 - 2, -bw / 2 - 5, bh / 2 + 6, -bw / 2 + 16, bh / 2 - 1);

    this.enemyReactionContainer
      .setPosition(this.enemyBaseX + 76, this.enemyBaseY - 48)
      .setAlpha(1)
      .setScale(0.45);

    this.tweens.add({
      targets: this.enemyReactionContainer,
      scale: 1,
      y: this.enemyBaseY - 56,
      duration: 170,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: this.enemyReactionContainer,
          alpha: 0,
          y: this.enemyBaseY - 64,
          delay: 900,
          duration: 280,
        });
      },
    });

    const enc = this.rpgState.getCurrentEncounter();
    if (enc && mood === 'good') {
      audioSynth.playGuardianVoice(enc.id, 'damaged');
    }

    if (mood === 'good') {
      this.enemyPortrait.setTint(0xffb3ba);
      this.tweens.add({
        targets: this.enemyRig,
        y: this.enemyBaseY - 11,
        scaleX: 0.93,
        scaleY: 1.09,
        duration: 110,
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: this.enemyRig,
            x: this.enemyBaseX + 8,
            rotation: 0.13,
            duration: 50,
            yoyo: true,
            repeat: 3,
            onComplete: () => {
              const activeTint = this.rpgState.getCurrentEncounter()?.tint;
              if (activeTint !== undefined) {
                this.enemyPortrait?.setTint(activeTint);
              } else {
                this.enemyPortrait?.clearTint();
              }
              this.tweens.add({
                targets: this.enemyRig,
                x: this.enemyBaseX,
                y: this.enemyBaseY,
                rotation: 0,
                scaleX: 1,
                scaleY: 1,
                duration: 180,
                ease: 'Back.easeOut',
                onComplete: () => {
                  this.enemyAnimOverride = false;
                },
              });
            },
          });
        },
      });
    } else if (mood === 'bad') {
      this.tweens.add({
        targets: this.enemyRig,
        y: this.enemyBaseY + 9,
        scaleX: 1.08,
        scaleY: 0.94,
        rotation: -0.08,
        duration: 115,
        yoyo: true,
        repeat: 1,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          if (this.enemyRig) {
            this.enemyRig.rotation = 0;
            this.enemyRig.setScale(1);
          }
          this.enemyAnimOverride = false;
        },
      });
    } else {
      const tiltDir = this.watchCurrentNorm >= 0 ? 1 : -1;
      this.tweens.add({
        targets: this.enemyRig,
        rotation: tiltDir * 0.11,
        y: this.enemyBaseY + 5,
        duration: 180,
        yoyo: true,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          this.enemyAnimOverride = false;
        },
      });
    }
  }

  // ---------------------------------------------------------------------------
  // MIDDLE AREA: 7x7 MATCH-3 BOARD INSIDE DARK-WOOD / BURNISHED-GOLD FRAME
  // ---------------------------------------------------------------------------

  private createBoardFrameAndGrid(): void {
    const frameLeft = LAYOUT.boardCenterX - BOARD_OUTER_SIZE / 2;
    const frameTop = LAYOUT.boardCenterY - BOARD_OUTER_SIZE / 2;

    const frame = this.add.graphics().setDepth(6);
    // Deep grounding drop shadow
    frame.fillStyle(0x040b09, 0.78);
    frame.fillRoundedRect(frameLeft - 4, frameTop + 6, BOARD_OUTER_SIZE + 8, BOARD_OUTER_SIZE + 8, 22);

    // Outer carved dark-walnut bezel matching the Wildweave wordmark ribbon
    frame.fillGradientStyle(0x4a2c19, 0x4a2c19, 0x1d1109, 0x1d1109, 1);
    frame.fillRoundedRect(frameLeft, frameTop, BOARD_OUTER_SIZE, BOARD_OUTER_SIZE, 19);

    // Mid beveled walnut ridge
    frame.fillStyle(0x2a180d, 1);
    frame.fillRoundedRect(frameLeft + 5, frameTop + 5, BOARD_OUTER_SIZE - 10, BOARD_OUTER_SIZE - 10, 15);

    // Deep recessed emerald-pine board matrix well
    frame.fillStyle(0x071713, 1);
    frame.fillRoundedRect(BOARD_LEFT - 4, BOARD_TOP - 4, BOARD_INNER_SIZE + 8, BOARD_INNER_SIZE + 8, 11);

    // Double burnished-gold filigree trim
    frame.lineStyle(3.5, THEME.goldMid, 1);
    frame.strokeRoundedRect(frameLeft, frameTop, BOARD_OUTER_SIZE, BOARD_OUTER_SIZE, 19);
    frame.lineStyle(1.4, THEME.goldBright, 0.65);
    frame.strokeRoundedRect(frameLeft + 3, frameTop + 3, BOARD_OUTER_SIZE - 6, BOARD_OUTER_SIZE - 6, 17);
    frame.lineStyle(1.8, THEME.goldBright, 0.85);
    frame.strokeRoundedRect(BOARD_LEFT - 5, BOARD_TOP - 5, BOARD_INNER_SIZE + 10, BOARD_INNER_SIZE + 10, 11);

    // Signature Wildweave burnished-gold corner diamond rivets
    const inset = 8;
    const corners = [
      [frameLeft + inset, frameTop + inset],
      [frameLeft + BOARD_OUTER_SIZE - inset, frameTop + inset],
      [frameLeft + inset, frameTop + BOARD_OUTER_SIZE - inset],
      [frameLeft + BOARD_OUTER_SIZE - inset, frameTop + BOARD_OUTER_SIZE - inset],
    ];
    for (const [cx, cy] of corners) {
      const r = 4.2;
      frame.fillStyle(THEME.goldBright, 0.98);
      frame.fillTriangle(cx, cy - r, cx + r, cy, cx, cy + r);
      frame.fillTriangle(cx, cy - r, cx - r, cy, cx, cy + r);
      frame.fillStyle(0xfff5d1, 0.9);
      frame.fillCircle(cx, cy, 1.3);
    }

    // Subtle Wildweave knotwork crest watermark glowing softly behind the cells
    if (this.textures.exists('logo-crest')) {
      this.add
        .image(LAYOUT.boardCenterX, LAYOUT.boardCenterY, 'logo-crest')
        .setDisplaySize(BOARD_INNER_SIZE * 0.84, BOARD_INNER_SIZE * 0.84)
        .setAlpha(0.085)
        .setDepth(7);
    }

    const cellGfx = this.add.graphics().setDepth(8);
    for (let r = 0; r < LAYOUT.gridRows; r++) {
      for (let c = 0; c < LAYOUT.gridCols; c++) {
        const { x, y } = this.gridToScreen(r, c);
        const cellColor = (r + c) % 2 === 0 ? 0x0b211b : 0x102c24;
        cellGfx.fillStyle(cellColor, 0.84);
        cellGfx.fillRoundedRect(
          x - LAYOUT.tileSize / 2,
          y - LAYOUT.tileSize / 2,
          LAYOUT.tileSize,
          LAYOUT.tileSize,
          9
        );
        cellGfx.lineStyle(1, 0x2c6150, 0.42);
        cellGfx.strokeRoundedRect(
          x - LAYOUT.tileSize / 2,
          y - LAYOUT.tileSize / 2,
          LAYOUT.tileSize,
          LAYOUT.tileSize,
          9
        );
      }
    }

    this.boardLayer = this.add.container(0, 0).setDepth(10);
    const boardMaskGfx = this.make.graphics({ x: 0, y: 0 }, false);
    boardMaskGfx.fillStyle(0xffffff);
    boardMaskGfx.fillRoundedRect(
      BOARD_LEFT - 3,
      BOARD_TOP - 3,
      BOARD_INNER_SIZE + 6,
      BOARD_INNER_SIZE + 6,
      10
    );
    this.boardLayer.setMask(boardMaskGfx.createGeometryMask());

    this.selectionRing = this.add.graphics().setDepth(15).setVisible(false);
  }

  // ---------------------------------------------------------------------------
  // BOTTOM AREA: HERO SECTION BELOW THE GAME BOARD
  // ---------------------------------------------------------------------------

  private createBottomHeroPanel(): void {
    const { x, y, width, height } = LAYOUT.heroPanel;
    this.heroPanelGroup = this.add.container(0, 0).setDepth(20);

    // Carved dark-walnut & burnished-gold Wildweave Hero dock
    const panel = this.add.graphics();
    panel.fillStyle(0x040b09, 0.72);
    panel.fillRoundedRect(x - 2, y + 4, width + 4, height + 2, 20);
    panel.fillGradientStyle(0x3a2214, 0x3a2214, 0x1a0f08, 0x1a0f08, 0.96);
    panel.fillRoundedRect(x, y, width, height, 18);
    panel.fillStyle(THEME.bgDeep, 0.78);
    panel.fillRoundedRect(x + 6, y + 6, width - 12, height - 12, 13);
    panel.lineStyle(3, THEME.goldMid, 1);
    panel.strokeRoundedRect(x, y, width, height, 18);
    panel.lineStyle(1, THEME.goldBright, 0.45);
    panel.strokeRoundedRect(x + 4, y + 4, width - 8, height - 8, 15);
    this.heroPanelGroup.add(panel);

    this.heroShieldAura = this.add.graphics();
    this.heroPanelGroup.add(this.heroShieldAura);

    // Unframed, large living Hero Body Portrait added INSIDE heroPanelGroup BEFORE the skill cards
    // so she is guaranteed to sit BEHIND the skill icons, HP bar, and Lv badge at rest!
    const heroCx = x + 90;
    const heroCy = y + height / 2 - 4;
    const heroTargetH = 224;
    this.heroBaseX = heroCx;
    this.heroBaseY = heroCy;

    this.heroRig = this.add.container(heroCx, heroCy);

    const activeHero = this.rpgState.getActiveHero();
    const heroKey = this.textures.exists(activeHero.bodyPortraitKey)
      ? activeHero.bodyPortraitKey
      : this.textures.exists(`${activeHero.avatarKey}-free`)
        ? `${activeHero.avatarKey}-free`
        : activeHero.portraitKey;
    this.heroPortrait = this.add.image(0, 0, heroKey);
    const portraitScale = heroTargetH / Math.max(1, this.heroPortrait.height);
    this.heroPortrait.setScale(portraitScale);
    this.heroPortraitBaseScale = portraitScale;

    // Soft ambient forest aura behind the unframed portrait so she pops naturally
    const heroAura = this.add
      .image(0, 8, 'fx-orb')
      .setScale(3.6)
      .setTint(0x28c78a)
      .setAlpha(0.24)
      .setBlendMode(Phaser.BlendModes.ADD);

    // Actual Equipped Weapon asset (hidden at rest, pops out smoothly on cast!)
    const equippedWeapon = this.rpgState.getEquippedWeapon();
    const weaponTexKey = this.textures.exists(equippedWeapon.textureKey)
      ? equippedWeapon.textureKey
      : ELEMENT_META[equippedWeapon.element].textureKey;

    this.heroWand = this.add.container(62, -26).setRotation(0.28).setAlpha(0);
    this.heroWandGlow = this.add
      .image(20, -34, 'fx-orb')
      .setScale(1.5)
      .setTint(ELEMENT_META[equippedWeapon.element].glowNum)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.5);
    const weaponSprite = this.add
      .image(0, 0, weaponTexKey)
      .setDisplaySize(90, 90)
      .setOrigin(0.24, 0.82);
    this.heroWand.add([this.heroWandGlow, weaponSprite]);

    this.heroRig.add([heroAura, this.heroPortrait, this.heroWand]);
    this.heroPanelGroup.add(this.heroRig);

    // Tap the Hero portrait to open the Hero Inspect Popup (abilities, affinity, weaknesses)
    this.heroPortrait.setInteractive({ useHandCursor: true });
    this.heroPortrait.on('pointerdown', () => {
      if (this.isInputLocked()) return;
      audioSynth.unlock();
      audioSynth.playSelect();
      this.openHeroInfoModal();
    });

    // Gentle living breathing & subtle bob idle animation on the Hero portrait
    this.tweens.add({
      targets: this.heroPortrait,
      scaleX: this.heroPortraitBaseScale * 1.03,
      scaleY: this.heroPortraitBaseScale * 1.03,
      y: -3,
      duration: 2800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Unified Cohesive Health & Shield Bar with crisp Lv. X badge directly beside it
    const rightStartX = x + 150;
    const rightWidth = width - 164;
    const row1Y = y + 19;
    const hpH = 30;
    const lvBadgeW = 54;
    const lvGap = 7;
    const hpBarX = rightStartX + lvBadgeW + lvGap;
    const hpBarW = rightWidth - lvBadgeW - lvGap;

    const lvBg = this.add.graphics();
    lvBg.fillStyle(0x2a180d, 0.96);
    lvBg.fillRoundedRect(rightStartX, row1Y, lvBadgeW, hpH, 10);
    lvBg.lineStyle(2, THEME.goldBright, 0.95);
    lvBg.strokeRoundedRect(rightStartX, row1Y, lvBadgeW, hpH, 10);
    const lvText = this.add
      .text(rightStartX + lvBadgeW / 2, row1Y + hpH / 2, `Lv.${this.rpgState.hero.level}`, {
        fontFamily: FONT_TITLE,
        fontSize: '12.5px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5);
    applyGoldGradient(lvText, '#FFE082', '#D98A00', '#0B1F1A', 2.5);

    const hpTrack = this.add.graphics();
    hpTrack.fillStyle(0x0b1712, 1);
    hpTrack.fillRoundedRect(hpBarX, row1Y, hpBarW, hpH, 11);
    hpTrack.lineStyle(2.2, THEME.goldMid, 0.95);
    hpTrack.strokeRoundedRect(hpBarX, row1Y, hpBarW, hpH, 11);

    this.heroHpFill = this.add.graphics();
    this.heroShieldFill = this.add.graphics();

    this.heroHpText = this.add
      .text(hpBarX + hpBarW / 2, row1Y + hpH / 2, '50', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#16090b',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    this.heroShieldText = this.add
      .text(hpBarX + hpBarW - 28, row1Y + hpH / 2, '', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#e6fcff',
        stroke: '#072a33',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setVisible(false);

    // Subtle breathing glow around the bar whenever Shield is active
    this.tweens.add({
      targets: this.heroShieldAura,
      alpha: { from: 0.45, to: 1 },
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.heroPanelGroup.add([
      lvBg,
      lvText,
      hpTrack,
      this.heroHpFill,
      this.heroShieldFill,
      this.heroHpText,
      this.heroShieldText,
    ]);

    // Compact Fantasy RPG Skill Buttons:
    // Slot 0 (closest to Hero) = Hero Skill (Soothing Rain)
    // Vertical themed divider bar
    // Slots 1 & 2 = Weapon Skills (Elemental Breeze, Bramble Shield)
    const spellRowY = y + 66;
    const heroWeaponGap = 18;
    const weaponGap = 8;
    const spellBtnW = Math.floor((rightWidth - heroWeaponGap - weaponGap) / 3);
    const spellBtnH = 128;
    const spellStartX = rightStartX;

    // Draw vertical carved dark-wood & burnished-gold divider bar between Hero Skill & Weapon Skills
    const divX = spellStartX + spellBtnW + heroWeaponGap / 2;
    const divTop = spellRowY + 4;
    const divBot = spellRowY + spellBtnH - 4;
    const divMid = (divTop + divBot) / 2;
    const divG = this.add.graphics().setDepth(23);
    divG.lineStyle(4, 0x160d07, 0.9);
    divG.lineBetween(divX, divTop, divX, divBot);
    divG.lineStyle(1.8, THEME.goldMid, 0.95);
    divG.lineBetween(divX, divTop, divX, divBot);
    // Tiny burnished-gold diamond studs at top, center, and bottom
    for (const sy of [divTop + 2, divMid, divBot - 2]) {
      const r = sy === divMid ? 4 : 2.6;
      divG.fillStyle(THEME.goldBright, 1);
      divG.fillTriangle(divX, sy - r, divX + r, sy, divX, sy + r);
      divG.fillTriangle(divX, sy - r, divX - r, sy, divX, sy + r);
    }
    this.heroPanelGroup.add(divG);

    this.rpgState.getEquippedSpells().forEach((spell, idx) => {
      const meta = ELEMENT_META[spell.element];
      const sx =
        idx === 0
          ? spellStartX
          : idx === 1
            ? spellStartX + spellBtnW + heroWeaponGap
            : spellStartX + spellBtnW * 2 + heroWeaponGap + weaponGap;
      const container = this.add.container(sx + spellBtnW / 2, spellRowY + spellBtnH / 2).setDepth(22);

      const glow = this.add.graphics();
      const frame = this.add.graphics().setDepth(6);
      const chargeFill = this.add.graphics();

      // Circular RPG skill socket backing behind the spell icon
      const socket = this.add.graphics();
      socket.fillStyle(0x0a1712, 0.96);
      socket.fillCircle(0, -18, 22);
      socket.lineStyle(2, meta.colorNum, 0.95);
      socket.strokeCircle(0, -18, 22);
      socket.lineStyle(1, THEME.goldBright, 0.45);
      socket.strokeCircle(0, -18, 25);

      const icon = this.add.image(0, -18, meta.textureKey).setDisplaySize(29, 29);

      // Compact top-right mana cost pill badge
      const costPill = this.add.graphics();
      costPill.fillStyle(0x160d07, 0.94);
      costPill.fillRoundedRect(spellBtnW / 2 - 48, -spellBtnH / 2 + 6, 42, 18, 8);
      costPill.lineStyle(1.2, THEME.goldMid, 0.9);
      costPill.strokeRoundedRect(spellBtnW / 2 - 48, -spellBtnH / 2 + 6, 42, 18, 8);

      const costText = this.add
        .text(spellBtnW / 2 - 27, -spellBtnH / 2 + 15, `${spell.cost}`, {
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          fontSize: '10.5px',
          fontStyle: 'bold',
          color: THEME.goldText,
          stroke: '#0c0604',
          strokeThickness: 2,
        })
        .setOrigin(0.5);

      const nameText = this.add
        .text(0, 22, spell.name, {
          fontFamily: FONT_SUBTITLE,
          fontSize: '14.5px',
          fontStyle: 'bold',
          color: THEME.parchment,
          align: 'center',
          stroke: '#0B1F1A',
          strokeThickness: 3,
          wordWrap: { width: spellBtnW - 4 },
        })
        .setOrigin(0.5);

      const descText = this.add
        .text(0, 45, spell.shortDesc, {
          fontFamily: FONT_BODY,
          fontSize: '12.5px',
          color: '#c7dfd4',
          align: 'center',
          wordWrap: { width: spellBtnW - 4 },
        })
        .setOrigin(0.5);

      // Front-and-center Lock & Level Requirement Overlay (shown when spell level is not yet reached)
      const lockOverlay = this.add.container(0, 0).setVisible(false);
      const lockVeil = this.add.graphics();
      lockVeil.fillStyle(0x0d0907, 0.92);
      lockVeil.fillRoundedRect(-spellBtnW / 2 + 2, -spellBtnH / 2 + 2, spellBtnW - 4, spellBtnH - 4, 13);
      lockVeil.lineStyle(1.5, 0x8f7443, 0.65);
      lockVeil.strokeRoundedRect(-spellBtnW / 2 + 4, -spellBtnH / 2 + 4, spellBtnW - 8, spellBtnH - 8, 11);

      const lockIcon = this.add.graphics();
      // Shackle
      lockIcon.lineStyle(4, THEME.goldBright, 1);
      lockIcon.beginPath();
      lockIcon.arc(0, -16, 10, Math.PI, 0, false);
      lockIcon.strokePath();
      // Padlock body
      lockIcon.fillStyle(0x2a180d, 1);
      lockIcon.fillRoundedRect(-14, -14, 28, 22, 5);
      lockIcon.lineStyle(2.5, THEME.goldBright, 1);
      lockIcon.strokeRoundedRect(-14, -14, 28, 22, 5);
      // Keyhole
      lockIcon.fillStyle(0xffe082, 1);
      lockIcon.fillCircle(0, -5, 3);
      lockIcon.fillRect(-1.5, -4, 3, 7);

      const lockLevelText = this.add
        .text(0, 24, '', {
          fontFamily: FONT_TITLE,
          fontSize: '20px',
          fontStyle: 'bold',
          color: THEME.goldText,
          stroke: '#0B1F1A',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      lockOverlay.add([lockVeil, lockIcon, lockLevelText]);

      // Full-box animated Cooldown Ring Medallion (hidden until a spell is cast)
      const cooldownOverlay = this.add.container(0, 0).setAlpha(0).setScale(0.6).setVisible(false);
      const cdVeil = this.add.graphics();
      cdVeil.fillStyle(0x0b1613, 0.78);
      cdVeil.fillRoundedRect(-spellBtnW / 2 + 2, -spellBtnH / 2 + 2, spellBtnW - 4, spellBtnH - 4, 13);
      const cooldownRingGfx = this.add.graphics();
      const cooldownNumberText = this.add
        .text(0, 0, '', {
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: '32px',
          fontStyle: 'bold',
          color: '#fff4c4',
          stroke: '#160d07',
          strokeThickness: 5,
        })
        .setOrigin(0.5);
      cooldownOverlay.add([cdVeil, cooldownRingGfx, cooldownNumberText]);

      container.add([glow, frame, chargeFill, socket, icon, costPill, costText, nameText, descText, lockOverlay, cooldownOverlay]);
      container.setSize(spellBtnW, spellBtnH);
      container.setInteractive({ useHandCursor: true });

      container.on('pointerdown', () => {
        audioSynth.unlock();
        void this.handleSpellTap(spell.id);
      });

      this.heroPanelGroup.add(container);

      this.spellButtons.set(spell.id, {
        spell,
        container,
        glow,
        frame,
        chargeFill,
        costText,
        lockOverlay,
        lockLevelText,
        cooldownOverlay,
        cooldownRingGfx,
        cooldownNumberText,
        lastCooldown: 0,
        wasReady: false,
        width: spellBtnW,
        height: spellBtnH,
      });
    });
  }

  private createFloatingBanner(): void {
    this.bannerText = this.add
      .text(GAME_WIDTH / 2, LAYOUT.boardCenterY, '', {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '21px',
        fontStyle: 'bold',
        color: THEME.goldText,
        backgroundColor: '#17100b',
        padding: { left: 18, right: 18, top: 10, bottom: 10 },
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(60)
      .setAlpha(0);
  }

  private showBanner(text: string): void {
    if (!this.bannerText) return;
    this.tweens.killTweensOf(this.bannerText);
    this.bannerText.setText(text).setAlpha(1).setScale(0.85);
    this.tweens.add({
      targets: this.bannerText,
      scale: 1.04,
      duration: 150,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: this.bannerText,
          alpha: 0,
          delay: 950,
          duration: 300,
        });
      },
    });
  }

  // ---------------------------------------------------------------------------
  // COORDINATE HELPERS & TILE VISUALS
  // ---------------------------------------------------------------------------

  private gridToScreen(row: number, col: number): { x: number; y: number } {
    const step = LAYOUT.tileSize + LAYOUT.tileGap;
    return {
      x: BOARD_LEFT + col * step + LAYOUT.tileSize / 2,
      y: BOARD_TOP + row * step + LAYOUT.tileSize / 2,
    };
  }

  private screenToGrid(x: number, y: number): GridPos | null {
    if (
      x < BOARD_LEFT ||
      x > BOARD_LEFT + BOARD_INNER_SIZE ||
      y < BOARD_TOP ||
      y > BOARD_TOP + BOARD_INNER_SIZE
    ) {
      return null;
    }
    const step = LAYOUT.tileSize + LAYOUT.tileGap;
    const col = Math.floor((x - BOARD_LEFT) / step);
    const row = Math.floor((y - BOARD_TOP) / step);
    const pos: GridPos = { row, col };
    return this.board.isInBounds(pos) ? pos : null;
  }

  private createTileVisual(tile: TileData, x: number, y: number): Phaser.GameObjects.Container {
    const meta = ELEMENT_META[tile.element];
    const container = this.add.container(x, y);

    if (tile.isLantern) {
      this.attachLanternVisual(container);
    } else {
      const symImg = this.add.image(0, 0, meta.textureKey);
      symImg.setDisplaySize(LAYOUT.tileSize - 6, LAYOUT.tileSize - 6);
      container.add(symImg);
    }

    if (tile.isBriarEntangled) {
      this.attachBriarVineOverlay(container);
    }
    if (tile.isBlinded) {
      this.attachSunGlareOverlay(container);
    }
    if (tile.isFrostLocked) {
      this.attachFrostLockOverlay(container);
    }

    this.boardLayer.add(container);
    this.tileContainers.set(tile.id, container);
    return container;
  }

  private getObjectiveMeta(key: ObjectiveKey): {
    label: string;
    textureKey: string;
    colorNum: number;
    glowNum: number;
    darkNum: number;
  } {
    if (key === 'glare') {
      return {
        label: 'Glare',
        textureKey: 'sun-glare-tile',
        colorNum: 0xf5c84c,
        glowNum: 0xfff3b8,
        darkNum: 0x4d3408,
      };
    }
    if (key === 'lantern') {
      return {
        label: 'Lantern',
        textureKey: this.textures.exists('lantern-tile') ? 'lantern-tile' : 'el-light',
        colorNum: 0xffb347,
        glowNum: 0xffe8a3,
        darkNum: 0x4d2a08,
      };
    }
    const m = ELEMENT_META[key];
    return {
      label: m.label,
      textureKey: m.textureKey,
      colorNum: m.colorNum,
      glowNum: m.glowNum,
      darkNum: m.darkNum,
    };
  }

  private attachSunGlareOverlay(container: Phaser.GameObjects.Container): void {
    if (container.getByName('sun-glare')) return;
    if (!this.textures.exists('sun-glare-tile')) return;
    const glareImg = this.add.image(0, 0, 'sun-glare-tile').setName('sun-glare');
    const targetScale = LAYOUT.tileSize / Math.max(1, glareImg.width, glareImg.height);
    glareImg.setScale(targetScale * 0.45).setAlpha(0.92);
    container.add(glareImg);
    this.tweens.add({
      targets: glareImg,
      scale: targetScale,
      duration: 280,
      ease: 'Back.easeOut',
    });
  }

  /**
   * Attaches a fully opaque carved glacial ice block (`frost-lock-tile`) that completely
   * hides the elemental tile underneath until cracked by an orthogonally adjacent clear.
   */
  private attachFrostLockOverlay(container: Phaser.GameObjects.Container): void {
    if (container.getByName('frost-lock')) return;
    if (!this.textures.exists('frost-lock-tile')) return;
    const iceImg = this.add.image(0, 0, 'frost-lock-tile').setName('frost-lock');
    const targetSize = LAYOUT.tileSize - 1;
    const targetScale = targetSize / Math.max(1, iceImg.width, iceImg.height);
    iceImg.setScale(targetScale * 0.65).setAlpha(1);
    container.add(iceImg);
    this.tweens.add({
      targets: iceImg,
      scale: targetScale,
      duration: 240,
      ease: 'Back.easeOut',
    });
  }

  private animateFrostCleared(thawedTiles: TileData[]): void {
    if (thawedTiles.length === 0) return;
    audioSynth.playSpell('water');
    for (const tile of thawedTiles) {
      const pos = this.gridToScreen(tile.row, tile.col);
      this.spawnMatchBurst(pos.x, pos.y, 0x9cf0ff, 10);
      this.spawnMatchBurst(pos.x, pos.y, 0xffffff, 5);
      const container = this.tileContainers.get(tile.id);
      const ice = container?.getByName('frost-lock') as Phaser.GameObjects.Image | undefined;
      if (ice && container) {
        container.remove(ice, false);
        this.add.existing(ice);
        ice.setPosition(pos.x, pos.y).setDepth(42);
        this.tweens.add({
          targets: ice,
          scale: ice.scale * 1.32,
          angle: Phaser.Math.Between(-18, 18),
          alpha: 0,
          duration: 360,
          ease: 'Cubic.easeOut',
          onComplete: () => ice.destroy(),
        });
      }
    }
  }

  /**
   * Renders a Chapter 3 Lantern drop-objective piece with a soft, warm amber-gold pulse.
   */
  private attachLanternVisual(container: Phaser.GameObjects.Container): void {
    const glow = this.add
      .image(0, 0, 'fx-orb')
      .setScale(1.15)
      .setTint(0xf5a607)
      .setAlpha(0.45)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setName('lantern-glow');
    const texKey = this.textures.exists('lantern-tile') ? 'lantern-tile' : 'el-light';
    const lanternImg = this.add.image(0, 0, texKey).setName('lantern-img');
    lanternImg.setDisplaySize(LAYOUT.tileSize - 4, LAYOUT.tileSize - 4);
    container.add([glow, lanternImg]);

    this.tweens.add({
      targets: glow,
      alpha: { from: 0.32, to: 0.72 },
      scale: { from: 1.02, to: 1.28 },
      duration: 1350,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private async animateLanternsCollected(collected: TileData[]): Promise<void> {
    if (collected.length === 0) return;
    audioSynth.playSpell('light');
    const targetBadge = this.objectiveBadges.find((b) => b.element === 'lantern');
    const destX = targetBadge ? targetBadge.container.x + targetBadge.width / 2 : GAME_WIDTH / 2;
    const destY = targetBadge ? targetBadge.container.y + targetBadge.height / 2 : 96;

    const anims = collected.map((tile) => {
      const pos = this.gridToScreen(tile.row, tile.col);
      this.spawnMatchBurst(pos.x, pos.y, 0xffe082, 12);
      const container = this.tileContainers.get(tile.id);
      if (container) {
        this.tileContainers.delete(tile.id);
        this.boardLayer.remove(container, false);
        this.add.existing(container);
        container.setPosition(pos.x, pos.y).setDepth(50);
        return this.tweenTo(
          container,
          { x: destX, y: destY, scale: 0.55, alpha: 0.9 },
          580,
          'Cubic.easeInOut'
        ).then(() => {
          this.spawnMatchBurst(destX, destY, 0xffe082, 8);
          container.destroy();
        });
      }
      return Promise.resolve();
    });

    await Promise.all(anims);
  }

  private animateGlareCleared(freedTiles: TileData[]): void {
    for (const tile of freedTiles) {
      const pos = this.gridToScreen(tile.row, tile.col);
      this.spawnMatchBurst(pos.x, pos.y, 0xfff0a6, 9);
      const container = this.tileContainers.get(tile.id);
      const glareObj = container?.getByName('sun-glare') as Phaser.GameObjects.Image | undefined;
      if (glareObj) {
        this.tweens.add({
          targets: glareObj,
          scale: glareObj.scale * 1.38,
          alpha: 0,
          duration: 320,
          ease: 'Cubic.easeOut',
          onComplete: () => glareObj.destroy(),
        });
      }
    }
    if (freedTiles.length > 0) {
      audioSynth.playSpell('light');
    }
  }

  /**
   * Draws bold, high-contrast intertwined brown & royal-purple woven briar vines
   * with sharp thorns and tiny glowing amethyst buds around a rounded rectangle,
   * leaving the interior wide open so the tile or objective remains 100% readable.
   */
  private drawWovenBriarBorder(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    thicknessScale = 1
  ): void {
    const t = thicknessScale;

    // 1. Dark bark outline base
    g.lineStyle(6.8 * t, 0x1a0d12, 0.96);
    g.strokeRoundedRect(x, y, w, h, radius);

    // 2. Intertwined wavy brown briar strand (top/bottom + left/right weave)
    const drawEdgeWeave = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      segs: number,
      amp: number,
      perpX: number,
      perpY: number,
      phase: number,
      color: number,
      width: number
    ) => {
      g.lineStyle(width, color, 0.98);
      g.beginPath();
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const wave = Math.sin(u * Math.PI * 3 + phase) * amp;
        const px = Phaser.Math.Linear(x1, x2, u) + perpX * wave;
        const py = Phaser.Math.Linear(y1, y2, u) + perpY * wave;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokePath();
    };

    const segH = w > 100 ? 18 : 10;
    const segV = h > 60 ? 12 : 10;
    const amp = 2.6 * t;

    // Deep woody brown primary vine
    drawEdgeWeave(x + 2, y, x + w - 2, y, segH, amp, 0, 1, 0, 0x703e1d, 4.4 * t);
    drawEdgeWeave(x + 2, y + h, x + w - 2, y + h, segH, amp, 0, -1, 0.8, 0x703e1d, 4.4 * t);
    drawEdgeWeave(x, y + 2, x, y + h - 2, segV, amp, 1, 0, 0.4, 0x703e1d, 4.4 * t);
    drawEdgeWeave(x + w, y + 2, x + w, y + h - 2, segV, amp, -1, 0, 1.2, 0x703e1d, 4.4 * t);

    // Royal-purple intertwined second vine (opposite phase so they braid!)
    drawEdgeWeave(x + 2, y, x + w - 2, y, segH, amp, 0, 1, Math.PI, 0x9b30ff, 3.2 * t);
    drawEdgeWeave(x + 2, y + h, x + w - 2, y + h, segH, amp, 0, -1, Math.PI + 0.8, 0x9b30ff, 3.2 * t);
    drawEdgeWeave(x, y + 2, x, y + h - 2, segV, amp, 1, 0, Math.PI + 0.4, 0x9b30ff, 3.2 * t);
    drawEdgeWeave(x + w, y + 2, x + w, y + h - 2, segV, amp, -1, 0, Math.PI + 1.2, 0x9b30ff, 3.2 * t);

    // Warm tan-brown highlight thread along the braid
    drawEdgeWeave(x + 2, y, x + w - 2, y, segH, amp, 0, 1, 0, 0xb57445, 1.2 * t);
    drawEdgeWeave(x + 2, y + h, x + w - 2, y + h, segH, amp, 0, -1, 0.8, 0xb57445, 1.2 * t);

    // Sharp thorn spikes along corners & midpoints + glowing amethyst buds
    const thornPts = [
      { tx: x + w * 0.22, ty: y, nx: 0, ny: -1 },
      { tx: x + w * 0.78, ty: y, nx: 0, ny: -1 },
      { tx: x + w * 0.22, ty: y + h, nx: 0, ny: 1 },
      { tx: x + w * 0.78, ty: y + h, nx: 0, ny: 1 },
      { tx: x, ty: y + h * 0.5, nx: -1, ny: 0 },
      { tx: x + w, ty: y + h * 0.5, nx: 1, ny: 0 },
    ];
    for (const tp of thornPts) {
      g.fillStyle(0x4a2410, 1);
      g.fillTriangle(
        tp.tx - tp.ny * 2.5 * t,
        tp.ty + tp.nx * 2.5 * t,
        tp.tx + tp.ny * 2.5 * t,
        tp.ty - tp.nx * 2.5 * t,
        tp.tx + tp.nx * 5.2 * t,
        tp.ty + tp.ny * 5.2 * t
      );
      g.fillStyle(0xd99cff, 0.95);
      g.fillCircle(tp.tx + tp.nx * 0.6 * t, tp.ty + tp.ny * 0.6 * t, 2.1 * t);
    }

    // Crisp corner amethyst buds
    const corners = [
      [x + 4, y + 4],
      [x + w - 4, y + 4],
      [x + 4, y + h - 4],
      [x + w - 4, y + h - 4],
    ];
    for (const [cx, cy] of corners) {
      g.fillStyle(0x5c2491, 1);
      g.fillCircle(cx, cy, 4.2 * t);
      g.fillStyle(0xe3b8ff, 1);
      g.fillCircle(cx, cy, 2.1 * t);
    }
  }

  private attachBriarVineOverlay(container: Phaser.GameObjects.Container): void {
    if (container.getByName('briar-vine')) return;
    const vineSize = LAYOUT.tileSize - 3;
    const half = vineSize / 2;
    const vineWrap = this.add.container(0, 0).setName('briar-vine');

    // Subtle pulsing amethyst/brown halo so entangled tiles pop immediately on the board
    const vineGlow = this.add.graphics();
    vineGlow.fillStyle(0x7c2ae8, 0.16);
    vineGlow.fillRoundedRect(-half - 2, -half - 2, vineSize + 4, vineSize + 4, 12);
    vineGlow.lineStyle(4.5, 0xc77dff, 0.3);
    vineGlow.strokeRoundedRect(-half, -half, vineSize, vineSize, 10);

    const vineGfx = this.add.graphics();
    this.drawWovenBriarBorder(vineGfx, -half, -half, vineSize, vineSize, 10, 0.95);

    vineWrap.add([vineGlow, vineGfx]);
    vineWrap.setScale(0.3);
    container.add(vineWrap);

    this.tweens.add({
      targets: vineWrap,
      scale: 1,
      duration: 280,
      ease: 'Back.easeOut',
    });
    this.tweens.add({
      targets: vineGlow,
      alpha: { from: 0.45, to: 0.9 },
      duration: 980,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private spawnAllTileVisuals(): void {
    for (const c of this.tileContainers.values()) c.destroy();
    this.tileContainers.clear();

    for (const tile of this.board.getAllTiles()) {
      const { x, y } = this.gridToScreen(tile.row, tile.col);
      const container = this.createTileVisual(tile, x, y);
      container.setScale(0.65);
      container.setAlpha(0);
      this.tweens.add({
        targets: container,
        alpha: 1,
        scale: 1,
        delay: (tile.row + tile.col) * 16,
        duration: 210,
        ease: 'Back.easeOut',
      });
    }
  }

  private updateSelectionRing(): void {
    this.selectionRing.clear();
    if (!this.selectedPos) {
      this.selectionRing.setVisible(false);
      return;
    }
    const { x, y } = this.gridToScreen(this.selectedPos.row, this.selectedPos.col);
    const half = LAYOUT.tileSize / 2;
    this.selectionRing.lineStyle(4, THEME.goldBright, 1);
    this.selectionRing.strokeRoundedRect(
      x - half + 1,
      y - half + 1,
      LAYOUT.tileSize - 2,
      LAYOUT.tileSize - 2,
      10
    );
    this.selectionRing.lineStyle(2, 0xffffff, 0.85);
    this.selectionRing.strokeRoundedRect(
      x - half + 4,
      y - half + 4,
      LAYOUT.tileSize - 8,
      LAYOUT.tileSize - 8,
      8
    );
    this.selectionRing.setVisible(true);
  }

  // ---------------------------------------------------------------------------
  // UNIFIED POINTER / TOUCH INPUT (TAP-TO-SWAP, DRAG-TO-SWAP & ENEMY WATCHING)
  // ---------------------------------------------------------------------------

  private isInputLocked(): boolean {
    return this.isBusy || this.overlayActive || this.isAutoPaused;
  }

  private setBusy(busy: boolean): void {
    this.isBusy = busy;
    if (busy) {
      this.selectedPos = null;
      this.dragOriginPos = null;
      this.dragConsumed = false;
      this.tappedAlreadySelected = false;
      this.updateSelectionRing();
    }
  }

  private setupBoardPointerInput(): void {
    const dragThreshold = 20;

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      audioSynth.unlock();
      if (this.isInputLocked()) return;

      const pos = this.screenToGrid(pointer.x, pointer.y);
      if (!pos) {
        this.selectedPos = null;
        this.dragOriginPos = null;
        this.updateSelectionRing();
        return;
      }

      this.lookTowardBoardX(pointer.x, true);

      const tappedTile = this.board.getTile(pos.row, pos.col);

      this.dragOriginPos = pos;
      this.dragStartX = pointer.x;
      this.dragStartY = pointer.y;
      this.dragConsumed = false;
      this.tappedAlreadySelected = false;

      if (this.selectedPos) {
        if (this.selectedPos.row === pos.row && this.selectedPos.col === pos.col) {
          this.tappedAlreadySelected = true;
        } else if (this.board.areAdjacent(this.selectedPos, pos)) {
          const from = this.selectedPos;
          this.selectedPos = null;
          this.dragConsumed = true;
          this.updateSelectionRing();
          void this.attemptSwap(from, pos);
          return;
        } else {
          this.selectedPos = pos;
          this.updateSelectionRing();
          this.pulseTileAt(pos);
          if (tappedTile) audioSynth.playElementMove(tappedTile.element);
        }
      } else {
        this.selectedPos = pos;
        this.updateSelectionRing();
        this.pulseTileAt(pos);
        if (tappedTile) audioSynth.playElementMove(tappedTile.element);
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isInputLocked() && this.screenToGrid(pointer.x, pointer.y)) {
        this.lookTowardBoardX(pointer.x, pointer.isDown);
      }

      if (!pointer.isDown || !this.dragOriginPos || this.dragConsumed) return;
      if (this.isInputLocked()) return;

      const dx = pointer.x - this.dragStartX;
      const dy = pointer.y - this.dragStartY;
      if (Math.abs(dx) < dragThreshold && Math.abs(dy) < dragThreshold) return;

      const dr = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 1 : -1) : 0;
      const dc = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : -1) : 0;

      const target: GridPos = {
        row: this.dragOriginPos.row + dr,
        col: this.dragOriginPos.col + dc,
      };

      this.dragConsumed = true;
      this.selectedPos = null;
      this.updateSelectionRing();

      if (!this.board.isInBounds(target)) return;
      void this.attemptSwap(this.dragOriginPos, target);
    });

    const resetDrag = () => {
      if (this.tappedAlreadySelected && !this.dragConsumed && !this.isInputLocked()) {
        this.selectedPos = null;
        this.updateSelectionRing();
      }
      this.dragOriginPos = null;
      this.dragConsumed = false;
      this.tappedAlreadySelected = false;
    };

    this.input.on('pointerup', resetDrag);
    this.input.on('pointerupoutside', resetDrag);
  }

  private pulseTileAt(pos: GridPos): void {
    const tile = this.board.getTile(pos.row, pos.col);
    if (!tile) return;
    const container = this.tileContainers.get(tile.id);
    if (!container) return;
    this.tweens.add({
      targets: container,
      scale: 1.13,
      duration: 85,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  // ---------------------------------------------------------------------------
  // SWAP VALIDATION, INVALID BOUNCE-BACK, AUTO-FIRING SPECIALS & CASCADES
  // ---------------------------------------------------------------------------

  private async attemptSwap(a: GridPos, b: GridPos): Promise<void> {
    if (this.isBusy || this.overlayActive) return;

    const validation = this.board.validateSwap(a, b);
    if (validation.reason === 'out-of-bounds' || validation.reason === 'not-adjacent') {
      return;
    }

    const tileA = this.board.getTile(a.row, a.col);
    const tileB = this.board.getTile(b.row, b.col);
    if (!tileA || !tileB) return;

    const visA = this.tileContainers.get(tileA.id);
    const visB = this.tileContainers.get(tileB.id);
    if (!visA || !visB) return;

    // Frost-Locked (opaque ice) tiles cannot be swapped directly — play a subtle frost-thud & shake
    if (validation.reason === 'frost-locked') {
      audioSynth.playInvalidSwap();
      for (const [t, vis] of [
        [tileA, visA],
        [tileB, visB],
      ] as const) {
        if (t.isFrostLocked) {
          this.tweens.add({
            targets: vis,
            x: vis.x + 4,
            duration: 50,
            yoyo: true,
            repeat: 2,
          });
        }
      }
      this.triggerEnemyReaction('bad', 'Frozen!');
      return;
    }

    // Blinded / Sun-Glazed tiles cannot be swapped directly — pulse glare softly
    if (validation.reason === 'blinded') {
      audioSynth.playInvalidSwap();
      for (const [t, vis] of [
        [tileA, visA],
        [tileB, visB],
      ] as const) {
        if (t.isBlinded) {
          const gObj = vis.getByName('sun-glare');
          if (gObj) {
            this.tweens.add({
              targets: gObj,
              alpha: { from: 0.55, to: 1 },
              duration: 140,
              yoyo: true,
              repeat: 1,
            });
          }
        }
      }
      this.triggerEnemyReaction('bad', 'Blinded!');
      return;
    }

    const posA = this.gridToScreen(a.row, a.col);
    const posB = this.gridToScreen(b.row, b.col);
    this.lookTowardBoardX((posA.x + posB.x) / 2, true);

    this.setBusy(true);
    try {
      if (!validation.valid) {
        await Promise.all([
          this.tweenTo(visA, { x: posB.x, y: posB.y }, 92, 'Quad.easeOut'),
          this.tweenTo(visB, { x: posA.x, y: posA.y }, 92, 'Quad.easeOut'),
        ]);

        audioSynth.playInvalidSwap();
        this.triggerEnemyReaction('bad');

        await Promise.all([
          this.tweenTo(visA, { x: posA.x, y: posA.y }, 112, 'Back.easeOut'),
          this.tweenTo(visB, { x: posB.x, y: posB.y }, 112, 'Back.easeOut'),
        ]);
        return;
      }

      audioSynth.playElementMove(tileA.element);

      const swapContext: SwapContext = {
        from: a,
        to: b,
        axis: a.row === b.row ? 'horizontal' : 'vertical',
      };

      this.board.commitSwap(a, b);
      await Promise.all([
        this.tweenTo(visA, { x: posB.x, y: posB.y }, 96, 'Quad.easeInOut'),
        this.tweenTo(visB, { x: posA.x, y: posA.y }, 96, 'Quad.easeInOut'),
      ]);

      await this.resolveMatchesAndCascades(
        validation.matches,
        true,
        swapContext,
        validation.directSpecialTriggers
      );
    } finally {
      this.setBusy(false);
    }
  }

  private async resolveMatchesAndCascades(
    initialMatches: MatchGroup[],
    consumeEnemyTurn: boolean,
    initialSwapContext: SwapContext | null = null,
    initialDirectSpecials: GridPos[] = []
  ): Promise<void> {
    let matches = initialMatches;
    let swapCtx = initialSwapContext;
    let directSpecials = initialDirectSpecials;
    let comboStep = 0;
    let totalObjectiveHits = 0;
    let totalSpecialsFired = 0;
    let totalTilesCleared = 0;
    let staggeringWeaveTriggered = false;
    const pendingOrbPromises: Promise<void>[] = [];

    while (matches.length > 0 || directSpecials.length > 0) {
      const plan = this.board.planMatchResolution(matches, swapCtx, directSpecials);
      swapCtx = null;
      directSpecials = [];

      if (plan.specialTriggers.length > 0) {
        totalSpecialsFired += plan.specialTriggers.length;
        await this.animateSpecialTriggers(plan.specialTriggers);
      }

      if (matches.length > 0) {
        const primaryEl = matches[0].element;
        audioSynth.playMatch(comboStep, plan.positionsToClear.length, primaryEl);

        // The Weaver's Passive — Staggering Weave: 50% chance on 4+ match to delay enemy +1 turn (max +1/move)
        const hasFourPlusMatch = matches.some((m) => m.positions.length >= 4);
        if (
          !staggeringWeaveTriggered &&
          hasFourPlusMatch &&
          !this.rpgState.isEncounterComplete() &&
          Math.random() < 0.5
        ) {
          staggeringWeaveTriggered = true;
          this.rpgState.turnsUntilEnemyAction += 1;
          this.refreshEnemyIntent();
          this.spawnFloatingText(94, 58, '+1 TURN', '#ffe082', 18);
        }
      }

      // CRITICAL Chapter 2 Rule:
      // 1) If a Blinded tile is directly part of a match (3, 4, 5, etc.), ONLY break its blind — do NOT remove the tile!
      // 2) Orthogonally adjacent Blinded tiles also have their blind broken without being removed.
      // 3) For special trigger tiles -> strip glare ONLY (do NOT destroy/collect the underlying tile in the same hit!).
      const regularMatchPositions = matches.flatMap((m) => m.positions);
      const directMatchFreed = this.board.stripGlareAtPositions(regularMatchPositions);
      const adjacentFreed = this.board.clearAdjacentGlare(regularMatchPositions);
      const specialTargets = plan.specialTriggers.flatMap((tr) => tr.affectedPositions);
      const specialFreed =
        specialTargets.length > 0 ? this.board.stripGlareAtPositions(specialTargets) : [];
      const allFreedGlare = [...directMatchFreed, ...adjacentFreed, ...specialFreed];
      const freedPosKeys = new Set(allFreedGlare.map((t) => `${t.row},${t.col}`));
      if (allFreedGlare.length > 0) {
        this.animateGlareCleared(allFreedGlare);
      }

      const positionsToRemove =
        freedPosKeys.size > 0
          ? plan.positionsToClear.filter((p) => !freedPosKeys.has(`${p.row},${p.col}`))
          : plan.positionsToClear;
      const clearedTiles = this.board.clearPositions(positionsToRemove, {
        stripGlareOnly: true,
      });
      // Chapter 3: Crack any orthogonally adjacent Frost-Locked ice blocks
      const adjacentFrostFreed = this.board.clearAdjacentFrost([
        ...regularMatchPositions,
        ...specialTargets,
      ]);
      if (adjacentFrostFreed.length > 0) {
        this.animateFrostCleared(adjacentFrostFreed);
      }
      const wasBriarFrozen = this.rpgState.briarFreezeActive;
      const wasGlareFrozen = this.rpgState.glareFreezeActive;
      const clearedBriars = clearedTiles.filter((t) => t.isBriarEntangled);
      if (clearedBriars.length > 0) {
        audioSynth.playGuardianVoice('tangled-briar-golem', 'damaged');
      }

      const { objectiveImpacts } = this.rpgState.recordClearedTiles(clearedTiles);
      const glareImpacts =
        allFreedGlare.length > 0 ? this.rpgState.recordGlareCleared(allFreedGlare) : [];
      const allImpacts = [...objectiveImpacts, ...glareImpacts];
      totalObjectiveHits += allImpacts.length;
      totalTilesCleared +=
        clearedTiles.length + allFreedGlare.length + adjacentFrostFreed.length;

      // Sync briar & boss glare freeze state immediately after clearing tiles
      this.rpgState.briarFreezeActive = this.board.hasBriarEntangledTiles();
      if (wasGlareFrozen) {
        this.rpgState.glareFreezeActive = this.board.hasBlindedTiles();
        if (!this.rpgState.glareFreezeActive) {
          audioSynth.playSpell('light');
          this.spawnBoonCallout(GAME_WIDTH / 2, LAYOUT.boardCenterY - 24, 'GLARE SHATTERED!', '#ffe082', 30);
          this.refreshObjectiveBadges();
        }
      }
      if (wasBriarFrozen && !this.rpgState.briarFreezeActive) {
        audioSynth.playSpell('spirit');
        this.spawnBoonCallout(GAME_WIDTH / 2, LAYOUT.boardCenterY - 24, 'BRIARS CLEARED!', '#a4ffcb', 30);
        this.refreshObjectiveBadges();
        this.pulseObjectiveBadgesOnUnlock();
      }

      // Start clearing animation immediately, then overlap gravity refill for lighter, snappier feel
      const clearPromise = this.animateClearedTiles(clearedTiles);
      await this.delay(75);

      if (allImpacts.length > 0) {
        const targetHpPct = this.rpgState.getEnemyHpPercent();
        pendingOrbPromises.push(this.launchObjectiveOrbs(allImpacts, targetHpPct));
      }

      this.refreshAllUi(false);
      await Promise.all([clearPromise, this.applyGravityAndAnimateRefill()]);

      // Chapter 3: Collect any Lantern drop-objective tiles that reached the bottom row
      const collectedLanterns = this.board.collectBottomRowLanterns();
      if (collectedLanterns.length > 0) {
        totalTilesCleared += collectedLanterns.length;
        const lanternImpacts = this.rpgState.recordLanternsCollected(collectedLanterns);
        await this.animateLanternsCollected(collectedLanterns);
        if (lanternImpacts.length > 0) {
          const targetHpPct = this.rpgState.getEnemyHpPercent();
          pendingOrbPromises.push(this.launchObjectiveOrbs(lanternImpacts, targetHpPct));
        }
        await this.applyGravityAndAnimateRefill();
        this.refreshAllUi(false);
      }

      matches = this.board.findMatches();
      comboStep++;
    }

    if (pendingOrbPromises.length > 0) {
      await Promise.all(pendingOrbPromises);
    }

    // Candy Crush-style unobtrusive fantasy combo streak callout (8+ tiles cleared in one move)
    if (totalTilesCleared >= 8) {
      this.playComboStreakCallout(totalTilesCleared);
    }

    this.animateEnemyHpBarTo(this.rpgState.getEnemyHpPercent(), 120);
    this.refreshAllUi(false);

    if (this.rpgState.isEncounterComplete()) {
      await this.delay(160);
      this.handleEncounterVictory();
      return;
    }

    // Wave-based Glare Respawn (Chapter 2 Signature Board Twist — Max 3 waves total per encounter!)
    await this.maybeTriggerNextGlareWave();

    // Trigger Phase 2 evolutions right after the FIRST objective completes!
    const enc = this.rpgState.getCurrentEncounter();
    if (this.currentStage.isBoss && this.rpgState.bossPhase === 1) {
      const completedCount = this.rpgState.objectives.filter((o) => o.current >= o.target).length;
      if (completedCount >= 1) {
        if (enc?.id === 'tangled-briar-golem') {
          await this.triggerBriarBossPhase2();
        } else if (enc?.id === 'solstice-roc') {
          await this.triggerSolsticeRocPhase2();
        }
      }
    }

    // Chapter 2 Signature Passive — Refracted Glare (rolls once per damaging move!)
    if (
      totalObjectiveHits > 0 &&
      enc?.passiveName === 'Refracted Glare' &&
      !this.rpgState.isEncounterComplete() &&
      !this.rpgState.isHeroDefeated() &&
      Math.random() < this.rpgState.currentReflectChance
    ) {
      const reflectDmg = Math.max(2, totalObjectiveHits * 2);
      await this.playRefractedGlareBeam(reflectDmg);
      this.refreshHeroBars();
      if (this.rpgState.isHeroDefeated()) {
        await this.delay(240);
        this.showDefeatOverlay();
        return;
      }
    }

    // Chapter 3 Signature Passive — Rime Sheen (rolls once per damaging move!)
    if (
      totalObjectiveHits > 0 &&
      (enc?.passiveId === 'rime-sheen' || enc?.passiveName === 'Rime Sheen') &&
      !this.rpgState.isEncounterComplete() &&
      !this.rpgState.isHeroDefeated() &&
      Math.random() < this.rpgState.currentRimeChance
    ) {
      const frostCount = enc.passiveFrostCount ?? 2;
      const frozen = this.board.frostRandomTiles(
        frostCount,
        enc.icedObjectiveElement ?? []
      );
      if (frozen.length > 0) {
        await this.playRimeSheenTrigger(frozen);
      }
    }

    const isGoodMove = totalObjectiveHits > 0 || totalSpecialsFired > 0 || comboStep >= 2;
    let enemyAttacked = false;

    if (consumeEnemyTurn) {
      const tick = this.rpgState.tickEnemyTurn();
      this.refreshEnemyIntent();
      this.refreshSpellButtons();

      if (tick.attacked && tick.outcome) {
        enemyAttacked = true;
        await this.animateEnemyAttack(tick.outcome);
        this.refreshHeroBars();

        if (tick.outcome.heroDefeated) {
          await this.delay(240);
          this.showDefeatOverlay();
          return;
        }
        if (tick.outcome.hpDamage > 0) {
          this.triggerEnemyReaction('bad', 'Gotcha!');
        } else {
          this.triggerEnemyReaction('good', 'Blocked?!');
        }
      }
    }

    if (!enemyAttacked) {
      if (isGoodMove) {
        this.triggerEnemyReaction(
          'good',
          totalSpecialsFired > 0 ? 'Whoa!!' : totalObjectiveHits > 0 ? 'Gah!' : 'Hey!'
        );
      } else {
        this.triggerEnemyReaction('neutral');
      }
    }

    if (!this.board.hasValidMoves()) {
      this.showBanner('Forest winds reshuffle the currents...');
      await this.delay(350);
      await this.performBoardReshuffle();
    }
  }

  private handleEncounterVictory(): void {
    if (this.overlayActive) return;
    this.overlayActive = true;
    audioSynth.setMusicTrack('victory');
    audioSynth.playVictory();

    // If this stage has an Ending Scene (e.g., Stage 1-8 Chapter Boss), play the dialogue first!
    if (this.currentStage.endingDialogue && this.currentStage.endingDialogue.length > 0) {
      this.activeDialogue = new DialogueModal(this, {
        headerLabel: `Chapter ${this.currentStage.chapterNumber} Complete!`,
        lines: this.currentStage.endingDialogue,
        finalPrompt: 'Finish Chapter ▸',
        onComplete: () => {
          this.activeDialogue = undefined;
          this.showVictoryOverlay(true);
        },
      });
      return;
    }

    this.showVictoryOverlay(false);
  }

  // ---------------------------------------------------------------------------
  // AUTO-FIRING SPECIAL EFFECTS (MAGIC MISSILE & WARP BOMB)
  // ---------------------------------------------------------------------------

  private async animateSpecialTriggers(triggers: SpecialTriggerEvent[]): Promise<void> {
    const fxPromises = triggers.map((trig) => {
      if (trig.special === 'weave-moth') {
        return this.playWeaveMothFx(trig);
      }
      if (trig.special === 'elemental-bloom') {
        return this.playElementalBloomFx(trig);
      }
      if (trig.special === 'radial-pulse' || trig.special === 'warp-bomb') {
        return this.playRadialPulseFx(trig);
      }
      return this.playMagicMissileFx(trig);
    });
    await Promise.all(fxPromises);
  }

  /**
   * 2x2 Square Match -> WEAVE MOTH:
   * Spawns a luminous winged moth woven from Tapestry threads that flutters in a calm,
   * curved arc to 1 active unfinished objective tile, clears it, grants +2 bonus mana
   * in the matched element's color, and sends an objective orb up to the Corruption Bar.
   */
  private async playWeaveMothFx(trig: SpecialTriggerEvent): Promise<void> {
    const origin = this.gridToScreen(trig.row, trig.col);
    const meta = ELEMENT_META[trig.element];

    audioSynth.playSpell(trig.element);
    this.spawnFloatingText(origin.x, origin.y - 26, 'WEAVE MOTH!', meta.colorHex, 21);

    // Grant +2 bonus mana in the matched element's color (capped at 20)
    this.rpgState.mana[trig.element] = Math.min(20, this.rpgState.mana[trig.element] + 2);
    this.refreshSpellButtons();

    // Pick 1 remaining tile matching an unfinished active objective (fallback: random tile)
    const unfinishedElements = new Set(
      this.rpgState.objectives.filter((o) => o.current < o.target).map((o) => o.element)
    );
    const objectiveCandidates: GridPos[] = [];
    const fallbackCandidates: GridPos[] = [];
    for (let r = 0; r < LAYOUT.gridRows; r++) {
      for (let c = 0; c < LAYOUT.gridCols; c++) {
        const tile = this.board.getTile(r, c);
        if (!tile) continue;
        if (r === trig.row && c === trig.col) continue;
        fallbackCandidates.push({ row: r, col: c });
        if (unfinishedElements.has(tile.element)) {
          objectiveCandidates.push({ row: r, col: c });
        }
      }
    }
    const pool = objectiveCandidates.length > 0 ? objectiveCandidates : fallbackCandidates;
    const targetPos = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
    const dest = targetPos ? this.gridToScreen(targetPos.row, targetPos.col) : { x: origin.x, y: origin.y - 90 };

    // Build luminous winged Tapestry moth sprite
    const moth = this.add.container(origin.x, origin.y).setDepth(52).setScale(0.4);
    const leftWing = this.add.graphics();
    leftWing.fillStyle(meta.glowNum, 0.92);
    leftWing.fillEllipse(-14, -4, 24, 15);
    leftWing.fillEllipse(-10, 7, 16, 10);
    leftWing.lineStyle(2, 0xfff5cc, 0.95);
    leftWing.strokeEllipse(-14, -4, 24, 15);
    const rightWing = this.add.graphics();
    rightWing.fillStyle(meta.glowNum, 0.92);
    rightWing.fillEllipse(14, -4, 24, 15);
    rightWing.fillEllipse(10, 7, 16, 10);
    rightWing.lineStyle(2, 0xfff5cc, 0.95);
    rightWing.strokeEllipse(14, -4, 24, 15);
    const body = this.add.graphics();
    body.fillStyle(0xfff5d6, 1);
    body.fillEllipse(0, 0, 7, 18);
    const glow = this.add
      .image(0, 0, 'fx-orb')
      .setScale(1.6)
      .setTint(meta.glowNum)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.75);
    moth.add([glow, leftWing, rightWing, body]);

    // Delicate wing-flutter tween
    const flapTween = this.tweens.add({
      targets: [leftWing, rightWing],
      scaleX: { from: 1, to: 0.32 },
      duration: 95,
      yoyo: true,
      repeat: -1,
    });

    await this.tweenTo(moth, { scale: 1.08 }, 150, 'Back.easeOut');

    // Calm curved flight arc with golden sparkle particles
    const ctrlX = (origin.x + dest.x) / 2 + (origin.x < dest.x ? -54 : 54);
    const ctrlY = Math.min(origin.y, dest.y) - 68;
    const state = { t: 0 };

    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: state,
        t: 1,
        duration: 640,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const u = 1 - state.t;
          moth.x = u * u * origin.x + 2 * u * state.t * ctrlX + state.t * state.t * dest.x;
          moth.y = u * u * origin.y + 2 * u * state.t * ctrlY + state.t * state.t * dest.y;
          if (Math.random() < 0.55) {
            const sp = this.add
              .image(moth.x + Phaser.Math.Between(-8, 8), moth.y + Phaser.Math.Between(-6, 6), 'fx-spark')
              .setScale(Phaser.Math.FloatBetween(0.28, 0.52))
              .setTint(0xffe178)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(50);
            this.tweens.add({
              targets: sp,
              alpha: 0,
              scale: 0.06,
              duration: 380,
              onComplete: () => sp.destroy(),
            });
          }
        },
        onComplete: () => resolve(),
      });
    });

    flapTween.stop();
    this.spawnMatchBurst(dest.x, dest.y, meta.glowNum, 10);
    moth.destroy();

    if (targetPos) {
      const targetTile = this.board.getTile(targetPos.row, targetPos.col);
      if (targetTile) {
        const cleared = this.board.clearPositions([targetPos]);
        const { objectiveImpacts } = this.rpgState.recordClearedTiles(cleared);
        await this.animateClearedTiles(cleared);
        if (objectiveImpacts.length > 0) {
          void this.launchObjectiveOrbs(objectiveImpacts, this.rpgState.getEnemyHpPercent());
        }
        this.refreshAllUi(false);
      }
    }
  }

  /**
   * Match-4 Line Breaker -> Full Edge-to-Edge Elemental Weave:
   * Sweeps cleanly from one edge of the board to the exact opposite edge in rich,
   * true elemental color (no white washout pass!).
   */
  private async playMagicMissileFx(trig: SpecialTriggerEvent): Promise<void> {
    const origin = this.gridToScreen(trig.row, trig.col);
    const meta = ELEMENT_META[trig.element];
    const isHorizontal = trig.special === 'missile-h';

    audioSynth.playMissileBlast();
    this.cameras.main.shake(240, 0.004);

    this.spawnFloatingText(
      origin.x,
      origin.y - 26,
      isHorizontal ? 'ELEMENTAL WEAVE ◀▶' : 'ELEMENTAL WEAVE ▲▼',
      meta.colorHex,
      19
    );

    const startCoord = isHorizontal ? BOARD_LEFT : BOARD_TOP;
    const endCoord = startCoord + BOARD_INNER_SIZE;
    const fixedCoord = isHorizontal ? origin.y : origin.x;

    const ribbonGfx = this.add.graphics().setDepth(42);
    const glowHead = this.add
      .image(isHorizontal ? startCoord : fixedCoord, isHorizontal ? fixedCoord : startCoord, 'fx-orb')
      .setScale(1.15)
      .setTint(meta.glowNum)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(45);

    const progress = { t: 0 };

    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: progress,
        t: 1,
        duration: 590,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          ribbonGfx.clear();
          const headCoord = Phaser.Math.Linear(startCoord, endCoord, progress.t);
          const samples = 30;
          const phase = progress.t * Math.PI * 4.5;
          const fade = 1 - Math.max(0, (progress.t - 0.85) / 0.15) * 0.35;

          const drawStrand = (width: number, color: number, alpha: number, amp: number, sign: number) => {
            ribbonGfx.lineStyle(width, color, alpha * fade);
            ribbonGfx.beginPath();
            for (let s = 0; s <= samples; s++) {
              const f = s / samples;
              const along = Phaser.Math.Linear(startCoord, headCoord, f);
              const wave = Math.sin(f * Math.PI * 5 + phase) * amp * sign * Math.sin(f * Math.PI);
              const px = isHorizontal ? along : fixedCoord + wave;
              const py = isHorizontal ? fixedCoord + wave : along;
              if (s === 0) ribbonGfx.moveTo(px, py);
              else ribbonGfx.lineTo(px, py);
            }
            ribbonGfx.strokePath();
          };

          // Soft outer glow + two intertwined true-color woven strands (NO white washout!)
          drawStrand(14, meta.colorNum, 0.45, 9, 1);
          drawStrand(7, meta.colorNum, 0.95, 13, 1);
          drawStrand(4, meta.glowNum, 0.95, 13, -1);

          const tipX = isHorizontal ? headCoord : fixedCoord;
          const tipY = isHorizontal ? fixedCoord : headCoord;
          glowHead.setPosition(tipX, tipY);

          if (Math.random() < 0.55) {
            const mote = this.add
              .image(
                tipX + Phaser.Math.Between(-10, 10),
                tipY + Phaser.Math.Between(-10, 10),
                'fx-spark'
              )
              .setScale(Phaser.Math.FloatBetween(0.32, 0.6))
              .setTint(Math.random() < 0.5 ? meta.colorNum : meta.glowNum)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(46);
            this.tweens.add({
              targets: mote,
              alpha: 0,
              scale: 0.06,
              y: mote.y - 12,
              duration: 400,
              ease: 'Sine.easeOut',
              onComplete: () => mote.destroy(),
            });
          }
        },
        onComplete: () => {
          glowHead.destroy();
          this.tweens.add({
            targets: ribbonGfx,
            alpha: 0,
            duration: 280,
            ease: 'Sine.easeOut',
            onComplete: () => {
              ribbonGfx.destroy();
              resolve();
            },
          });
        },
      });
    });
  }

  /**
   * T-Shape / L-Shape Match -> Radial Pulse:
   * Slow-moving swirling ray of light spiraling outward from the center tile (~2.5 revolutions
   * over ~850ms) colored in the matched element's true hues before softly flaring the 3x3 area.
   */
  private async playRadialPulseFx(trig: SpecialTriggerEvent): Promise<void> {
    const origin = this.gridToScreen(trig.row, trig.col);
    const meta = ELEMENT_META[trig.element];

    audioSynth.playWarpBomb();
    this.spawnFloatingText(origin.x, origin.y - 26, 'RADIAL PULSE', meta.colorHex, 20);
    this.cameras.main.shake(220, 0.004);

    const trailGfx = this.add.graphics().setDepth(44);
    const headHalo = this.add
      .image(origin.x, origin.y, 'fx-orb')
      .setScale(2.1)
      .setTint(meta.colorNum)
      .setAlpha(0.55)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(45);
    const headOrb = this.add
      .image(origin.x, origin.y, 'fx-orb')
      .setScale(1.45)
      .setTint(meta.glowNum)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(46);

    const maxRadius = 1.35 * LAYOUT.tileSize;
    const totalAngle = Math.PI * 2 * 2.5;
    const points: { x: number; y: number }[] = [];
    const progress = { t: 0 };

    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: progress,
        t: 1,
        duration: 1150,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const r = maxRadius * progress.t;
          const ang = totalAngle * progress.t;
          const px = origin.x + Math.cos(ang) * r;
          const py = origin.y + Math.sin(ang) * r;
          points.push({ x: px, y: py });
          headHalo.setPosition(px, py);
          headOrb.setPosition(px, py);

          trailGfx.clear();
          if (points.length > 1) {
            // Wide soft outer glow ribbon
            trailGfx.lineStyle(20, meta.colorNum, 0.48);
            trailGfx.beginPath();
            trailGfx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) {
              trailGfx.lineTo(points[i].x, points[i].y);
            }
            trailGfx.strokePath();

            // Rich saturated mid ribbon
            trailGfx.lineStyle(12, meta.colorNum, 0.85);
            trailGfx.beginPath();
            trailGfx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) {
              trailGfx.lineTo(points[i].x, points[i].y);
            }
            trailGfx.strokePath();

            // Luminous inner ray core
            trailGfx.lineStyle(6.5, meta.glowNum, 1);
            trailGfx.beginPath();
            trailGfx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) {
              trailGfx.lineTo(points[i].x, points[i].y);
            }
            trailGfx.strokePath();
          }

          if (Math.random() < 0.72) {
            const sp = this.add
              .image(px, py, 'fx-spark')
              .setScale(Phaser.Math.FloatBetween(0.4, 0.78))
              .setTint(Math.random() < 0.5 ? meta.colorNum : meta.glowNum)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(45);
            this.tweens.add({
              targets: sp,
              alpha: 0,
              scale: 0.08,
              duration: 500,
              ease: 'Sine.easeOut',
              onComplete: () => sp.destroy(),
            });
          }
        },
        onComplete: () => {
          headHalo.destroy();
          headOrb.destroy();
          const flare = this.add
            .image(origin.x, origin.y, 'fx-orb')
            .setScale(1.0)
            .setTint(meta.glowNum)
            .setAlpha(0.92)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(47);
          this.tweens.add({
            targets: flare,
            scale: 5.2,
            alpha: 0,
            duration: 520,
            ease: 'Sine.easeOut',
            onComplete: () => flare.destroy(),
          });
          this.tweens.add({
            targets: trailGfx,
            alpha: 0,
            duration: 380,
            ease: 'Sine.easeOut',
            onComplete: () => {
              trailGfx.destroy();
              resolve();
            },
          });
        },
      });
    });
  }

  /**
   * Straight 5+ Match -> Elemental Bloom:
   * Ignites 5 glowing elemental orbs (Fire, Water, Earth, Spirit, Light) orbiting a pulsing
   * central Tapestry glow (~450ms), then launches curved woven luminous threads outward to
   * every affected tile as the orbs expand and fade away.
   */
  private async playElementalBloomFx(trig: SpecialTriggerEvent): Promise<void> {
    const origin = this.gridToScreen(trig.row, trig.col);
    const meta = ELEMENT_META[trig.element];
    const elementalColors = [
      0xe62247, // Fire
      0x1273f5, // Water
      0x0fc26c, // Earth
      0x8a2be2, // Spirit
      0xf5a607, // Light
    ];

    audioSynth.playSpell(trig.element);
    this.spawnFloatingText(origin.x, origin.y - 28, 'ELEMENTAL BLOOM', '#ffe885', 21);

    // 1. Gather 5 glowing elemental orbs in a tight ring around the pulsing center glow
    const orbRing = this.add.container(origin.x, origin.y).setDepth(48);
    const centerGlow = this.add
      .image(0, 0, 'fx-orb')
      .setScale(0.6)
      .setTint(meta.glowNum)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0);
    orbRing.add(centerGlow);

    const orbNodes: Phaser.GameObjects.Container[] = [];
    const radius = 28;
    const ignitionPromises: Promise<void>[] = [
      this.tweenTo(centerGlow, { scale: 2.35, alpha: 0.72 }, 420, 'Sine.easeOut'),
      this.tweenTo(orbRing, { angle: 54 }, 450, 'Sine.easeInOut'),
    ];

    elementalColors.forEach((col, i) => {
      const ang = (Math.PI * 2 * i) / elementalColors.length - Math.PI / 2;
      const orbNode = this.add
        .container(Math.cos(ang) * radius, Math.sin(ang) * radius)
        .setScale(0.15)
        .setAlpha(0);

      const outerHalo = this.add
        .image(0, 0, 'fx-orb')
        .setScale(1.15)
        .setTint(col)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.85);
      const midGlow = this.add
        .image(0, 0, 'fx-orb')
        .setScale(0.62)
        .setTint(col)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(1);
      const core = this.add
        .graphics();
      core.fillStyle(0xffffff, 0.96);
      core.fillCircle(0, 0, 5.5);

      orbNode.add([outerHalo, midGlow, core]);
      orbRing.add(orbNode);
      orbNodes.push(orbNode);

      ignitionPromises.push(
        new Promise<void>((resolve) => {
          this.tweens.add({
            targets: orbNode,
            scale: 1,
            alpha: 1,
            delay: i * 45,
            duration: 270,
            ease: 'Back.easeOut',
            onComplete: () => resolve(),
          });
        })
      );
    });

    await Promise.all(ignitionPromises);

    // 2. Softly expand & fade the 5 orbs + ring while curved woven luminous threads shoot outward
    const ringFadePromise = new Promise<void>((resolve) => {
      this.tweens.add({
        targets: orbRing,
        scale: 1.48,
        angle: orbRing.angle + 65,
        alpha: 0,
        duration: 560,
        ease: 'Cubic.easeOut',
        onComplete: () => resolve(),
      });
    });

    const targets = trig.affectedPositions.filter((p) => p.row !== trig.row || p.col !== trig.col);
    const threadPromises = targets.map((pos, idx) => {
      const dest = this.gridToScreen(pos.row, pos.col);
      const threadCol = elementalColors[idx % elementalColors.length];
      const ctrlX = (origin.x + dest.x) / 2 + (idx % 2 === 0 ? -48 : 48);
      const ctrlY = (origin.y + dest.y) / 2 - 42;
      const state = { t: 0 };

      const tip = this.add
        .image(origin.x, origin.y, 'fx-spark')
        .setScale(0.65)
        .setTint(threadCol)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(50);
      const arcG = this.add.graphics().setDepth(47);

      return new Promise<void>((resolve) => {
        this.tweens.add({
          targets: state,
          t: 1,
          delay: idx * 35,
          duration: 540,
          ease: 'Sine.easeInOut',
          onUpdate: () => {
            const u = 1 - state.t;
            const px = u * u * origin.x + 2 * u * state.t * ctrlX + state.t * state.t * dest.x;
            const py = u * u * origin.y + 2 * u * state.t * ctrlY + state.t * state.t * dest.y;
            tip.setPosition(px, py);

            arcG.clear();
            arcG.lineStyle(4, threadCol, 0.85);
            arcG.beginPath();
            const steps = 16;
            for (let s = 0; s <= steps; s++) {
              const f = (s / steps) * state.t;
              const fu = 1 - f;
              const ax = fu * fu * origin.x + 2 * fu * f * ctrlX + f * f * dest.x;
              const ay = fu * fu * origin.y + 2 * fu * f * ctrlY + f * f * dest.y;
              if (s === 0) arcG.moveTo(ax, ay);
              else arcG.lineTo(ax, ay);
            }
            arcG.strokePath();

            if (Math.random() < 0.45) {
              const sp = this.add
                .image(px, py, 'fx-orb')
                .setScale(Phaser.Math.FloatBetween(0.24, 0.45))
                .setTint(threadCol)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(49);
              this.tweens.add({
                targets: sp,
                alpha: 0,
                scale: 0.05,
                duration: 320,
                onComplete: () => sp.destroy(),
              });
            }
          },
          onComplete: () => {
            tip.destroy();
            this.spawnMatchBurst(dest.x, dest.y, threadCol, 8);
            this.tweens.add({
              targets: arcG,
              alpha: 0,
              duration: 240,
              onComplete: () => {
                arcG.destroy();
                resolve();
              },
            });
          },
        });
      });
    });

    await Promise.all([ringFadePromise, ...threadPromises]);
    orbRing.destroy();
  }

  private async animateClearedTiles(tiles: TileData[]): Promise<void> {
    const animations: Promise<void>[] = [];

    for (const tile of tiles) {
      const { x, y } = this.gridToScreen(tile.row, tile.col);
      const meta = ELEMENT_META[tile.element];

      const container = this.tileContainers.get(tile.id);
      if (tile.isBriarEntangled && container) {
        // Purposeful cozy briar-unraveling animation: detach vine onto scene so it unwinds visibly above the board
        this.playBriarUnravelAnimation(x, y, container);
        this.tileContainers.delete(tile.id);
        // Deliberate 280ms delay so players clearly see the braided vine unwinding off the gem before it pops
        animations.push(
          this.delay(280).then(() => {
            this.spawnMatchBurst(x, y, meta.glowNum, 5);
            return this.tweenTo(container, { scale: 1.18, alpha: 0 }, 240, 'Quad.easeOut').then(() => {
              container.destroy();
            });
          })
        );
        continue;
      }

      this.spawnMatchBurst(x, y, meta.glowNum, 5);
      if (container) {
        this.tileContainers.delete(tile.id);
        animations.push(
          this.tweenTo(container, { scale: 1.24, alpha: 0 }, 195, 'Quad.easeOut').then(() => {
            container.destroy();
          })
        );
      }
    }

    await Promise.all(animations);
  }

  /**
   * Cozy, purposeful Briar-unraveling animation (~560ms):
   * - Loosens, expands slightly, and gently untwists the braided vine frame away from the gem.
   * - Emits outward-curling amethyst-gold & emerald tendrils plus leaf/spark specks.
   * - Plays a soft wooden snap & vine-release chime.
   */
  private playBriarUnravelAnimation(
    x: number,
    y: number,
    tileContainer: Phaser.GameObjects.Container
  ): void {
    audioSynth.playBriarUnravel();

    const vineNode = tileContainer.getByName('briar-vine') as Phaser.GameObjects.Container | null;
    if (vineNode) {
      tileContainer.remove(vineNode, false);
      // Re-add directly to the scene display list so Phaser keeps rendering it above the board mask & tiles!
      this.add.existing(vineNode);
      vineNode.setPosition(x, y).setDepth(42).setAlpha(1).setScale(1);

      const twistDir = Phaser.Math.Between(0, 1) === 0 ? 1 : -1;
      // Deliberate two-stage unwind (~650ms total): loosen (1.0 -> 1.12), then expand & fade smoothly to 0
      this.tweens.add({
        targets: vineNode,
        scale: 1.12,
        angle: twistDir * 10,
        duration: 140,
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: vineNode,
            scale: 1.48,
            angle: twistDir * 42,
            alpha: 0,
            duration: 510,
            ease: 'Cubic.easeOut',
            onComplete: () => vineNode.destroy(),
          });
        },
      });
    }

    // Outward-curling amethyst, emerald & gold vine tendrils unwinding from tile center
    const tendrilColors = [0x8a2be2, 0x0fc26c, 0xffe082, 0x8a2be2];
    const tendrilCount = 4;
    const tendrilGfx = this.add.graphics().setDepth(43);
    const anim = { t: 0 };
    this.tweens.add({
      targets: anim,
      t: 1,
      duration: 640,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        tendrilGfx.clear();
        const alpha = 1 - anim.t;
        const reach = 12 + anim.t * 48;
        for (let i = 0; i < tendrilCount; i++) {
          const baseAngle = (Math.PI * 2 * i) / tendrilCount + anim.t * 1.25;
          const color = tendrilColors[i % tendrilColors.length];
          tendrilGfx.lineStyle(3.4 * (1 - anim.t * 0.45), color, alpha * 0.94);
          tendrilGfx.beginPath();
          const steps = 10;
          for (let s = 0; s <= steps; s++) {
            const frac = s / steps;
            const r = frac * reach;
            const spiral = baseAngle + frac * 1.3;
            const px = x + Math.cos(spiral) * r;
            const py = y + Math.sin(spiral) * r;
            if (s === 0) tendrilGfx.moveTo(px, py);
            else tendrilGfx.lineTo(px, py);
          }
          tendrilGfx.strokePath();
        }
      },
      onComplete: () => tendrilGfx.destroy(),
    });

    // Small burst of amethyst, emerald & gold leaf specks / sparks
    const speckColors = [0x8a2be2, 0x0fc26c, 0xffe082];
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + Phaser.Math.FloatBetween(-0.2, 0.2);
      const dist = Phaser.Math.FloatBetween(28, 58);
      const color = speckColors[i % speckColors.length];
      const speck = this.add
        .image(x, y, i % 3 === 0 ? 'fx-spark' : 'fx-orb')
        .setScale(Phaser.Math.FloatBetween(0.3, 0.52))
        .setTint(color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(44);

      this.tweens.add({
        targets: speck,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist - Phaser.Math.FloatBetween(6, 18),
        angle: Phaser.Math.Between(-90, 90),
        alpha: 0,
        scale: 0.04,
        duration: Phaser.Math.Between(520, 660),
        ease: 'Quad.easeOut',
        onComplete: () => speck.destroy(),
      });
    }
  }

  /**
   * Pulses the top objective badges when the final Briar-entangled tile unravels and unlocks them.
   */
  private pulseObjectiveBadgesOnUnlock(): void {
    for (const badge of this.objectiveBadges) {
      const c = badge.container;
      this.tweens.add({
        targets: c,
        scale: { from: 1.0, to: 1.14 },
        duration: 240,
        yoyo: true,
        ease: 'Back.easeOut',
      });
      // Soft emerald-gold halo flash behind the badge
      const halo = this.add
        .graphics()
        .setDepth(Math.max(0, c.depth - 1));
      halo.lineStyle(5, 0xffe082, 0.85);
      halo.strokeRoundedRect(c.x - 4, c.y - 4, badge.width + 8, badge.height + 8, 16);
      halo.lineStyle(3, 0x0fc26c, 0.75);
      halo.strokeRoundedRect(c.x - 8, c.y - 8, badge.width + 16, badge.height + 16, 19);
      this.tweens.add({
        targets: halo,
        alpha: 0,
        duration: 580,
        ease: 'Quad.easeOut',
        onComplete: () => halo.destroy(),
      });
    }
  }

  private spawnMatchBurst(x: number, y: number, tint: number, count = 6): void {
    spawnParticleBurst(this, x, y, tint, count);
  }

  private async launchObjectiveOrbs(
    impacts: ObjectiveTileImpact[],
    finalTargetHpPct: number
  ): Promise<void> {
    const startHpPct = this.displayedEnemyHpPct;
    const total = impacts.length;
    let landed = 0;

    const orbPromises = impacts.map((impact, idx) => {
      return new Promise<void>((resolve) => {
        const startPos = this.gridToScreen(impact.row, impact.col);
        const objMeta = this.getObjectiveMeta(impact.element);
        const delayMs = idx * 32;

        this.time.delayedCall(delayMs, () => {
          const orb = this.add
            .image(startPos.x, startPos.y, 'fx-orb')
            .setScale(0.72)
            .setTint(objMeta.glowNum)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(40);

          const core = this.add
            .image(startPos.x, startPos.y, 'fx-spark')
            .setScale(0.45)
            .setTint(0xffffff)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(41);

          const ctrlX =
            (startPos.x + this.enemyHpTargetX) / 2 +
            (startPos.x < GAME_WIDTH / 2 ? -55 : 55);
          const ctrlY = Math.min(startPos.y, this.enemyHpTargetY) - 40;

          const progressObj = { t: 0 };
          this.tweens.add({
            targets: progressObj,
            t: 1,
            duration: 540,
            ease: 'Sine.easeInOut',
            onUpdate: () => {
              const t = progressObj.t;
              const inv = 1 - t;
              const px =
                inv * inv * startPos.x +
                2 * inv * t * ctrlX +
                t * t * this.enemyHpTargetX;
              const py =
                inv * inv * startPos.y +
                2 * inv * t * ctrlY +
                t * t * this.enemyHpTargetY;
              orb.setPosition(px, py);
              core.setPosition(px, py);
              core.rotation += 0.14;
            },
            onComplete: () => {
              orb.destroy();
              core.destroy();
              landed++;

              audioSynth.playOrbImpact();
              this.spawnMatchBurst(this.enemyHpTargetX, this.enemyHpTargetY, objMeta.glowNum, 8);

              const frac = landed / total;
              const nextPct = Phaser.Math.Linear(startHpPct, finalTargetHpPct, frac);
              this.animateEnemyHpBarTo(nextPct, 110);
              this.flashEnemyHpBar();

              resolve();
            },
          });
        });
      });
    });

    await Promise.all(orbPromises);
  }

  private async applyGravityAndAnimateRefill(): Promise<void> {
    const { moved, spawned } = this.board.applyGravityAndRefill();
    const fallPromises: Promise<void>[] = [];
    const step = LAYOUT.tileSize + LAYOUT.tileGap;

    for (const move of moved) {
      const visual = this.tileContainers.get(move.tile.id);
      if (!visual) continue;
      const dest = this.gridToScreen(move.toRow, move.col);
      const distRows = move.toRow - move.fromRow;
      fallPromises.push(
        this.tweenTo(visual, { x: dest.x, y: dest.y }, 92 + distRows * 26, 'Cubic.easeOut')
      );
    }

    for (const spawn of spawned) {
      const dest = this.gridToScreen(spawn.row, spawn.col);
      const startY = BOARD_TOP - (spawn.spawnIndex + 1) * step;
      const visual = this.createTileVisual(spawn.tile, dest.x, startY);
      const distRows = spawn.row + spawn.spawnIndex + 1;
      fallPromises.push(
        this.tweenTo(visual, { x: dest.x, y: dest.y }, 108 + distRows * 25, 'Cubic.easeOut')
      );
    }

    await Promise.all(fallPromises);
  }

  private async performBoardReshuffle(): Promise<void> {
    const allContainers = Array.from(this.tileContainers.values());
    await Promise.all(
      allContainers.map((c) => this.tweenTo(c, { alpha: 0.15 }, 160, 'Quad.easeOut'))
    );

    this.board.reshuffle();
    for (const c of allContainers) c.destroy();
    this.tileContainers.clear();

    const fadeIns: Promise<void>[] = [];
    for (const tile of this.board.getAllTiles()) {
      const { x, y } = this.gridToScreen(tile.row, tile.col);
      const visual = this.createTileVisual(tile, x, y);
      visual.setAlpha(0.15);
      fadeIns.push(this.tweenTo(visual, { alpha: 1 }, 220, 'Quad.easeIn'));
    }
    await Promise.all(fadeIns);
  }

  // ---------------------------------------------------------------------------
  // EXAGGERATED HERO STARTER SPELLS (CASTABLE WITHOUT ENDING THE TURN)
  // ---------------------------------------------------------------------------

  private async handleSpellTap(spellId: SpellId): Promise<void> {
    if (this.isInputLocked()) return;

    if (!this.rpgState.canCastSpell(spellId)) {
      audioSynth.playInvalidSwap();
      const btn = this.spellButtons.get(spellId);
      if (btn) {
        if (!this.rpgState.isSpellUnlocked(spellId)) {
          this.spawnFloatingText(
            btn.container.x,
            btn.container.y - 46,
            `Unlocks at Lv. ${this.rpgState.getSpellUnlockLevel(spellId)}`,
            '#ffe082',
            15
          );
        } else if (this.rpgState.spellCooldownTurns > 0) {
          this.spawnFloatingText(
            btn.container.x,
            btn.container.y - 46,
            `Cooldown ${this.rpgState.spellCooldownTurns}T`,
            '#d6c59f',
            15
          );
        }
        this.tweens.add({
          targets: btn.container,
          x: btn.container.x + 5,
          duration: 45,
          yoyo: true,
          repeat: 2,
        });
      }
      return;
    }

    const spell = this.rpgState.spendSpellMana(spellId);
    if (!spell) return;

    this.setBusy(true);
    try {
      const meta = ELEMENT_META[spell.element];
      audioSynth.playSpell(spell.element);
      this.refreshAllUi(false);

      // Expanding skill-button arcane activation ring
      const btn = this.spellButtons.get(spellId);
      if (btn) {
        const castRing = this.add
          .image(btn.container.x, btn.container.y, 'fx-ring')
          .setScale(0.35)
          .setTint(meta.glowNum)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(52);
        this.tweens.add({
          targets: castRing,
          scale: 2.5,
          alpha: 0,
          duration: 560,
          ease: 'Cubic.easeOut',
          onComplete: () => castRing.destroy(),
        });
      }

      // Play fluid Hero Wand-Wave animation (Hero swells larger, raises glowing wand & waves!)
      await this.playHeroWandCast(meta.glowNum);

      if (spell.effectType === 'clear-row') {
        await this.castElementalBreeze();
      } else if (spell.effectType === 'heal') {
        await this.castSoothingRain(spell.power);
      } else if (spell.effectType === 'shield') {
        await this.castBrambleShield(spell.power);
      }

      // Smoothly return Hero back to resting scale & tucked wand pose
      await this.resetHeroWandCast();

      this.refreshAllUi(false);
    } finally {
      this.setBusy(false);
    }
  }

  /**
   * Fluid Hero spell-cast pose: Hero swells larger, leans forward slightly,
   * raises their carved golden wand, and waves it in a glowing arc shedding sparkles!
   */
  private async playHeroWandCast(tint: number): Promise<void> {
    if (!this.heroRig || !this.heroWand || this.heroCastOverride) return;
    this.heroCastOverride = true;

    this.heroPanelGroup.bringToTop(this.heroRig);
    this.heroWandGlow.setTint(tint);

    // 1. Unframed Hero smoothly grows & leans forward revealing the equipped weapon!
    const popX = this.heroBaseX + 58;
    const popY = this.heroBaseY - 76;
    await Promise.all([
      this.tweenTo(this.heroRig, { x: popX, y: popY, scale: 1.56 }, 340, 'Back.easeOut'),
      this.tweenTo(this.heroWand, { alpha: 1, rotation: -0.58 }, 300, 'Sine.easeOut'),
      this.tweenTo(this.heroWandGlow, { alpha: 0.95, scale: 2.1 }, 300, 'Sine.easeOut'),
    ]);

    // 2. Smooth mystical weapon arc shedding elemental stardust from the enlarged tip!
    const sparkTimer = this.time.addEvent({
      delay: 65,
      repeat: 10,
      callback: () => {
        if (!this.heroRig || !this.heroWand) return;
        const tipX = this.heroRig.x + this.heroWand.x * this.heroRig.scale + Math.sin(this.heroWand.rotation) * 116;
        const tipY = this.heroRig.y + this.heroWand.y * this.heroRig.scale - Math.cos(this.heroWand.rotation) * 116;
        const sp = this.add
          .image(tipX, tipY, Math.random() < 0.5 ? 'fx-spark' : 'fx-orb')
          .setScale(Phaser.Math.FloatBetween(0.55, 1.05))
          .setTint(tint)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(68);
        this.tweens.add({
          targets: sp,
          x: tipX + Phaser.Math.Between(-30, 34),
          y: tipY + Phaser.Math.Between(-36, 12),
          alpha: 0,
          scale: 0.08,
          duration: 580,
          ease: 'Sine.easeOut',
          onComplete: () => sp.destroy(),
        });
      },
    });

    await this.tweenTo(this.heroWand, { rotation: 0.68 }, 460, 'Sine.easeInOut');
    await this.tweenTo(this.heroWand, { rotation: -0.14 }, 380, 'Sine.easeInOut');
    sparkTimer.remove();
  }

  private async resetHeroWandCast(): Promise<void> {
    if (!this.heroRig || !this.heroWand) return;
    await Promise.all([
      this.tweenTo(this.heroWand, { alpha: 0, rotation: 0.28 }, 280, 'Sine.easeIn'),
      this.tweenTo(this.heroWandGlow, { alpha: 0.5, scale: 1.5 }, 280, 'Sine.easeIn'),
      this.tweenTo(this.heroRig, { x: this.heroBaseX, y: this.heroBaseY, scale: 1 }, 400, 'Cubic.easeOut'),
    ]);
    this.heroPanelGroup.moveTo(this.heroRig, 2);
    this.heroCastOverride = false;
  }

  private async castElementalBreeze(): Promise<void> {
    const row = this.board.pickRandomRow();
    const rowCenterY = this.gridToScreen(row, 0).y;

    this.spawnBoonCallout(GAME_WIDTH / 2, rowCenterY - 40, 'ELEMENTAL BREEZE!', '#ffdf78', 32);
    this.cameras.main.shake(220, 0.011);

    const outerWave = this.add
      .rectangle(BOARD_LEFT - 12, rowCenterY, 24, LAYOUT.tileSize + 14, 0xe62247, 0.72)
      .setOrigin(0, 0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(42);
    const coreWave = this.add
      .rectangle(BOARD_LEFT - 12, rowCenterY, 20, 26, 0xffe48f, 0.95)
      .setOrigin(0, 0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(43);

    const vortexHead = this.add
      .image(BOARD_LEFT, rowCenterY, 'fx-orb')
      .setScale(1.7)
      .setTint(0xffd275)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(45);

    for (let i = 0; i < 24; i++) {
      const delayMs = i * 11;
      this.time.delayedCall(delayMs, () => {
        const startX = BOARD_LEFT + (i / 24) * BOARD_INNER_SIZE;
        const spark = this.add
          .image(startX, rowCenterY + Phaser.Math.Between(-24, 24), i % 2 === 0 ? 'fx-spark' : 'fx-orb')
          .setScale(Phaser.Math.FloatBetween(0.45, 0.85))
          .setTint(i % 2 === 0 ? 0xff758c : 0xffdf70)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(46);

        this.tweens.add({
          targets: spark,
          x: startX + Phaser.Math.Between(45, 95),
          y: spark.y + Phaser.Math.Between(-34, 34),
          alpha: 0,
          scale: 0.08,
          duration: 360,
          ease: 'Quad.easeOut',
          onComplete: () => spark.destroy(),
        });
      });
    }

    await Promise.all([
      this.tweenTo(outerWave, { width: BOARD_INNER_SIZE + 24 }, 270, 'Cubic.easeOut'),
      this.tweenTo(coreWave, { width: BOARD_INNER_SIZE + 24 }, 270, 'Cubic.easeOut'),
      this.tweenTo(vortexHead, { x: BOARD_LEFT + BOARD_INNER_SIZE + 12 }, 270, 'Cubic.easeOut'),
    ]);

    this.tweens.add({
      targets: [outerWave, coreWave, vortexHead],
      alpha: 0,
      duration: 240,
      onComplete: () => {
        outerWave.destroy();
        coreWave.destroy();
        vortexHead.destroy();
      },
    });

    // CRITICAL Chapter 2 rule: Elemental Breeze ONLY strips glare from Blinded tiles in the row
    // without destroying/collecting the elemental tile underneath!
    const rowPositions: GridPos[] = [];
    for (let c = 0; c < LAYOUT.gridCols; c++) rowPositions.push({ row, col: c });
    const glareFreed = this.board.stripGlareAtPositions(rowPositions);
    if (glareFreed.length > 0) {
      this.animateGlareCleared(glareFreed);
    }

    const clearedTiles = this.board.clearRow(row, { stripGlareOnly: true });
    // Chapter 3: Row-clearing spell also cracks any adjacent Frost-Locked ice blocks
    const adjacentFrostFreed = this.board.clearAdjacentFrost(rowPositions);
    if (adjacentFrostFreed.length > 0) {
      this.animateFrostCleared(adjacentFrostFreed);
    }
    const { objectiveImpacts } = this.rpgState.recordClearedTiles(clearedTiles);
    const glareImpacts =
      glareFreed.length > 0 ? this.rpgState.recordGlareCleared(glareFreed) : [];
    const allImpacts = [...objectiveImpacts, ...glareImpacts];
    await this.animateClearedTiles(clearedTiles);

    const orbPromise =
      allImpacts.length > 0
        ? this.launchObjectiveOrbs(allImpacts, this.rpgState.getEnemyHpPercent())
        : Promise.resolve();

    this.refreshAllUi(false);
    await this.applyGravityAndAnimateRefill();

    // Chapter 3: Collect any Lanterns dropped to the bottom row by the row clear
    const collectedLanterns = this.board.collectBottomRowLanterns();
    if (collectedLanterns.length > 0) {
      const lanternImpacts = this.rpgState.recordLanternsCollected(collectedLanterns);
      await this.animateLanternsCollected(collectedLanterns);
      if (lanternImpacts.length > 0) {
        await this.launchObjectiveOrbs(lanternImpacts, this.rpgState.getEnemyHpPercent());
      }
      await this.applyGravityAndAnimateRefill();
      this.refreshAllUi(false);
    }

    const followUpMatches = this.board.findMatches();
    await orbPromise;
    await this.resolveMatchesAndCascades(followUpMatches, false);
  }

  private async castSoothingRain(healAmount: number): Promise<void> {
    const healed = this.rpgState.applyHeal(healAmount);
    const panel = LAYOUT.heroPanel;
    const barCenterX = panel.x + 150 + (panel.width - 164) / 2;
    const barCenterY = panel.y + 19 + 15;

    this.spawnBoonCallout(barCenterX, panel.y - 34, 'SOOTHING RAIN!', '#7dd3ff', 28);

    const mist = this.add
      .ellipse(barCenterX, panel.y - 36, 360, 52, 0x2699ff, 0.56)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(42);
    this.tweens.add({
      targets: mist,
      scaleX: 1.18,
      alpha: 0,
      duration: 720,
      ease: 'Sine.easeOut',
      onComplete: () => mist.destroy(),
    });

    for (let i = 0; i < 28; i++) {
      const dx = panel.x + 148 + Math.random() * (panel.width - 160);
      const startY = panel.y - 54 - Math.random() * 48;
      const droplet = this.add
        .image(dx, startY, 'fx-droplet')
        .setScale(Phaser.Math.FloatBetween(0.55, 0.95))
        .setDepth(45);

      this.tweens.add({
        targets: droplet,
        y: barCenterY + 6,
        alpha: 0.25,
        delay: i * 18,
        duration: 360,
        ease: 'Quad.easeIn',
        onComplete: () => {
          droplet.destroy();
          if (i % 3 === 0) {
            const splash = this.add
              .image(dx, barCenterY + 2, 'fx-ring')
              .setScale(0.14)
              .setTint(0x7be0ff)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(44);
            this.tweens.add({
              targets: splash,
              scale: 0.72,
              alpha: 0,
              duration: 280,
              onComplete: () => splash.destroy(),
            });
          }
        },
      });
    }

    // Bold expanding emerald aura & pulsing highlight around the unified Health bar
    this.pulseHeroBarBoon(0x28e082, 0x8effc8);

    this.spawnBoonCallout(
      barCenterX,
      panel.y + 8,
      healed > 0 ? `+${healed} HP!` : 'HP FULL!',
      '#68ffad',
      36
    );
    this.triggerEnemyReaction('good', 'Hmph!');
    this.refreshHeroBars();
    await this.delay(520);
  }

  private async castBrambleShield(shieldAmount: number): Promise<void> {
    const added = this.rpgState.applyShield(shieldAmount);
    const panel = LAYOUT.heroPanel;
    const barCenterX = panel.x + 150 + (panel.width - 164) / 2;
    const barCenterY = panel.y + 19 + 15;

    this.spawnBoonCallout(barCenterX, panel.y - 34, 'BRAMBLE SHIELD!', '#68f5ad', 28);

    for (let r = 0; r < 2; r++) {
      const ring = this.add
        .image(barCenterX, barCenterY, 'fx-ring')
        .setScale(0.4)
        .setTint(r === 0 ? 0x26c6da : 0x8ef7ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(46);
      this.tweens.add({
        targets: ring,
        scaleX: 5.2,
        scaleY: 1.8,
        alpha: 0,
        delay: r * 110,
        duration: 540,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    }

    // Bold expanding cyan glow ring & pulsing highlight around the unified Health/Shield bar
    this.pulseHeroBarBoon(0x26c6da, 0x9cfaff);

    for (let i = 0; i < 28; i++) {
      const sx = panel.x + 148 + Math.random() * (panel.width - 160);
      const sy = barCenterY + Phaser.Math.Between(-12, 12);
      const spark = this.add
        .image(sx, sy, i % 2 === 0 ? 'fx-spark' : 'fx-orb')
        .setScale(Phaser.Math.FloatBetween(0.48, 0.9))
        .setTint(i % 3 === 0 ? 0xffe480 : 0x6cf7ea)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(47);

      this.tweens.add({
        targets: spark,
        x: sx + Phaser.Math.Between(-24, 24),
        y: sy - Phaser.Math.Between(36, 78),
        angle: 140,
        alpha: 0,
        scale: 0.08,
        delay: i * 16,
        duration: 520,
        ease: 'Quad.easeOut',
        onComplete: () => spark.destroy(),
      });
    }

    this.spawnBoonCallout(
      barCenterX,
      panel.y + 8,
      added > 0 ? `+${added} SHIELD!` : 'SHIELD MAX!',
      '#6cf7ea',
      34
    );
    this.triggerEnemyReaction('good', 'Tch!');
    this.refreshHeroBars();
    await this.delay(520);
  }

  /**
   * Bright expanding glow ring + pulsing border highlight around the unified Hero HP/Shield bar
   * so heal and shield boons feel unmistakable on mobile.
   */
  private pulseHeroBarBoon(outerTint: number, innerTint: number): void {
    const { x, y, width } = LAYOUT.heroPanel;
    const lvBadgeW = 54;
    const lvGap = 7;
    const barX = x + 150 + lvBadgeW + lvGap;
    const barW = width - 164 - lvBadgeW - lvGap;
    const barY = y + 19;
    const barH = 30;
    const cx = barX + barW / 2;
    const cy = barY + barH / 2;

    // Bright fill flash sweeping across the bar
    const flash = this.add
      .rectangle(cx, cy, barW, barH, innerTint, 0.72)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(47);
    this.tweens.add({
      targets: flash,
      scaleY: 1.55,
      alpha: 0,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: () => flash.destroy(),
    });

    // Expanding glow border outline around the bar
    const auraG = this.add.graphics().setDepth(48).setBlendMode(Phaser.BlendModes.ADD);
    auraG.lineStyle(8, outerTint, 0.85);
    auraG.strokeRoundedRect(-barW / 2 - 4, -barH / 2 - 4, barW + 8, barH + 8, 14);
    auraG.lineStyle(3, innerTint, 1);
    auraG.strokeRoundedRect(-barW / 2 - 1, -barH / 2 - 1, barW + 2, barH + 2, 12);
    auraG.setPosition(cx, cy);

    this.tweens.add({
      targets: auraG,
      scaleX: 1.07,
      scaleY: 1.48,
      alpha: 0,
      duration: 720,
      ease: 'Cubic.easeOut',
      onComplete: () => auraG.destroy(),
    });
  }

  // ---------------------------------------------------------------------------
  // EXAGGERATED ENEMY ATTACK ANIMATION
  // ---------------------------------------------------------------------------

  private async animateEnemyAttack(outcome: {
    rawDamage: number;
    shieldAbsorbed: number;
    hpDamage: number;
  }): Promise<void> {
    const enc = this.rpgState.getCurrentEncounter();
    if (!enc || !this.enemyRig) return;

    this.enemyAnimOverride = true;
    this.tweens.killTweensOf(this.enemyRig);
    audioSynth.playGuardianVoice(enc.id, 'attack');

    const originX = this.enemyBaseX;
    const originY = this.enemyBaseY;
    const bestiaryName = this.rpgState.getCurrentAttackInfo().name.toUpperCase();
    const panel = LAYOUT.heroPanel;
    const impactX = outcome.hpDamage > 0 ? panel.x + 220 : panel.x + 415;
    const impactY = panel.y + 28;

    // Bespoke Chapter 2 Guardian Attack Animations (GDD Section 6: Bestiary)
    // Per GDD Glare Wave Rule: NO single-tile-per-attack glare drip!
    if (enc.id === 'blinded-ember-wisps') {
      await this.playBlindedEmberWispsAttack(originX, originY, impactX, impactY, bestiaryName, outcome, false);
      this.enemyAnimOverride = false;
      return;
    }
    if (enc.id === 'sun-moth-herald') {
      await this.playSunMothHeraldAttack(originX, originY, impactX, impactY, bestiaryName, outcome, false);
      this.enemyAnimOverride = false;
      return;
    }
    if (enc.id === 'gilded-bark-stag') {
      await this.playGildedBarkStagAttack(originX, originY, impactX, impactY, bestiaryName, outcome);
      this.enemyAnimOverride = false;
      return;
    }
    if (enc.id === 'resonant-gale-wisp') {
      await this.playResonantGaleWispAttack(originX, originY, impactX, impactY, bestiaryName, outcome, false);
      this.enemyAnimOverride = false;
      return;
    }
    if (enc.id === 'lantern-leaf-guardian') {
      await this.playLanternLeafGuardianAttack(originX, originY, impactX, impactY, bestiaryName, outcome, false);
      this.enemyAnimOverride = false;
      return;
    }
    if (enc.id === 'solstice-roc') {
      await this.playSolsticeRocAttack(originX, originY, impactX, impactY, bestiaryName, outcome, this.rpgState.bossPhase === 2);
      this.enemyAnimOverride = false;
      return;
    }

    // Chapter 1 guardian attack style (Tidal Wave / Ember Comet / Briar Rune — untouched)
    const attackStyle: 'water' | 'fire' | 'briar' =
      enc.id === 'canopy-ember-wisp'
        ? 'fire'
        : enc.id === 'tangled-briar-golem'
          ? 'briar'
          : 'water';

    const styleMeta = {
      water: {
        primary: 0x1273f5,
        glow: 0x6ce5ff,
        core: 0xe6fbff,
        label: `${bestiaryName}!`,
        tex: 'fx-droplet',
      },
      fire: {
        primary: enc.primaryElement === 'light' ? 0xf5a607 : 0xe62247,
        glow: enc.primaryElement === 'light' ? 0xfff0a6 : 0xffa63d,
        core: 0xfff3b0,
        label: `${bestiaryName}!`,
        tex: 'fx-orb',
      },
      briar: {
        primary: 0x0fc26c,
        glow: 0xb85cff,
        core: 0xf0d6ff,
        label: `${bestiaryName}!`,
        tex: 'fx-spark',
      },
    }[attackStyle];

    // 1. Slower, more dramatic charge-up gathering elemental energy
    const chargeGlow = this.add
      .image(originX, originY + 14, 'fx-orb')
      .setScale(0.4)
      .setTint(styleMeta.glow)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(44);

    const chargeRing = this.add
      .image(originX, originY + 14, 'fx-ring')
      .setScale(1.8)
      .setTint(styleMeta.primary)
      .setAlpha(0.75)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(45);

    this.tweens.add({
      targets: chargeGlow,
      scale: 3.1,
      duration: 420,
      ease: 'Quad.easeOut',
    });
    this.tweens.add({
      targets: chargeRing,
      scale: 0.45,
      angle: 140,
      duration: 420,
      ease: 'Quad.easeIn',
    });

    await Promise.all([
      this.tweenTo(this.enemyRig, { scaleX: 1.28, scaleY: 1.28, rotation: 0 }, 240, 'Back.easeOut'),
      new Promise<void>((resolve) => {
        this.tweens.add({
          targets: this.enemyRig,
          x: originX + 10,
          duration: 65,
          yoyo: true,
          repeat: 5,
          onComplete: () => {
            if (this.enemyRig) this.enemyRig.x = originX;
            resolve();
          },
        });
      }),
    ]);

    this.spawnFloatingText(originX, originY - 54, styleMeta.label, '#ffe89c', 20);
    audioSynth.playEnemyAttack();

    // 2. Smooth fluid lunge + slower weighty elemental projectile arc (~620ms)
    const lungePromise = this.tweenTo(this.enemyRig, { y: originY + 34 }, 190, 'Quad.easeOut').then(() =>
      this.tweenTo(this.enemyRig!, { y: originY, scaleX: 1, scaleY: 1 }, 360, 'Back.easeOut')
    );

    // Custom sculpted elemental attack visual matching the attack's description!
    const projectile = this.add.container(originX, originY + 34).setDepth(50);
    const aura = this.add
      .image(0, 0, 'fx-orb')
      .setScale(2.1)
      .setTint(styleMeta.glow)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.75);
    const shapeGfx = this.add.graphics();

    if (attackStyle === 'water') {
      // Sculpted curling miniature Tidal Wave (cobalt -> turquoise -> crisp white seafoam crest!)
      shapeGfx.fillStyle(0x1273f5, 0.96);
      shapeGfx.fillCircle(0, 6, 26);
      shapeGfx.fillStyle(0x14c2e6, 0.95);
      shapeGfx.beginPath();
      shapeGfx.moveTo(-34, 18);
      shapeGfx.lineTo(-16, -24);
      shapeGfx.lineTo(18, -28);
      shapeGfx.lineTo(36, 4);
      shapeGfx.lineTo(24, 24);
      shapeGfx.lineTo(-22, 24);
      shapeGfx.closePath();
      shapeGfx.fillPath();
      shapeGfx.lineStyle(5, 0xe6fbff, 0.98);
      shapeGfx.beginPath();
      shapeGfx.arc(2, -6, 24, Math.PI * 1.05, Math.PI * 1.95, false);
      shapeGfx.strokePath();
      shapeGfx.fillStyle(0xffffff, 0.95);
      shapeGfx.fillCircle(-10, -24, 5.5);
      shapeGfx.fillCircle(6, -28, 6.5);
      shapeGfx.fillCircle(20, -20, 4.5);
    } else if (attackStyle === 'fire') {
      // Sculpted blazing Ember Comet with layered scarlet-orange-gold fiery tail!
      shapeGfx.fillStyle(0xe62247, 0.94);
      shapeGfx.fillTriangle(0, 26, -22, -4, 22, -4);
      shapeGfx.fillTriangle(0, -44, -18, 0, 18, 0);
      shapeGfx.fillStyle(0xff6b1a, 0.96);
      shapeGfx.fillCircle(0, 6, 18);
      shapeGfx.fillTriangle(0, -30, -12, 6, 12, 6);
      shapeGfx.fillStyle(0xffe66d, 1);
      shapeGfx.fillCircle(0, 8, 10);
    } else {
      // Glowing ornate Briar Rune star circle (emerald & royal violet thorns!)
      shapeGfx.fillStyle(0x1f1230, 0.9);
      shapeGfx.fillCircle(0, 0, 24);
      shapeGfx.lineStyle(4, 0x0fc26c, 1);
      shapeGfx.strokeCircle(0, 0, 24);
      shapeGfx.lineStyle(3, 0xc77dff, 0.96);
      shapeGfx.beginPath();
      shapeGfx.moveTo(0, -28);
      shapeGfx.lineTo(24, 14);
      shapeGfx.lineTo(-24, 14);
      shapeGfx.closePath();
      shapeGfx.strokePath();
      shapeGfx.beginPath();
      shapeGfx.moveTo(0, 28);
      shapeGfx.lineTo(24, -14);
      shapeGfx.lineTo(-24, -14);
      shapeGfx.closePath();
      shapeGfx.strokePath();
      shapeGfx.fillStyle(0x9effc8, 1);
      shapeGfx.fillCircle(0, 0, 6);
    }

    projectile.add([aura, shapeGfx]);

    chargeGlow.destroy();
    chargeRing.destroy();

    const ctrlX = GAME_WIDTH / 2 + (outcome.hpDamage > 0 ? -110 : 120);
    const ctrlY = LAYOUT.boardCenterY;
    const progress = { t: 0 };

    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: progress,
        t: 1,
        duration: 640,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const t = progress.t;
          const inv = 1 - t;
          const px = inv * inv * originX + 2 * inv * t * ctrlX + t * t * impactX;
          const py = inv * inv * (originY + 34) + 2 * inv * t * ctrlY + t * t * impactY;
          projectile.setPosition(px, py);
          if (attackStyle === 'briar') {
            projectile.rotation += 0.14;
          } else if (attackStyle === 'water') {
            projectile.setScale(0.95 + Math.sin(t * Math.PI) * 0.25);
          }

          // Rich saturated elemental trail
          const trailTex =
            attackStyle === 'water'
              ? 'fx-droplet'
              : attackStyle === 'fire'
                ? 'fx-orb'
                : Math.random() < 0.5
                  ? 'fx-spark'
                  : 'fx-orb';
          const trailTint =
            attackStyle === 'water'
              ? Math.random() < 0.5
                ? 0x14c2e6
                : 0xb8f6ff
              : attackStyle === 'fire'
                ? Math.random() < 0.5
                  ? 0xff6b1a
                  : 0xffe66d
                : Math.random() < 0.5
                  ? styleMeta.primary
                  : styleMeta.glow;

          const tail = this.add
            .image(px + Phaser.Math.Between(-12, 12), py + Phaser.Math.Between(-12, 12), trailTex)
            .setScale(Phaser.Math.FloatBetween(0.48, 1.0))
            .setTint(trailTint)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(48);
          this.tweens.add({
            targets: tail,
            y: tail.y + (attackStyle === 'fire' ? -26 : attackStyle === 'water' ? 20 : 0),
            scale: 0.08,
            alpha: 0,
            duration: 420,
            ease: 'Quad.easeOut',
            onComplete: () => tail.destroy(),
          });
        },
        onComplete: () => {
          projectile.destroy();
          resolve();
        },
      });
    });

    // 3. Impactful slow shockwave + element burst + recoil
    const hitColor = outcome.hpDamage > 0 ? styleMeta.glow : 0x4df2e6;
    this.cameras.main.shake(340, attackStyle === 'briar' ? 0.017 : 0.014);

    this.tweens.add({
      targets: this.heroPanelGroup,
      x: 9,
      duration: 55,
      yoyo: true,
      repeat: 3,
      onComplete: () => {
        this.heroPanelGroup.x = 0;
      },
    });

    const ring = this.add
      .image(impactX, impactY, 'fx-ring')
      .setScale(0.32)
      .setTint(hitColor)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(51);
    this.tweens.add({
      targets: ring,
      scale: 3.4,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    const flash = this.add
      .rectangle(panel.x + panel.width / 2, panel.y + 27, panel.width - 18, 44, styleMeta.primary, 0.65)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(49);
    this.tweens.add({
      targets: flash,
      scaleY: 1.5,
      alpha: 0,
      duration: 520,
      onComplete: () => flash.destroy(),
    });

    for (let i = 0; i < 28; i++) {
      const ang = (Math.PI * 2 * i) / 28 + Phaser.Math.FloatBetween(-0.2, 0.2);
      const dist = Phaser.Math.FloatBetween(42, 118);
      const spTex =
        attackStyle === 'water'
          ? 'fx-droplet'
          : i % 2 === 0
            ? 'fx-spark'
            : 'fx-orb';
      const sp = this.add
        .image(impactX, impactY, spTex)
        .setScale(Phaser.Math.FloatBetween(0.48, 0.9))
        .setTint(i % 2 === 0 ? styleMeta.glow : styleMeta.primary)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(52);
      this.tweens.add({
        targets: sp,
        x: impactX + Math.cos(ang) * dist,
        y: impactY + Math.sin(ang) * dist,
        alpha: 0,
        scale: 0.08,
        duration: Phaser.Math.Between(380, 620),
        ease: 'Cubic.easeOut',
        onComplete: () => sp.destroy(),
      });
    }

    if (outcome.hpDamage > 0 && outcome.shieldAbsorbed > 0) {
      this.spawnFloatingText(
        panel.x + 235,
        panel.y + 4,
        `-${outcome.hpDamage} HP! (${outcome.shieldAbsorbed} blocked)`,
        '#ff7582',
        22
      );
    } else if (outcome.hpDamage > 0) {
      this.spawnFloatingText(panel.x + 235, panel.y + 4, `-${outcome.hpDamage} HP!`, '#ff6473', 26);
    } else {
      this.spawnFloatingText(
        panel.x + 400,
        panel.y + 4,
        `BLOCKED ${outcome.shieldAbsorbed}!`,
        '#68f5ad',
        23
      );
    }

    await Promise.all([lungePromise, this.delay(460)]);
    this.enemyAnimOverride = false;
  }

  // ---------------------------------------------------------------------------
  // BESPOKE CHAPTER 2 GUARDIAN ATTACK ANIMATIONS (GDD SECTION 6: BESTIARY)
  // ---------------------------------------------------------------------------

  private playHeroAttackImpact(
    impactX: number,
    impactY: number,
    outcome: { rawDamage: number; shieldAbsorbed: number; hpDamage: number },
    primary: number,
    glow: number,
    shakeIntensity = 0.014,
    sparkTex: 'fx-spark' | 'fx-orb' = 'fx-spark'
  ): void {
    const panel = LAYOUT.heroPanel;
    const hitColor = outcome.hpDamage > 0 ? glow : 0x4df2e6;
    this.cameras.main.shake(340, shakeIntensity);

    this.tweens.add({
      targets: this.heroPanelGroup,
      x: 9,
      duration: 55,
      yoyo: true,
      repeat: 3,
      onComplete: () => {
        this.heroPanelGroup.x = 0;
      },
    });

    const ring = this.add
      .image(impactX, impactY, 'fx-ring')
      .setScale(0.32)
      .setTint(hitColor)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(51);
    this.tweens.add({
      targets: ring,
      scale: 3.4,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    const flash = this.add
      .rectangle(panel.x + panel.width / 2, panel.y + 27, panel.width - 18, 44, primary, 0.62)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(49);
    this.tweens.add({
      targets: flash,
      scaleY: 1.5,
      alpha: 0,
      duration: 520,
      onComplete: () => flash.destroy(),
    });

    for (let i = 0; i < 26; i++) {
      const ang = (Math.PI * 2 * i) / 26 + Phaser.Math.FloatBetween(-0.2, 0.2);
      const dist = Phaser.Math.FloatBetween(42, 118);
      const sp = this.add
        .image(impactX, impactY, i % 2 === 0 ? sparkTex : 'fx-orb')
        .setScale(Phaser.Math.FloatBetween(0.45, 0.88))
        .setTint(i % 2 === 0 ? glow : primary)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(52);
      this.tweens.add({
        targets: sp,
        x: impactX + Math.cos(ang) * dist,
        y: impactY + Math.sin(ang) * dist,
        alpha: 0,
        scale: 0.08,
        duration: Phaser.Math.Between(380, 620),
        ease: 'Cubic.easeOut',
        onComplete: () => sp.destroy(),
      });
    }

    if (outcome.hpDamage > 0 && outcome.shieldAbsorbed > 0) {
      this.spawnFloatingText(
        panel.x + 235,
        panel.y + 4,
        `-${outcome.hpDamage} HP! (${outcome.shieldAbsorbed} blocked)`,
        '#ff7582',
        22
      );
    } else if (outcome.hpDamage > 0) {
      this.spawnFloatingText(panel.x + 235, panel.y + 4, `-${outcome.hpDamage} HP!`, '#ff6473', 26);
    } else {
      this.spawnFloatingText(
        panel.x + 400,
        panel.y + 4,
        `BLOCKED ${outcome.shieldAbsorbed}!`,
        '#68f5ad',
        23
      );
    }
  }

  /**
   * Chapter 2 Wave-Based Glare Respawn (strictly capped at 3 waves total per encounter):
   * Triggers after cascades/refills settle when all active Blinded tiles are cleared,
   * the stage still has an incomplete `glare` objective, and `currentGlareWave < maxGlareWaves <= 3`.
   */
  private async maybeTriggerNextGlareWave(): Promise<void> {
    if (this.rpgState.isEncounterComplete()) return;
    if (this.board.hasBlindedTiles()) return;

    const hasIncompleteGlareObjective = this.rpgState.objectives.some(
      (obj) => obj.element === 'glare' && obj.current < obj.target
    );
    if (!hasIncompleteGlareObjective) return;

    const maxWaves = Math.min(3, this.rpgState.getMaxGlareWaves());
    if (this.rpgState.currentGlareWave >= maxWaves || this.rpgState.currentGlareWave >= 3) return;

    const waveCount = this.rpgState.getNextGlareWaveCount();
    if (waveCount <= 0) return;

    const enc = this.rpgState.getCurrentEncounter();
    this.rpgState.currentGlareWave = Math.min(3, this.rpgState.currentGlareWave + 1);

    const callouts = [
      'Too bright—another wave!',
      "I can't turn it down!",
      'Here it comes again!',
    ];
    const line = callouts[(this.rpgState.currentGlareWave - 2) % callouts.length];

    // 1. Brief dramatic white-gold sunlight flash/sweep pulsing from Guardian across the board
    audioSynth.playSpell('light');
    this.cameras.main.shake(220, 0.008);

    const burst = this.add
      .image(this.enemyBaseX, this.enemyBaseY + 12, 'fx-orb')
      .setScale(0.5)
      .setTint(0xfff8d6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(52);
    this.tweens.add({
      targets: burst,
      scale: 5.4,
      alpha: 0,
      duration: 560,
      ease: 'Cubic.easeOut',
      onComplete: () => burst.destroy(),
    });

    this.spawnFloatingText(
      this.enemyBaseX,
      this.enemyBaseY - 58,
      `GLARE WAVE ${this.rpgState.currentGlareWave}/${maxWaves}!`,
      '#ffe082',
      21
    );
    this.triggerEnemyReaction('neutral', line);

    const sweep = this.add
      .rectangle(LAYOUT.boardCenterX, BOARD_TOP - 30, BOARD_INNER_SIZE + 44, 72, 0xfff3b8, 0.44)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(49);

    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: sweep,
        y: BOARD_TOP + BOARD_INNER_SIZE + 30,
        alpha: 0.12,
        duration: 620,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          sweep.destroy();
          resolve();
        },
      });
    });

    // 2. Spawn the next wave of Blinded tiles and animate their overlays popping in
    const newlyBlinded = this.board.blindRandomTiles(
      waveCount,
      Boolean(enc?.clusterBlindedTiles)
    );
    for (const bt of newlyBlinded) {
      this.applyBlindTileOverlay(bt.id);
    }

    this.refreshObjectiveBadges();
    await this.delay(320);
  }

  private applyBlindTileOverlay(tileId: number): void {
    const vis = this.tileContainers.get(tileId);
    if (!vis) return;
    const flare = this.add
      .image(vis.x, vis.y, 'fx-orb')
      .setScale(0.35)
      .setTint(0xfff3b8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(48);
    this.tweens.add({
      targets: flare,
      scale: 2.3,
      alpha: 0,
      duration: 460,
      ease: 'Quad.easeOut',
      onComplete: () => flare.destroy(),
    });
    this.attachSunGlareOverlay(vis);
  }

  /**
   * 1. `blinded-ember-wisps` (2-1 Erratic Flare / 2-6 Frantic Spark)
   *    3 jittery off-beat jolts -> 3 staggered firework bursts scattering
   *    golden-white sparks wildly in all directions + zig-zagging spark bolts.
   */
  private async playBlindedEmberWispsAttack(
    originX: number,
    originY: number,
    impactX: number,
    impactY: number,
    attackLabel: string,
    outcome: { rawDamage: number; shieldAbsorbed: number; hpDamage: number },
    shouldBlind: boolean
  ): Promise<void> {
    if (!this.enemyRig) return;

    // Wind-up: 3 quick, jittery off-beat jolts (simulating the trio startling in sequence)
    const jolts = [
      { x: originX - 11, y: originY - 5, rot: -0.07, dur: 95 },
      { x: originX + 12, y: originY + 6, rot: 0.08, dur: 85 },
      { x: originX - 7, y: originY - 8, rot: -0.05, dur: 105 },
    ];
    for (const j of jolts) {
      await this.tweenTo(this.enemyRig, { x: j.x, y: j.y, rotation: j.rot, scaleX: 1.1, scaleY: 1.06 }, j.dur, 'Quad.easeOut');
    }
    await this.tweenTo(this.enemyRig, { x: originX, y: originY, rotation: 0, scaleX: 1.18, scaleY: 1.18 }, 110, 'Back.easeOut');

    this.spawnFloatingText(originX, originY - 56, `${attackLabel}!`, '#ffe89c', 20);
    audioSynth.playEnemyAttack();

    const burstOrigins = [
      { x: originX - 46, y: originY - 8 },
      { x: originX, y: originY + 6 },
      { x: originX + 46, y: originY - 4 },
    ];
    const sparkColors = [0xfff8d6, 0xffe082, 0xffb74d];
    const boltPromises: Promise<void>[] = [];

    for (let b = 0; b < burstOrigins.length; b++) {
      const bo = burstOrigins[b];

      // Core flash at each squinting wisp
      const pop = this.add
        .image(bo.x, bo.y, 'fx-orb')
        .setScale(0.3)
        .setTint(0xfff8d6)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(49);
      this.tweens.add({
        targets: pop,
        scale: 2.2,
        alpha: 0,
        duration: 380,
        ease: 'Quad.easeOut',
        onComplete: () => pop.destroy(),
      });

      // 14 hot golden-white sparks scattering wildly in ALL directions like loose fireworks
      const sparkCount = 14;
      for (let i = 0; i < sparkCount; i++) {
        const ang = (Math.PI * 2 * i) / sparkCount + Phaser.Math.FloatBetween(-0.28, 0.28);
        const dist = Phaser.Math.FloatBetween(54, 155);
        const sp = this.add
          .image(bo.x, bo.y, i % 3 === 0 ? 'fx-orb' : 'fx-spark')
          .setScale(Phaser.Math.FloatBetween(0.45, 0.92))
          .setTint(sparkColors[i % sparkColors.length])
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(50);
        this.tweens.add({
          targets: sp,
          x: bo.x + Math.cos(ang) * dist,
          y: bo.y + Math.sin(ang) * dist + Phaser.Math.FloatBetween(8, 36),
          scale: 0.08,
          alpha: 0,
          duration: Phaser.Math.Between(420, 660),
          ease: 'Cubic.easeOut',
          onComplete: () => sp.destroy(),
        });
      }

      // 2 erratic zig-zagging spark bolts per burst (6 total) darting down to the Hero dock
      for (let k = 0; k < 2; k++) {
        const tgtX = impactX + Phaser.Math.Between(-36, 36);
        const tgtY = impactY + Phaser.Math.Between(-8, 12);
        boltPromises.push(this.fireZigZagSparkBolt(bo.x, bo.y, tgtX, tgtY, sparkColors[(b + k) % sparkColors.length]));
      }

      // 2-6 Frantic Spark: attach sun-glare overlay on the final burst
      if (b === burstOrigins.length - 1 && shouldBlind) {
        const newlyBlinded = this.board.blindRandomTiles(1, false);
        for (const bt of newlyBlinded) {
          this.applyBlindTileOverlay(bt.id);
        }
      }

      if (b < burstOrigins.length - 1) {
        await this.delay(180);
      }
    }

    const settle = this.tweenTo(this.enemyRig, { scaleX: 1, scaleY: 1, x: originX, y: originY, rotation: 0 }, 340, 'Back.easeOut');
    await Promise.all(boltPromises);

    this.playHeroAttackImpact(impactX, impactY, outcome, 0xf5a607, 0xfff8d6, 0.015, 'fx-spark');
    await Promise.all([settle, this.delay(420)]);
  }

  private fireZigZagSparkBolt(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    tint: number
  ): Promise<void> {
    const gfx = this.add.graphics().setDepth(51).setBlendMode(Phaser.BlendModes.ADD);
    const pts: Array<{ x: number; y: number }> = [];
    const segs = 6;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = i === 0 || i === segs ? 0 : Phaser.Math.FloatBetween(-26, 26);
      pts.push({
        x: Phaser.Math.Linear(startX, endX, t) + jitter,
        y: Phaser.Math.Linear(startY, endY, t) + Phaser.Math.FloatBetween(-8, 8),
      });
    }

    const head = this.add
      .image(startX, startY, 'fx-spark')
      .setScale(1.05)
      .setTint(0xfff8d6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(52);

    const prog = { t: 0 };
    return new Promise<void>((resolve) => {
      this.tweens.add({
        targets: prog,
        t: 1,
        duration: 460,
        ease: 'Quad.easeIn',
        onUpdate: () => {
          const maxIdx = Math.max(1, Math.min(segs, Math.floor(prog.t * segs) + 1));
          const segFrac = Math.min(1, prog.t * segs - (maxIdx - 1));
          const curX = Phaser.Math.Linear(pts[maxIdx - 1].x, pts[maxIdx].x, segFrac);
          const curY = Phaser.Math.Linear(pts[maxIdx - 1].y, pts[maxIdx].y, segFrac);

          gfx.clear();
          gfx.lineStyle(7, tint, 0.38);
          gfx.beginPath();
          gfx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < maxIdx; i++) gfx.lineTo(pts[i].x, pts[i].y);
          gfx.lineTo(curX, curY);
          gfx.strokePath();

          gfx.lineStyle(2.6, 0xfff8d6, 0.96);
          gfx.beginPath();
          gfx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < maxIdx; i++) gfx.lineTo(pts[i].x, pts[i].y);
          gfx.lineTo(curX, curY);
          gfx.strokePath();

          head.setPosition(curX, curY).setRotation(prog.t * 10);
        },
        onComplete: () => {
          head.destroy();
          this.tweens.add({
            targets: gfx,
            alpha: 0,
            duration: 240,
            onComplete: () => {
              gfx.destroy();
              resolve();
            },
          });
        },
      });
    });
  }

  /**
   * 2. `sun-moth-herald` (2-2 Dazzling Flutter)
   *    Rapid wingbeat scaleX oscillation -> broad shimmering wave of amber-white
   *    dust sweeping downward across the board, blinding the tile as it passes over.
   */
  private async playSunMothHeraldAttack(
    originX: number,
    originY: number,
    impactX: number,
    impactY: number,
    attackLabel: string,
    outcome: { rawDamage: number; shieldAbsorbed: number; hpDamage: number },
    shouldBlind: boolean
  ): Promise<void> {
    if (!this.enemyRig) return;

    // Wind-up: rapid wingbeat flapping pulse on scaleX
    const flapScales = [0.74, 1.18, 0.72, 1.2, 0.82, 1.12];
    for (const sx of flapScales) {
      await this.tweenTo(this.enemyRig, { scaleX: sx, scaleY: 1.0 + (1 - sx) * 0.25 }, 72, 'Sine.easeInOut');
    }
    await this.tweenTo(this.enemyRig, { scaleX: 1.14, scaleY: 1.06 }, 95, 'Back.easeOut');

    this.spawnFloatingText(originX, originY - 56, `${attackLabel}!`, '#fff3b8', 20);
    audioSynth.playEnemyAttack();

    // Pre-pick tile to blind so the glare fades in right as the dust wave passes over it
    const newlyBlinded = shouldBlind ? this.board.blindRandomTiles(1, false) : [];
    const blindState = newlyBlinded.map((t) => {
      const vis = this.tileContainers.get(t.id);
      return { id: t.id, y: vis ? vis.y : LAYOUT.boardCenterY, triggered: false };
    });

    const startY = originY + 26;
    const endY = impactY;
    const waveBand = this.add
      .rectangle(LAYOUT.boardCenterX, startY, BOARD_INNER_SIZE + 60, 44, 0xffd966, 0.28)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(46);

    const dustColors = [0xfff3b8, 0xffd966, 0xf5c84c];
    const prog = { t: 0 };

    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: prog,
        t: 1,
        duration: 780,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const curY = Phaser.Math.Linear(startY, endY, prog.t);
          const halfSpread = Phaser.Math.Linear(76, BOARD_INNER_SIZE / 2 + 24, Math.min(1, prog.t * 1.4));
          waveBand.setY(curY);
          waveBand.setDisplaySize(halfSpread * 2, 42 + Math.sin(prog.t * Math.PI) * 20);
          waveBand.setAlpha(0.18 + Math.sin(prog.t * Math.PI) * 0.24);

          // Spawn shimmering amber-white dust motes fanning outward
          for (let i = 0; i < 3; i++) {
            const dx = Phaser.Math.FloatBetween(-halfSpread, halfSpread);
            const mote = this.add
              .image(originX + dx * 0.92, curY + Phaser.Math.FloatBetween(-16, 16), i === 0 ? 'fx-spark' : 'fx-orb')
              .setScale(Phaser.Math.FloatBetween(0.42, 0.85))
              .setTint(dustColors[(i + Math.floor(prog.t * 20)) % dustColors.length])
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(48);
            this.tweens.add({
              targets: mote,
              x: mote.x + Phaser.Math.FloatBetween(-24, 24),
              y: mote.y + Phaser.Math.FloatBetween(10, 34),
              scale: 0.08,
              alpha: 0,
              duration: Phaser.Math.Between(360, 560),
              ease: 'Quad.easeOut',
              onComplete: () => mote.destroy(),
            });
          }

          // Trigger sun-glare overlay right as the dust wave touches the chosen tile
          for (const bs of blindState) {
            if (!bs.triggered && curY >= bs.y - 10) {
              bs.triggered = true;
              this.applyBlindTileOverlay(bs.id);
            }
          }
        },
        onComplete: () => {
          waveBand.destroy();
          for (const bs of blindState) {
            if (!bs.triggered) {
              bs.triggered = true;
              this.applyBlindTileOverlay(bs.id);
            }
          }
          resolve();
        },
      });
    });

    const settle = this.tweenTo(this.enemyRig, { scaleX: 1, scaleY: 1, y: originY }, 340, 'Back.easeOut');
    this.playHeroAttackImpact(impactX, impactY, outcome, 0xf5c84c, 0xfff3b8, 0.013, 'fx-spark');
    await Promise.all([settle, this.delay(420)]);
  }

  /**
   * 3. `gilded-bark-stag` (2-3 Sunburst Antlers)
   *    Heavy downward stomp / head-nod with golden rim glow -> sharp, wide
   *    curved crescent arc of golden glare sweeping down across the board.
   */
  private async playGildedBarkStagAttack(
    originX: number,
    originY: number,
    impactX: number,
    impactY: number,
    attackLabel: string,
    outcome: { rawDamage: number; shieldAbsorbed: number; hpDamage: number }
  ): Promise<void> {
    if (!this.enemyRig) return;

    // Wind-up: brief downward head-nod / stomp with subtle golden rim glow
    const rimGlow = this.add
      .image(originX, originY + 8, 'fx-orb')
      .setScale(1.2)
      .setTint(0xf5a607)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(43);
    this.tweens.add({ targets: rimGlow, scale: 3.1, alpha: 0.62, duration: 220, yoyo: true, onComplete: () => rimGlow.destroy() });

    await this.tweenTo(this.enemyRig, { y: originY + 20, scaleX: 1.08, scaleY: 0.94 }, 170, 'Quad.easeIn');
    this.cameras.main.shake(120, 0.006);
    await this.tweenTo(this.enemyRig, { y: originY - 6, scaleX: 1.12, scaleY: 1.1 }, 140, 'Back.easeOut');

    this.spawnFloatingText(originX, originY - 56, `${attackLabel}!`, '#ffe082', 20);
    audioSynth.playEnemyAttack();

    // True smooth curved half-moon crescent blade sweeping downward from the antlers
    const arcGfx = this.add.graphics().setDepth(50).setBlendMode(Phaser.BlendModes.ADD);
    const startY = originY + 28;
    const endY = impactY;
    const prog = { t: 0 };

    const drawHalfMoonCrescent = (
      cx: number,
      cy: number,
      radius: number,
      thickness: number,
      color: number,
      alpha: number
    ) => {
      const startAng = Math.PI * 0.14;
      const endAng = Math.PI * 0.86;
      const steps = 28;
      arcGfx.fillStyle(color, alpha);
      arcGfx.beginPath();
      // Outer circular arc (left -> bottom -> right)
      for (let i = 0; i <= steps; i++) {
        const a = Phaser.Math.Linear(startAng, endAng, i / steps);
        const px = cx + Math.cos(a) * radius;
        const py = cy + Math.sin(a) * radius;
        if (i === 0) arcGfx.moveTo(px, py);
        else arcGfx.lineTo(px, py);
      }
      // Inner offset return arc (right -> bottom -> left), tapering cleanly to pointed tips
      const innerOffsetY = -thickness;
      const innerRadius = Math.max(8, radius - thickness * 0.18);
      for (let i = steps; i >= 0; i--) {
        const a = Phaser.Math.Linear(startAng, endAng, i / steps);
        const taper = Math.sin((i / steps) * Math.PI);
        const px = cx + Math.cos(a) * innerRadius;
        const py = cy + Math.sin(a) * innerRadius + innerOffsetY * taper;
        arcGfx.lineTo(px, py);
      }
      arcGfx.closePath();
      arcGfx.fillPath();
    };

    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: prog,
        t: 1,
        duration: 660,
        ease: 'Cubic.easeIn',
        onUpdate: () => {
          const radius = Phaser.Math.Linear(96, BOARD_INNER_SIZE / 2 + 24, prog.t);
          const cy = Phaser.Math.Linear(startY - radius * 0.45, endY - radius * 0.72, prog.t);
          const cx = LAYOUT.boardCenterX;

          arcGfx.clear();
          // Outer radiant amber-gold half-moon aura
          drawHalfMoonCrescent(cx, cy, radius + 6, 30, 0xf5a607, 0.48);
          // Mid luminous gold crescent blade
          drawHalfMoonCrescent(cx, cy, radius + 2, 19, 0xffe082, 0.88);
          // Crisp incandescent white-gold razor leading edge
          drawHalfMoonCrescent(cx, cy, radius, 8, 0xfff8d6, 0.98);

          // Shimmering particle trail fanning outward along the full curve (tapering at tips)
          const startAng = Math.PI * 0.16;
          const endAng = Math.PI * 0.84;
          for (let i = 0; i < 4; i++) {
            const frac = Phaser.Math.FloatBetween(0.05, 0.95);
            const tipTaper = Math.sin(frac * Math.PI);
            const a = Phaser.Math.Linear(startAng, endAng, frac);
            const sx = cx + Math.cos(a) * radius;
            const sy = cy + Math.sin(a) * radius;
            const sp = this.add
              .image(
                sx + Phaser.Math.FloatBetween(-6, 6),
                sy + Phaser.Math.FloatBetween(-4, 8),
                i % 2 === 0 ? 'fx-spark' : 'fx-orb'
              )
              .setScale(Phaser.Math.FloatBetween(0.28, 0.68) * (0.45 + tipTaper * 0.65))
              .setTint(i === 0 ? 0xfff8d6 : i === 1 ? 0xffe082 : 0xf5a607)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(49);
            this.tweens.add({
              targets: sp,
              x: sp.x + Math.cos(a) * Phaser.Math.FloatBetween(8, 22),
              y: sp.y - Phaser.Math.FloatBetween(14, 34),
              alpha: 0,
              scale: 0.06,
              duration: Phaser.Math.Between(300, 460),
              ease: 'Quad.easeOut',
              onComplete: () => sp.destroy(),
            });
          }
        },
        onComplete: () => {
          this.tweens.add({
            targets: arcGfx,
            alpha: 0,
            duration: 180,
            onComplete: () => {
              arcGfx.destroy();
              resolve();
            },
          });
        },
      });
    });

    const settle = this.tweenTo(this.enemyRig, { y: originY, scaleX: 1, scaleY: 1 }, 340, 'Back.easeOut');
    this.playHeroAttackImpact(impactX, impactY, outcome, 0xf5a607, 0xfff8d6, 0.016, 'fx-spark');
    await Promise.all([settle, this.delay(420)]);
  }

  /**
   * 4. `resonant-gale-wisp` (2-5 Gale Glare)
   *    Swirling violet-white aura tighten -> whistling horizontal wind & starlight
   *    ring whipping across the center of the board, syncing `blind-center-1`.
   */
  private async playResonantGaleWispAttack(
    originX: number,
    originY: number,
    impactX: number,
    impactY: number,
    attackLabel: string,
    outcome: { rawDamage: number; shieldAbsorbed: number; hpDamage: number },
    shouldBlindCenter: boolean
  ): Promise<void> {
    if (!this.enemyRig) return;

    // Wind-up: quick swirling spin/tighten of violet-white aura around the wisp
    const auraRing = this.add
      .image(originX, originY + 8, 'fx-ring')
      .setScale(2.1)
      .setTint(0xc77dff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(45);
    this.tweens.add({
      targets: auraRing,
      scale: 0.35,
      angle: 320,
      alpha: 0.9,
      duration: 360,
      ease: 'Quad.easeIn',
      onComplete: () => auraRing.destroy(),
    });
    await this.tweenTo(this.enemyRig, { scaleX: 1.16, scaleY: 1.16, rotation: 0.14 }, 180, 'Sine.easeOut');
    await this.tweenTo(this.enemyRig, { rotation: -0.1 }, 160, 'Sine.easeInOut');

    this.spawnFloatingText(originX, originY - 56, `${attackLabel}!`, '#e6d6ff', 20);
    audioSynth.playEnemyAttack();

    // Whistling horizontal ring whipping sideways across the center of the board
    const centerY = LAYOUT.boardCenterY;
    const bandFlash = this.add
      .rectangle(LAYOUT.boardCenterX, centerY, BOARD_INNER_SIZE + 16, 76, 0xe6d6ff, 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(45);

    const ringGfx = this.add.graphics().setDepth(50).setBlendMode(Phaser.BlendModes.ADD);
    const newlyBlinded = shouldBlindCenter ? this.board.blindRandomTiles(1, true) : [];
    let blindedTriggered = false;

    const prog = { t: 0 };
    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: prog,
        t: 1,
        duration: 620,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const rx = Phaser.Math.Linear(BOARD_LEFT - 20, BOARD_LEFT + BOARD_INNER_SIZE + 20, prog.t);
          ringGfx.clear();
          // Outer violet wind ribbon
          ringGfx.lineStyle(12, 0xc77dff, 0.55);
          ringGfx.strokeEllipse(rx, centerY, 96, 36);
          // Mid lavender starlight ribbon
          ringGfx.lineStyle(5, 0xe6d6ff, 0.9);
          ringGfx.strokeEllipse(rx, centerY, 84, 28);
          // Bright crisp white-gold inner gleam
          ringGfx.lineStyle(2.5, 0xfff8d6, 1);
          ringGfx.strokeEllipse(rx, centerY, 72, 22);

          bandFlash.setAlpha(Math.sin(prog.t * Math.PI) * 0.24);

          if (Math.random() < 0.75) {
            const sp = this.add
              .image(rx + Phaser.Math.FloatBetween(-24, 24), centerY + Phaser.Math.FloatBetween(-20, 20), Math.random() < 0.5 ? 'fx-spark' : 'fx-orb')
              .setScale(Phaser.Math.FloatBetween(0.35, 0.78))
              .setTint(Math.random() < 0.5 ? 0xc77dff : 0xfff8d6)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(49);
            this.tweens.add({
              targets: sp,
              x: sp.x + 34,
              alpha: 0,
              scale: 0.08,
              duration: 320,
              onComplete: () => sp.destroy(),
            });
          }

          // Trigger center sun-glare overlay right as the whistling ring passes the center
          if (!blindedTriggered && prog.t >= 0.5) {
            blindedTriggered = true;
            for (const bt of newlyBlinded) {
              this.applyBlindTileOverlay(bt.id);
            }
          }
        },
        onComplete: () => {
          ringGfx.destroy();
          bandFlash.destroy();
          if (!blindedTriggered) {
            for (const bt of newlyBlinded) {
              this.applyBlindTileOverlay(bt.id);
            }
          }
          resolve();
        },
      });
    });

    // Curve the starlight vortex down from board center to strike the Hero bar
    const orb = this.add
      .image(LAYOUT.boardCenterX, centerY, 'fx-ring')
      .setScale(1.1)
      .setTint(0xe6d6ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(51);
    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: orb,
        x: impactX,
        y: impactY,
        scale: 0.55,
        angle: 280,
        duration: 360,
        ease: 'Quad.easeIn',
        onComplete: () => {
          orb.destroy();
          resolve();
        },
      });
    });

    const settle = this.tweenTo(this.enemyRig, { rotation: 0, scaleX: 1, scaleY: 1, x: originX, y: originY }, 340, 'Back.easeOut');
    this.playHeroAttackImpact(impactX, impactY, outcome, 0xc77dff, 0xe6d6ff, 0.015, 'fx-spark');
    await Promise.all([settle, this.delay(420)]);
  }

  /**
   * 5. `lantern-leaf-guardian` (2-7 Blinding Bough)
   *    Rising lift motion + resonant metallic chime SFX + flanking golden lantern
   *    orbs -> broad sweeping amber light curtain/fan washing down to the Hero dock.
   */
  private async playLanternLeafGuardianAttack(
    originX: number,
    originY: number,
    impactX: number,
    impactY: number,
    attackLabel: string,
    outcome: { rawDamage: number; shieldAbsorbed: number; hpDamage: number },
    shouldBlind: boolean
  ): Promise<void> {
    if (!this.enemyRig) return;

    // Wind-up: rising lift + chime SFX + two bright golden lantern glow orbs flanking guardian
    audioSynth.playSpell('light');
    const leftLantern = this.add
      .image(originX - 68, originY + 8, 'fx-orb')
      .setScale(0.35)
      .setTint(0xffe082)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(48);
    const rightLantern = this.add
      .image(originX + 68, originY + 8, 'fx-orb')
      .setScale(0.35)
      .setTint(0xffe082)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(48);

    this.tweens.add({ targets: [leftLantern, rightLantern], scale: 2.3, duration: 340, ease: 'Back.easeOut' });
    await this.tweenTo(this.enemyRig, { y: originY - 18, scaleX: 1.08, scaleY: 1.08 }, 340, 'Sine.easeOut');

    this.spawnFloatingText(originX, originY - 62, `${attackLabel}!`, '#ffe082', 20);
    audioSynth.playEnemyAttack();

    // Broad sweeping curtain/fan of warm amber light (trapezoid expanding downward)
    const curtainGfx = this.add.graphics().setDepth(48).setBlendMode(Phaser.BlendModes.ADD);
    const topY = originY + 12;
    const prog = { t: 0 };

    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: prog,
        t: 1,
        duration: 740,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const bottomY = Phaser.Math.Linear(topY + 40, impactY + 26, prog.t);
          const halfTop = 76;
          const halfBot = Phaser.Math.Linear(110, BOARD_INNER_SIZE / 2 + 52, prog.t);
          const alpha = Math.sin(prog.t * Math.PI) * 0.44;

          curtainGfx.clear();
          // Soft outer amber fan
          curtainGfx.fillStyle(0xf5a607, alpha * 0.72);
          curtainGfx.beginPath();
          curtainGfx.moveTo(originX - halfTop, topY);
          curtainGfx.lineTo(originX + halfTop, topY);
          curtainGfx.lineTo(originX + halfBot, bottomY);
          curtainGfx.lineTo(originX - halfBot, bottomY);
          curtainGfx.closePath();
          curtainGfx.fillPath();

          // Brighter warm gold inner beam
          curtainGfx.fillStyle(0xffe082, alpha * 0.52);
          curtainGfx.beginPath();
          curtainGfx.moveTo(originX - halfTop * 0.56, topY);
          curtainGfx.lineTo(originX + halfTop * 0.56, topY);
          curtainGfx.lineTo(originX + halfBot * 0.62, bottomY);
          curtainGfx.lineTo(originX - halfBot * 0.62, bottomY);
          curtainGfx.closePath();
          curtainGfx.fillPath();

          // Shimmering curtain leading edge
          curtainGfx.lineStyle(5, 0xfff8d6, alpha * 1.45);
          curtainGfx.lineBetween(originX - halfBot, bottomY, originX + halfBot, bottomY);
        },
        onComplete: () => {
          this.tweens.add({
            targets: curtainGfx,
            alpha: 0,
            duration: 240,
            onComplete: () => {
              curtainGfx.destroy();
              resolve();
            },
          });
        },
      });
    });

    leftLantern.destroy();
    rightLantern.destroy();

    if (shouldBlind) {
      const newlyBlinded = this.board.blindRandomTiles(1, false);
      for (const bt of newlyBlinded) {
        this.applyBlindTileOverlay(bt.id);
      }
    }

    const settle = this.tweenTo(this.enemyRig, { y: originY, scaleX: 1, scaleY: 1 }, 360, 'Back.easeOut');
    this.playHeroAttackImpact(impactX, impactY, outcome, 0xf5a607, 0xffe082, 0.015, 'fx-orb');
    await Promise.all([settle, this.delay(420)]);
  }

  /**
   * 6. `solstice-roc` (2-8 Boss)
   *    Phase 1 (`Sunflare Sweep`): Dual sweeping golden wing-arc ribbons casting
   *      a warm heavy amber curtain rolling down onto the Hero dock.
   *    Phase 2 (`High-Noon Scorch`): Blinding white-gold sunburst from crest ->
   *      harsh wavy diagonal bands of sun-glare + golden-white spark rain.
   */
  private async playSolsticeRocAttack(
    originX: number,
    originY: number,
    impactX: number,
    impactY: number,
    attackLabel: string,
    outcome: { rawDamage: number; shieldAbsorbed: number; hpDamage: number },
    isPhase2: boolean
  ): Promise<void> {
    if (!this.enemyRig) return;

    await this.tweenTo(this.enemyRig, { scaleX: 1.16, scaleY: 1.14, y: originY - 12 }, 220, 'Back.easeOut');
    this.spawnFloatingText(originX, originY - 64, `${attackLabel}!`, isPhase2 ? '#ffffff' : '#ffe082', 22);
    audioSynth.playEnemyAttack();

    if (!isPhase2) {
      // Phase 1 — Sunflare Sweep: dual sweeping wing-arc ribbons + heavy amber curtain
      const wingGfx = this.add.graphics().setDepth(50).setBlendMode(Phaser.BlendModes.ADD);
      const wingProg = { t: 0 };
      await new Promise<void>((resolve) => {
        this.tweens.add({
          targets: wingProg,
          t: 1,
          duration: 620,
          ease: 'Sine.easeInOut',
          onUpdate: () => {
            const sweep = wingProg.t;
            const span = Phaser.Math.Linear(40, GAME_WIDTH / 2 + 12, sweep);
            const alpha = Math.sin(sweep * Math.PI) * 0.9;
            wingGfx.clear();

            // Left-to-right golden wing arc
            wingGfx.lineStyle(18, 0xf5a607, alpha * 0.55);
            wingGfx.beginPath();
            wingGfx.arc(originX - 24, originY + 24, span, Math.PI * 1.15, Math.PI * 1.85, false);
            wingGfx.strokePath();
            wingGfx.lineStyle(6, 0xfff8d6, alpha);
            wingGfx.beginPath();
            wingGfx.arc(originX - 24, originY + 24, span, Math.PI * 1.15, Math.PI * 1.85, false);
            wingGfx.strokePath();

            // Right-to-left golden wing arc
            wingGfx.lineStyle(18, 0xf5a607, alpha * 0.55);
            wingGfx.beginPath();
            wingGfx.arc(originX + 24, originY + 24, span, Math.PI * 0.15, Math.PI * 0.85, false);
            wingGfx.strokePath();
            wingGfx.lineStyle(6, 0xfff8d6, alpha);
            wingGfx.beginPath();
            wingGfx.arc(originX + 24, originY + 24, span, Math.PI * 0.15, Math.PI * 0.85, false);
            wingGfx.strokePath();
          },
          onComplete: () => {
            wingGfx.destroy();
            resolve();
          },
        });
      });

      const curtain = this.add
        .rectangle(LAYOUT.boardCenterX, originY + 40, GAME_WIDTH, 110, 0xf5a607, 0.36)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(48);
      await new Promise<void>((resolve) => {
        this.tweens.add({
          targets: curtain,
          y: impactY,
          scaleY: 1.45,
          alpha: 0.16,
          duration: 620,
          ease: 'Sine.easeIn',
          onComplete: () => {
            curtain.destroy();
            resolve();
          },
        });
      });

      const settle = this.tweenTo(this.enemyRig, { y: originY, scaleX: 1, scaleY: 1 }, 360, 'Back.easeOut');
      this.playHeroAttackImpact(impactX, impactY, outcome, 0xf5a607, 0xffe082, 0.017, 'fx-spark');
      await Promise.all([settle, this.delay(440)]);
    } else {
      // Phase 2 — High-Noon Scorch: blinding white-gold sunburst -> wavy diagonal glare bands + spark rain
      const burstCore = this.add
        .image(originX, originY - 10, 'fx-orb')
        .setScale(0.4)
        .setTint(0xffffff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(52);
      const burstMid = this.add
        .image(originX, originY - 10, 'fx-orb')
        .setScale(0.5)
        .setTint(0xfff3b8)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(51);
      const burstOuter = this.add
        .image(originX, originY - 10, 'fx-ring')
        .setScale(0.6)
        .setTint(0xf5a607)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(50);

      this.tweens.add({ targets: burstCore, scale: 4.8, alpha: 0, duration: 540, ease: 'Cubic.easeOut', onComplete: () => burstCore.destroy() });
      this.tweens.add({ targets: burstMid, scale: 6.2, alpha: 0, duration: 640, ease: 'Cubic.easeOut', onComplete: () => burstMid.destroy() });
      this.tweens.add({ targets: burstOuter, scale: 4.6, alpha: 0, duration: 680, ease: 'Cubic.easeOut', onComplete: () => burstOuter.destroy() });

      await this.delay(220);

      const bandGfx = this.add.graphics().setDepth(49).setBlendMode(Phaser.BlendModes.ADD);
      const scorchProg = { t: 0 };
      await new Promise<void>((resolve) => {
        this.tweens.add({
          targets: scorchProg,
          t: 1,
          duration: 780,
          ease: 'Sine.easeIn',
          onUpdate: () => {
            const p = scorchProg.t;
            const alpha = Math.sin(p * Math.PI) * 0.72;
            bandGfx.clear();

            // 3 harsh wavy bands of sun-glare sweeping diagonally across the entire board
            for (let b = 0; b < 3; b++) {
              const offsetY = Phaser.Math.Linear(BOARD_TOP - 80, impactY + 40, p) + (b - 1) * 76;
              bandGfx.lineStyle(22, 0xf5a607, alpha * 0.55);
              bandGfx.beginPath();
              for (let s = 0; s <= 12; s++) {
                const sx = -20 + (s / 12) * (GAME_WIDTH + 40);
                const sy = offsetY + (s - 6) * 16 + Math.sin(s * 0.9 + p * 8 + b * 2) * 14;
                if (s === 0) bandGfx.moveTo(sx, sy);
                else bandGfx.lineTo(sx, sy);
              }
              bandGfx.strokePath();

              bandGfx.lineStyle(6, 0xfff8d6, alpha * 0.95);
              bandGfx.beginPath();
              for (let s = 0; s <= 12; s++) {
                const sx = -20 + (s / 12) * (GAME_WIDTH + 40);
                const sy = offsetY + (s - 6) * 16 + Math.sin(s * 0.9 + p * 8 + b * 2) * 14;
                if (s === 0) bandGfx.moveTo(sx, sy);
                else bandGfx.lineTo(sx, sy);
              }
              bandGfx.strokePath();
            }

            // Golden-white spark rain
            for (let r = 0; r < 2; r++) {
              const rx = Phaser.Math.FloatBetween(18, GAME_WIDTH - 18);
              const ry = Phaser.Math.Linear(originY, impactY, p) + Phaser.Math.FloatBetween(-60, 40);
              const sp = this.add
                .image(rx, ry, r === 0 ? 'fx-spark' : 'fx-orb')
                .setScale(Phaser.Math.FloatBetween(0.45, 0.92))
                .setTint(r === 0 ? 0xffffff : 0xffe082)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(51);
              this.tweens.add({
                targets: sp,
                x: sp.x + 28,
                y: sp.y + 84,
                alpha: 0,
                scale: 0.08,
                duration: 360,
                onComplete: () => sp.destroy(),
              });
            }
          },
          onComplete: () => {
            bandGfx.destroy();
            resolve();
          },
        });
      });

      const settle = this.tweenTo(this.enemyRig, { y: originY, scaleX: 1, scaleY: 1 }, 360, 'Back.easeOut');
      this.playHeroAttackImpact(impactX, impactY, outcome, 0xfff3b8, 0xffffff, 0.02, 'fx-spark');
      await Promise.all([settle, this.delay(460)]);
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    fontSize = 19
  ): void {
    const label = this.add
      .text(x, y, text, {
        fontFamily: FONT_TITLE,
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color,
        stroke: '#0B1F1A',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setScale(0.65)
      .setDepth(58);

    this.tweens.add({
      targets: label,
      scale: 1.08,
      duration: 140,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: label,
          y: y - 42,
          alpha: 0,
          duration: 820,
          ease: 'Cubic.easeOut',
          onComplete: () => label.destroy(),
        });
      },
    });
  }

  /**
   * Larger, bolder floating boon callout for hero spells (+HP, +SHIELD, Elemental Breeze).
   * Pops to 1.25x scale with thick stroke and stays readable longer on mobile.
   */
  private spawnBoonCallout(
    x: number,
    y: number,
    text: string,
    color: string,
    fontSize = 34
  ): void {
    const label = this.add
      .text(x, y, text, {
        fontFamily: FONT_TITLE,
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color,
        stroke: '#0B1F1A',
        strokeThickness: 7,
        shadow: {
          offsetX: 0,
          offsetY: 3,
          color: '#030a08',
          blur: 8,
          fill: true,
        },
      })
      .setOrigin(0.5)
      .setScale(0.55)
      .setDepth(72);

    this.tweens.add({
      targets: label,
      scale: 1.25,
      duration: 190,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: label,
          scale: 1.05,
          duration: 140,
          ease: 'Sine.easeInOut',
          onComplete: () => {
            this.tweens.add({
              targets: label,
              y: y - 62,
              alpha: 0,
              delay: 280,
              duration: 980,
              ease: 'Cubic.easeOut',
              onComplete: () => label.destroy(),
            });
          },
        });
      },
    });
  }

  // ---------------------------------------------------------------------------
  // UI REFRESHING
  // ---------------------------------------------------------------------------

  private refreshAllUi(immediateEnemyHp: boolean): void {
    if (immediateEnemyHp) {
      this.displayedEnemyHpPct = this.rpgState.getEnemyHpPercent();
      this.drawEnemyHpBar(this.displayedEnemyHpPct);
    }
    this.refreshObjectiveBadges();
    this.refreshEnemyIntent();
    this.refreshHeroBars();
    this.refreshSpellButtons();
  }

  private animateEnemyHpBarTo(targetPct: number, duration: number): void {
    const state = { pct: this.displayedEnemyHpPct };
    this.tweens.add({
      targets: state,
      pct: targetPct,
      duration,
      ease: 'Quad.easeOut',
      onUpdate: () => {
        this.displayedEnemyHpPct = state.pct;
        this.drawEnemyHpBar(this.displayedEnemyHpPct);
      },
      onComplete: () => {
        this.displayedEnemyHpPct = targetPct;
        this.drawEnemyHpBar(targetPct);
      },
    });
  }

  private drawEnemyHpBar(pct: number): void {
    const hpBarW = 456;
    const hpBarH = 26;
    const hpBarX = (GAME_WIDTH - hpBarW) / 2;
    const hpBarY = 192;

    const clamped = Phaser.Math.Clamp(pct, 0, 1);
    const fillW = Math.max(0, Math.round((hpBarW - 4) * clamped));

    this.enemyHpBarFill.clear();
    if (fillW > 2) {
      this.enemyHpBarFill.fillGradientStyle(
        THEME.hpEnemyGlow,
        THEME.hpEnemyGlow,
        THEME.hpEnemyFill,
        THEME.hpEnemyFill,
        1
      );
      this.enemyHpBarFill.fillRoundedRect(hpBarX + 2, hpBarY + 2, fillW, hpBarH - 4, 9);
    }

    const displayPct = Math.round(clamped * 100);
    this.enemyHpText.setText(displayPct > 0 ? `Corruption: ${displayPct}%` : 'Guardian Healed!');
  }

  private flashEnemyHpBar(): void {
    this.tweens.killTweensOf(this.enemyHpFlash);
    this.enemyHpFlash.setAlpha(0.55);
    this.tweens.add({
      targets: this.enemyHpFlash,
      alpha: 0,
      duration: 180,
      ease: 'Quad.easeOut',
    });
  }

  private refreshEnemyIntent(): void {
    const enc = this.rpgState.getCurrentEncounter();
    if (!enc) return;
    const turns = this.rpgState.turnsUntilEnemyAction;
    const urgent = turns === 1;

    const upcomingDmg = this.rpgState.getUpcomingEnemyDamage();
    this.enemyIntentTopText.setText(urgent ? 'ACTS NEXT!' : `Acts in ${turns} moves`);
    this.enemyIntentTopText.setColor(urgent ? '#ffd166' : THEME.parchment);
    this.enemyIntentSubText.setText(`Attack · ${upcomingDmg} dmg`);
    this.enemyIntentSubText.setColor(urgent ? '#ff99a3' : '#d6c59f');

    this.enemyIntentBg.clear();
    this.enemyIntentBg.fillStyle(urgent ? 0x5c1821 : THEME.woodDark, 0.9);
    this.enemyIntentBg.fillRoundedRect(14, 68, 160, 56, 13);
    this.enemyIntentBg.lineStyle(2, urgent ? 0xff7582 : THEME.goldMid, 0.95);
    this.enemyIntentBg.strokeRoundedRect(14, 68, 160, 56, 13);
  }

  private refreshObjectiveBadges(): void {
    for (const badge of this.objectiveBadges) {
      const obj = this.rpgState.objectives.find((o) => o.element === badge.element);
      if (!obj) continue;

      const objMeta = this.getObjectiveMeta(obj.element);
      const complete = obj.current >= obj.target;
      const frozen =
        !complete && (this.rpgState.briarFreezeActive || this.rpgState.glareFreezeActive);
      const ratio = Phaser.Math.Clamp(obj.current / obj.target, 0, 1);

      badge.bg.clear();
      badge.bg.fillStyle(complete ? 0x12472f : frozen ? 0x261436 : THEME.woodDark, 0.92);
      badge.bg.fillRoundedRect(0, 0, badge.width, badge.height, 13);
      badge.bg.lineStyle(2.2, complete ? THEME.goldBright : frozen ? 0x68f5ad : objMeta.colorNum, 1);
      badge.bg.strokeRoundedRect(0, 0, badge.width, badge.height, 13);

      badge.fill.clear();
      const progressW = Math.max(0, (badge.width - 8) * ratio);
      if (progressW > 2) {
        badge.fill.fillStyle(complete ? 0x1fd17a : frozen ? 0x8a2be2 : objMeta.colorNum, frozen ? 0.28 : 0.36);
        badge.fill.fillRoundedRect(4, 4, progressW, badge.height - 8, 9);
      }

      const vine = this.badgeVineOverlays.get(obj.element);
      if (vine) {
        vine.setAlpha(frozen ? 0.96 : 0);
      }

      badge.countText.setText(
        complete ? `${obj.target} / ${obj.target} ✓` : `${obj.current} / ${obj.target}`
      );
      badge.countText.setColor(complete ? '#8ff5bd' : frozen ? '#d8b4ff' : '#ffffff');
    }
  }

  private refreshHeroBars(): void {
    const { x, y, width } = LAYOUT.heroPanel;
    const lvBadgeW = 54;
    const lvGap = 7;
    const rightStartX = x + 150 + lvBadgeW + lvGap;
    const rightWidth = width - 164 - lvBadgeW - lvGap;
    const innerW = rightWidth - 4;
    const row1Y = y + 19;
    const hpH = 30;
    const innerH = hpH - 4;

    const { hp, maxHp, shield } = this.rpgState.hero;
    const totalPool = Math.max(maxHp, hp + shield);
    const hpFillW = hp > 0 ? Math.max(18, Math.round(innerW * (hp / totalPool))) : 0;
    const shieldFillW = shield > 0 ? Math.max(18, Math.round(innerW * (shield / totalPool))) : 0;
    const clampedShieldW = Math.min(shieldFillW, Math.max(0, innerW - hpFillW));

    this.heroHpFill.clear();
    if (hpFillW > 2) {
      const hpPct = Phaser.Math.Clamp(hp / maxHp, 0, 1);
      const hpColor = hpPct <= 0.3 ? 0xe62247 : THEME.hpHeroFill;
      this.heroHpFill.fillStyle(hpColor, 1);
      this.heroHpFill.fillRoundedRect(rightStartX + 2, row1Y + 2, hpFillW, innerH, 9);
      this.heroHpFill.fillStyle(0xffffff, 0.16);
      this.heroHpFill.fillRoundedRect(rightStartX + 4, row1Y + 3, Math.max(0, hpFillW - 4), 8, 5);
    }

    this.heroShieldFill.clear();
    this.heroShieldAura.clear();
    if (shield > 0 && clampedShieldW > 2) {
      // Shield pushes directly into the right side of the unified Health bar!
      const sx = rightStartX + 2 + hpFillW;
      this.heroShieldFill.fillStyle(THEME.shieldFill, 0.96);
      this.heroShieldFill.fillRoundedRect(sx, row1Y + 2, clampedShieldW, innerH, 9);
      this.heroShieldFill.fillStyle(0xffffff, 0.24);
      this.heroShieldFill.fillRoundedRect(sx + 2, row1Y + 3, Math.max(0, clampedShieldW - 4), 8, 5);

      // Glowing animated aura around the unified bar while shielded
      this.heroShieldAura.lineStyle(6, 0x26c6da, 0.42);
      this.heroShieldAura.strokeRoundedRect(rightStartX - 3, row1Y - 3, rightWidth + 6, hpH + 6, 13);
      this.heroShieldAura.lineStyle(2, 0x8ef7ff, 0.95);
      this.heroShieldAura.strokeRoundedRect(rightStartX - 1, row1Y - 1, rightWidth + 2, hpH + 2, 11);

      // Split text: simple HP number in HP section, simple Shield number in blue section
      this.heroHpText.setText(`${hp}`);
      this.heroHpText.setX(rightStartX + 2 + hpFillW / 2);
      this.heroShieldText.setVisible(true);
      this.heroShieldText.setText(`${shield}`);
      this.heroShieldText.setX(sx + clampedShieldW / 2);
    } else {
      this.heroHpText.setText(`${hp}`);
      this.heroHpText.setX(rightStartX + rightWidth / 2);
      this.heroShieldText.setVisible(false);
    }
  }

  private refreshSpellButtons(): void {
    for (const spell of this.rpgState.getEquippedSpells()) {
      const btn = this.spellButtons.get(spell.id);
      if (!btn) continue;

      const meta = ELEMENT_META[spell.element];
      const unlocked = this.rpgState.isSpellUnlocked(spell.id);
      const reqLevel = this.rpgState.getSpellUnlockLevel(spell.id);
      const currentMana = this.rpgState.mana[spell.element];
      const ratio = Phaser.Math.Clamp(currentMana / spell.cost, 0, 1);
      const cooldown = this.rpgState.spellCooldownTurns;
      const onCooldown = unlocked && cooldown > 0;
      const ready = unlocked && !onCooldown && this.rpgState.canCastSpell(spell.id);

      const hw = btn.width / 2;
      const hh = btn.height / 2;

      btn.glow.clear();
      btn.frame.clear();
      btn.chargeFill.clear();

      if (!unlocked) {
        btn.wasReady = false;
        btn.readyTween?.stop();
        btn.readyTween = undefined;
        btn.cooldownOverlay.setVisible(false);
        btn.container.setAlpha(1);
        btn.frame.fillGradientStyle(0x1e1714, 0x1e1714, 0x0e0a08, 0x0e0a08, 0.98);
        btn.frame.fillRoundedRect(-hw, -hh, btn.width, btn.height, 14);
        btn.frame.lineStyle(2, 0x5c5342, 0.9);
        btn.frame.strokeRoundedRect(-hw, -hh, btn.width, btn.height, 14);
        btn.costText.setText('');
        btn.lockLevelText.setText(`Lv. ${reqLevel}`);
        applyGoldGradient(btn.lockLevelText, '#FFE082', '#D98A00', '#0B1F1A', 4);
        btn.lockOverlay.setVisible(true);
        btn.lastCooldown = 0;
        continue;
      }
      btn.lockOverlay.setVisible(false);

      if (onCooldown) {
        btn.wasReady = false;
        btn.readyTween?.stop();
        btn.readyTween = undefined;
        btn.glow.setAlpha(1);
        btn.container.setAlpha(1);

        btn.frame.fillGradientStyle(0x241914, 0x241914, 0x120c09, 0x120c09, 0.96);
        btn.frame.fillRoundedRect(-hw, -hh, btn.width, btn.height, 14);
        btn.frame.lineStyle(2, 0x6b6048, 0.9);
        btn.frame.strokeRoundedRect(-hw, -hh, btn.width, btn.height, 14);

        // Draw prominent circular cooldown ring filling the skill box!
        const g = btn.cooldownRingGfx;
        g.clear();
        const rad = 34;
        g.fillStyle(0x160e08, 0.94);
        g.fillCircle(0, 0, rad);
        // Dark base track ring
        g.lineStyle(7, 0x3b2d1b, 0.9);
        g.strokeCircle(0, 0, rad);
        // Bright saturated burnished-gold remaining arc (2T = full circle, 1T = half circle)
        const frac = Phaser.Math.Clamp(cooldown / 2, 0, 1);
        const startAng = -Math.PI / 2;
        const endAng = startAng + Math.PI * 2 * frac;
        g.lineStyle(7, cooldown >= 2 ? 0xf5a607 : 0xffdf66, 1);
        g.beginPath();
        g.arc(0, 0, rad, startAng, endAng, false);
        g.strokePath();

        btn.cooldownNumberText.setText(`${cooldown}`);
        btn.cooldownOverlay.setVisible(true);

        if (btn.lastCooldown === 0) {
          // Smooth pop-in animation when cooldown starts
          this.tweens.killTweensOf(btn.cooldownOverlay);
          btn.cooldownOverlay.setScale(0.42).setAlpha(0);
          this.tweens.add({
            targets: btn.cooldownOverlay,
            scale: 1,
            alpha: 1,
            duration: 300,
            ease: 'Back.easeOut',
          });
        } else if (cooldown < btn.lastCooldown) {
          // Crisp tick bounce when cooldown decrements (2 -> 1)
          this.tweens.killTweensOf(btn.cooldownOverlay);
          btn.cooldownOverlay.setScale(1.26).setAlpha(1);
          this.tweens.add({
            targets: btn.cooldownOverlay,
            scale: 1,
            duration: 280,
            ease: 'Back.easeOut',
          });
        }
      } else {
        if (btn.lastCooldown > 0) {
          // Smooth expand-and-fade disappearance when cooldown finishes (1 -> 0)
          this.tweens.killTweensOf(btn.cooldownOverlay);
          this.tweens.add({
            targets: btn.cooldownOverlay,
            scale: 1.32,
            alpha: 0,
            duration: 260,
            ease: 'Quad.easeOut',
            onComplete: () => {
              btn.cooldownOverlay.setVisible(false);
              btn.cooldownOverlay.setScale(1);
            },
          });
        }

        if (ready) {
          btn.container.setAlpha(1);
          btn.glow.fillStyle(meta.glowNum, 0.42);
          btn.glow.fillRoundedRect(-hw - 5, -hh - 5, btn.width + 10, btn.height + 10, 16);

          btn.frame.fillGradientStyle(meta.colorNum, meta.colorNum, meta.darkNum, meta.darkNum, 0.94);
          btn.frame.fillRoundedRect(-hw, -hh, btn.width, btn.height, 14);
          btn.frame.lineStyle(3, THEME.goldBright, 1);
          btn.frame.strokeRoundedRect(-hw, -hh, btn.width, btn.height, 14);
          btn.frame.lineStyle(1, 0xfff3c4, 0.65);
          btn.frame.strokeRoundedRect(-hw + 4, -hh + 4, btn.width - 8, btn.height - 8, 11);

          if (!btn.wasReady) {
            btn.wasReady = true;
            btn.readyTween?.stop();
            btn.readyTween = this.tweens.add({
              targets: btn.glow,
              alpha: { from: 0.45, to: 1 },
              duration: 680,
              yoyo: true,
              repeat: -1,
              ease: 'Sine.easeInOut',
            });
          }
        } else {
          btn.container.setAlpha(1);
          btn.wasReady = false;
          btn.readyTween?.stop();
          btn.readyTween = undefined;
          btn.glow.setAlpha(1);

          btn.frame.fillGradientStyle(0x362013, 0x362013, 0x180e08, 0x180e08, 0.96);
          btn.frame.fillRoundedRect(-hw, -hh, btn.width, btn.height, 14);
          btn.frame.lineStyle(2, THEME.goldDark, 0.9);
          btn.frame.strokeRoundedRect(-hw, -hh, btn.width, btn.height, 14);
        }
      }

      btn.lastCooldown = cooldown;

      const barW = btn.width - 18;
      btn.chargeFill.fillStyle(0x0b1511, 0.95);
      btn.chargeFill.fillRoundedRect(-barW / 2, hh - 12, barW, 6, 3);
      if (ratio > 0) {
        btn.chargeFill.fillStyle(
          onCooldown ? 0x6b726f : ready ? THEME.goldBright : meta.colorNum,
          1
        );
        btn.chargeFill.fillRoundedRect(-barW / 2, hh - 12, Math.max(4, barW * ratio), 6, 3);
      }

      btn.costText.setText(onCooldown ? `${cooldown}T` : ready ? 'READY' : `${currentMana}/${spell.cost}`);
      btn.costText.setColor(onCooldown ? '#f7d16c' : ready ? '#fff2a6' : THEME.parchmentMuted);
    }
  }

  // ---------------------------------------------------------------------------
  // CALM VICTORY & FORGIVING DEFEAT OVERLAYS
  // ---------------------------------------------------------------------------

  private showVictoryOverlay(chapterComplete: boolean): void {
    const enc = this.rpgState.getCurrentEncounter();
    const xp = enc?.xpReward ?? 50;
    const fromChIdx = this.rpgState.chapterIndex;
    const fromStIdx = this.rpgState.stageIndex;
    const firstClear = !this.rpgState.isStageCompleted(this.currentStage.id);
    const hadBriarUnlocked = this.rpgState.isWeaponUnlocked('briar-scepter');
    const prevLevel = this.rpgState.hero.level;

    this.rpgState.markStageCompleted(fromChIdx, fromStIdx);

    let xpOutcome = { leveledUp: false, newLevel: prevLevel };
    if (enc) {
      xpOutcome = this.rpgState.awardXp(xp);
      this.rpgState.hero.hp = Math.min(this.rpgState.hero.maxHp, this.rpgState.hero.hp + 35);
    }

    // Roll & persist Stage Clear Coins + random crafting resources BEFORE rendering popup
    const stageRewards = this.rpgState.rollStageRewards(
      this.currentStage.id,
      this.currentStage.chapterNumber
    );
    this.rpgState.grantStageRewards(stageRewards);

    const newLevel = this.rpgState.hero.level;
    const pendingUnlocks: UnlockPopupItem[] = [];

    if (
      this.currentStage.id === '1-8' &&
      !hadBriarUnlocked &&
      this.rpgState.isWeaponUnlocked('briar-scepter')
    ) {
      const briar = WEAPON_CATALOG.find((w) => w.id === 'briar-scepter');
      if (briar) {
        pendingUnlocks.push({
          kind: 'WEAPON',
          name: briar.name,
          description: `${briar.statSummary}\nNew Spirit scepter forged from the Twilight Woods.`,
          textureKey: briar.textureKey,
          accentColor: ELEMENT_META[briar.element].colorNum,
        });
      }
    }

    const equippedSkills = this.rpgState.getWeaponSkills();
    for (const sk of equippedSkills) {
      if (prevLevel < sk.unlockLevel && newLevel >= sk.unlockLevel) {
        const meta = ELEMENT_META[sk.element ?? 'light'];
        pendingUnlocks.push({
          kind: 'SKILL',
          name: sk.name,
          description: `${sk.shortDesc}\nUnlocked at Lv. ${sk.unlockLevel} (${this.rpgState.getEquippedWeapon().name}).`,
          textureKey: meta.textureKey,
          accentColor: meta.colorNum,
        });
      }
    }

    const runUnlocksThen = (onAllDone: () => void) => {
      if (pendingUnlocks.length === 0) {
        onAllDone();
        return;
      }
      const next = (idx: number) => {
        if (idx >= pendingUnlocks.length) {
          onAllDone();
          return;
        }
        showUnlockPopup(this, pendingUnlocks[idx], {
          onContinue: () => next(idx + 1),
          onGoToHero: () => {
            runMistTransition(this, 'CharacterScene');
          },
        });
      };
      next(0);
    };

    const rewardPayload = {
      xp,
      leveledUp: xpOutcome.leveledUp,
      newLevel: xpOutcome.newLevel,
      coins: stageRewards.coins,
      resources: stageRewards.resources.filter((r) => r.count > 0),
    };

    if (chapterComplete) {
      const unlockNote =
        fromChIdx === 0 && firstClear ? '\nBriar Scepter & Sanctuary unlocked!' : '';
      this.buildModalOverlay({
        title: 'Chapter 1 Complete',
        subtitle: `The Twilight Woods are healed.\nChapter 2 — The Sunlit Canopy — is open!${unlockNote}`,
        accentColor: 0x0fc26c,
        showTrophyCrest: true,
        rewards: rewardPayload,
        primaryLabel: 'Return to Map',
        onPrimary: () => {
          runUnlocksThen(() => {
            runMistTransition(this, 'WorldMapScene', { chapterIndex: 0 });
          });
        },
        secondaryLabel: 'Return Home',
        onSecondary: () => {
          runUnlocksThen(() => {
            runMistTransition(this, 'HomeScene');
          });
        },
      });
      return;
    }

    const chapter = this.rpgState.getCurrentChapter();
    const toStIdx = Math.min(fromStIdx + 1, chapter.stages.length - 1);

    this.buildModalOverlay({
      title: 'GUARDIAN HEALED!',
      subtitle: `${enc?.name ?? 'The guardian'} rests calmly in the grove.\n+35 Hero HP restored`,
      accentColor: 0x0fc26c,
      showTrophyCrest: true,
      rewards: rewardPayload,
      primaryLabel: 'Next Stage',
      onPrimary: () => {
        runUnlocksThen(() => {
          runMistTransition(this, 'WorldMapScene', {
            chapterIndex: fromChIdx,
            fromStageIndex: fromStIdx,
            toStageIndex: toStIdx,
            autoStartNext: false,
          });
        });
      },
      secondaryLabel: 'Return to Map',
      onSecondary: () => {
        runUnlocksThen(() => {
          runMistTransition(this, 'WorldMapScene', {
            chapterIndex: fromChIdx,
            autoStartNext: false,
          });
        });
      },
    });
  }

  private showDefeatOverlay(): void {
    if (this.overlayActive) return;
    this.overlayActive = true;
    audioSynth.playDefeat();

    this.buildModalOverlay({
      title: 'Return to Rest',
      subtitle:
        'The twilight forest shelters you while you recover.\nGather your strength and try this stage again.',
      accentColor: 0xc9932e,
      primaryLabel: 'Try Again',
      onPrimary: () => {
        this.rpgState.retryCurrentStage();
        this.scene.restart({ rpgState: this.rpgState });
      },
      secondaryLabel: 'Home',
      onSecondary: () => {
        this.scene.start('HomeScene');
      },
    });
  }

  private buildModalOverlay(opts: {
    title: string;
    subtitle: string;
    accentColor: number;
    primaryLabel: string;
    onPrimary: () => void;
    secondaryLabel: string;
    onSecondary: () => void;
    showTrophyCrest?: boolean;
    rewards?: {
      xp: number;
      leveledUp: boolean;
      newLevel: number;
      coins: number;
      resources: Array<{ id: import('../types').ResourceId; count: number }>;
    };
  }): void {
    this.overlayContainer?.destroy();
    const root = this.add.container(0, 0).setDepth(100);
    this.overlayContainer = root;

    const scrim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.78)
      .setInteractive();
    root.add(scrim);

    const hasCrest = Boolean(opts.showTrophyCrest && this.textures.exists('logo-icon'));
    const hasRewards = Boolean(opts.rewards);
    const cardW = hasRewards ? 456 : 420;
    const cardH = hasRewards
      ? hasCrest
        ? opts.rewards?.leveledUp
          ? 520
          : 492
        : 468
      : hasCrest
        ? 336
        : 310;
    const cx = GAME_WIDTH / 2;
    const cy = hasCrest ? GAME_HEIGHT / 2 + 18 : GAME_HEIGHT / 2;

    const card = this.add.container(cx, cy).setScale(0.86).setAlpha(0);
    const bg = this.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.98);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    bg.fillStyle(THEME.bgDeep, 0.88);
    bg.fillRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 16);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);

    const titleY = hasRewards ? -cardH / 2 + 68 : hasCrest ? -84 : -96;
    const subY = hasRewards ? titleY + 56 : hasCrest ? -18 : -28;

    const title = this.add
      .text(0, titleY, opts.title, {
        fontFamily: FONT_TITLE,
        fontSize: '29px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    applyGoldGradient(title, '#FFE082', '#D98A00', '#0B1F1A', 5);

    const sub = this.add
      .text(0, subY, opts.subtitle, {
        fontFamily: FONT_BODY,
        fontSize: '18.5px',
        color: THEME.parchment,
        align: 'center',
        lineSpacing: 5,
      })
      .setOrigin(0.5);

    card.add([bg, title, sub]);

    // Unified horizontal Rewards section inside the Victory popup
    if (opts.rewards) {
      const divY = subY + 46;
      const div = this.add.graphics();
      div.lineStyle(1.6, THEME.goldMid, 0.55);
      div.lineBetween(-cardW / 2 + 34, divY, cardW / 2 - 34, divY);
      card.add(div);

      const rewTitle = this.add
        .text(0, divY + 20, 'REWARDS', {
          fontFamily: FONT_TITLE,
          fontSize: '15px',
          fontStyle: 'bold',
          color: THEME.goldText,
          letterSpacing: 3,
        })
        .setOrigin(0.5);
      applyGoldGradient(rewTitle, '#FFE082', '#D98A00', '#0B1F1A', 2);
      card.add(rewTitle);

      let rowCenterY = divY + 78;
      if (opts.rewards.leveledUp) {
        const lvlPill = this.add
          .text(0, divY + 42, `★ LEVEL UP! Lv. ${opts.rewards.newLevel} ★`, {
            fontFamily: FONT_TITLE,
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#8ff5bd',
            stroke: '#0B1F1A',
            strokeThickness: 3,
          })
          .setOrigin(0.5);
        card.add(lvlPill);
        rowCenterY = divY + 98;
      }

      const items: Array<{
        key: string | null;
        amount: string;
        isXp?: boolean;
        tooltipTitle: string;
        tooltipDetail: string;
      }> = [
        {
          key: null,
          amount: `+${opts.rewards.xp}`,
          isXp: true,
          tooltipTitle: 'Hero XP',
          tooltipDetail: (() => {
            const xpProg = this.rpgState.getXpProgress();
            return `Current: Lv. ${xpProg.level} · ${xpProg.currentXp} / ${xpProg.nextLevelXp} XP`;
          })(),
        },
        {
          key: 'res-coins',
          amount: `+${opts.rewards.coins}`,
          tooltipTitle: 'Coins',
          tooltipDetail: `Total in Bag: ${this.rpgState.coins}`,
        },
        ...opts.rewards.resources
          .filter((r) => r.count > 0)
          .map((r) => ({
            key: RESOURCE_MAP[r.id].textureKey,
            amount: `+${r.count}`,
            tooltipTitle: RESOURCE_MAP[r.id].name,
            tooltipDetail: `Total in Bag: ${this.rpgState.bag[r.id] ?? 0}`,
          })),
      ];

      const circleR = 34;
      const iconTargetSize = 51; // 50% larger than previous 34px icons!
      const spacing = items.length >= 4 ? 98 : 112;
      const startX = -((items.length - 1) * spacing) / 2;

      let activeTooltip: Phaser.GameObjects.Container | undefined;
      let activeTooltipIdx = -1;

      const dismissTooltip = () => {
        if (activeTooltip) {
          activeTooltip.destroy(true);
          activeTooltip = undefined;
        }
        activeTooltipIdx = -1;
      };

      // Dismiss tooltip when tapping anywhere on the scrim or card background
      scrim.on('pointerdown', dismissTooltip);
      const bgTapZone = this.add
        .zone(0, 0, cardW, cardH)
        .setInteractive();
      bgTapZone.on('pointerdown', dismissTooltip);
      card.add(bgTapZone);

      items.forEach((it, idx) => {
        const bx = startX + idx * spacing;

        const socket = this.add.graphics();
        // Soft drop shadow
        socket.fillStyle(0x040b09, 0.72);
        socket.fillCircle(bx, rowCenterY + 3, circleR + 2);
        // Dark-forest inner socket
        socket.fillStyle(0x0f2720, 0.98);
        socket.fillCircle(bx, rowCenterY, circleR);
        // Subtle inner rim highlight
        socket.lineStyle(2, 0x265c4b, 0.8);
        socket.strokeCircle(bx, rowCenterY, circleR - 3);
        // Burnished-gold outer rim
        socket.lineStyle(3, THEME.goldBright, 1);
        socket.strokeCircle(bx, rowCenterY, circleR);
        card.add(socket);

        if (it.isXp) {
          const xpTxt = this.add
            .text(bx, rowCenterY, 'XP', {
              fontFamily: FONT_TITLE,
              fontSize: '23px',
              fontStyle: 'bold',
              color: '#ffe082',
              stroke: '#0B1F1A',
              strokeThickness: 4,
            })
            .setOrigin(0.5);
          applyGoldGradient(xpTxt, '#FFF2B2', '#D98A00', '#0B1F1A', 4);
          card.add(xpTxt);
        } else if (it.key && this.textures.exists(it.key)) {
          const ic = this.add.image(bx, rowCenterY, it.key);
          ic.setScale(iconTargetSize / Math.max(1, ic.width, ic.height));
          card.add(ic);
        }

        const amt = this.add
          .text(bx, rowCenterY + circleR + 20, it.amount, {
            fontFamily: FONT_TITLE,
            fontSize: '20px',
            fontStyle: 'bold',
            color: THEME.goldText,
            stroke: '#0B1F1A',
            strokeThickness: 4,
          })
          .setOrigin(0.5);
        applyGoldGradient(amt, '#FFE8A3', '#D98A00', '#0B1F1A', 4);
        card.add(amt);

        // Interactive hit zone for reward tooltip
        const hit = this.add
          .zone(bx, rowCenterY + 6, circleR * 2 + 12, circleR * 2 + 34)
          .setInteractive({ useHandCursor: true });
        hit.on('pointerdown', (pointer: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
          event.stopPropagation();
          void pointer;
          audioSynth.unlock();
          audioSynth.playSelect();

          if (activeTooltipIdx === idx) {
            dismissTooltip();
            return;
          }

          dismissTooltip();
          activeTooltipIdx = idx;

          const tipW = 248;
          const tipH = 72;
          const clampedX = Phaser.Math.Clamp(bx, -cardW / 2 + tipW / 2 + 16, cardW / 2 - tipW / 2 - 16);
          const tipY = rowCenterY - circleR - tipH / 2 - 14;

          const tip = this.add.container(clampedX, tipY).setScale(0.9).setAlpha(0);
          const tg = this.add.graphics();
          tg.fillStyle(0x1f140d, 0.99);
          tg.fillRoundedRect(-tipW / 2, -tipH / 2, tipW, tipH, 14);
          tg.lineStyle(2.2, THEME.goldBright, 1);
          tg.strokeRoundedRect(-tipW / 2, -tipH / 2, tipW, tipH, 14);

          // Tiny downward pointer triangle anchored under badge x
          const arrowX = Phaser.Math.Clamp(bx - clampedX, -tipW / 2 + 22, tipW / 2 - 22);
          tg.fillStyle(0x1f140d, 1);
          tg.fillTriangle(arrowX - 8, tipH / 2 - 1, arrowX + 8, tipH / 2 - 1, arrowX, tipH / 2 + 9);
          tg.lineStyle(2, THEME.goldBright, 1);
          tg.lineBetween(arrowX - 8, tipH / 2, arrowX, tipH / 2 + 9);
          tg.lineBetween(arrowX + 8, tipH / 2, arrowX, tipH / 2 + 9);

          const tipTitle = this.add
            .text(0, -14, it.tooltipTitle, {
              fontFamily: FONT_TITLE,
              fontSize: '15.5px',
              fontStyle: 'bold',
              color: THEME.goldText,
            })
            .setOrigin(0.5);
          applyGoldGradient(tipTitle, '#FFE8A3', '#D98A00', '#0B1F1A', 2);

          const tipDetail = this.add
            .text(0, 12, it.tooltipDetail, {
              fontFamily: FONT_BODY,
              fontSize: '15px',
              color: THEME.parchment,
            })
            .setOrigin(0.5);

          tip.add([tg, tipTitle, tipDetail]);
          card.add(tip);
          activeTooltip = tip;

          this.tweens.add({
            targets: tip,
            scale: 1,
            alpha: 1,
            duration: 150,
            ease: 'Back.easeOut',
          });
        });
        card.add(hit);
      });
    }

    const primY = hasRewards ? cardH / 2 - 102 : hasCrest ? 64 : 52;
    const secY = hasRewards ? cardH / 2 - 42 : hasCrest ? 126 : 114;

    const primaryBtn = this.makeModalButton(0, primY, 260, 52, opts.primaryLabel, opts.accentColor, () => {
      audioSynth.playSelect();
      opts.onPrimary();
    });

    const secondaryBtn = this.makeModalButton(0, secY, 180, 40, opts.secondaryLabel, THEME.woodMid, () => {
      audioSynth.playSelect();
      opts.onSecondary();
    });

    card.add([primaryBtn, secondaryBtn]);

    // Golden "W" trophy crest medallion overlapping the top border of victory/completion cards
    if (hasCrest) {
      const crest = this.add.container(0, -cardH / 2 - 4).setScale(0.35);

      const glowOrb = this.add
        .image(0, 0, 'fx-orb')
        .setScale(2.7)
        .setTint(0xffe07a)
        .setAlpha(0.75)
        .setBlendMode(Phaser.BlendModes.ADD);

      const medal = this.add.graphics();
      medal.fillStyle(0x06120e, 0.85);
      medal.fillCircle(0, 4, 48);
      medal.fillStyle(THEME.woodDark, 1);
      medal.fillCircle(0, 0, 46);
      medal.fillStyle(THEME.bgDeep, 0.96);
      medal.fillCircle(0, 0, 40);
      medal.lineStyle(4, THEME.goldBright, 1);
      medal.strokeCircle(0, 0, 46);
      medal.lineStyle(1.5, 0xfff3c4, 0.7);
      medal.strokeCircle(0, 0, 40);

      const icon = this.add.image(0, 0, 'logo-icon').setDisplaySize(64, 64);

      crest.add([glowOrb, medal, icon]);
      card.add(crest);

      // Gentle celebratory scale-in bounce & subtle breathing glow
      this.tweens.add({
        targets: crest,
        scale: 1,
        delay: 90,
        duration: 460,
        ease: 'Back.easeOut',
      });
      this.tweens.add({
        targets: glowOrb,
        alpha: { from: 0.45, to: 0.88 },
        scale: { from: 2.4, to: 3.0 },
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    root.add(card);

    this.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 240,
      ease: 'Back.easeOut',
    });
  }

  private makeModalButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    fillColor: number,
    onClick: () => void
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    drawWildweaveButton(g, 0, 0, w, h, fillColor === THEME.woodMid ? 'wood' : 'primary', 14);

    const txt = this.add
      .text(0, 0, label.toUpperCase(), {
        fontFamily: FONT_TITLE,
        fontSize: h >= 50 ? '19px' : '15px',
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

  // ---------------------------------------------------------------------------
  // HERO INSPECT POPUP (Type, Weaknesses, Active & Passive Abilities)
  // ---------------------------------------------------------------------------

  /**
   * Returns concise, context-relevant objective help copy + icon keys for the active stage & phase.
   */
  private getObjectiveHelpCopy(): {
    title: string;
    shortTip: string;
    iconKeys: string[];
    summary: string;
    tipLine: string;
    accentColor: number;
  } {
    const enc = this.currentStage.encounter;
    const objMetas = this.rpgState.objectives.map((o) => this.getObjectiveMeta(o.element));
    const objLabels = objMetas.map((m) => m.label);
    const objIcons = objMetas.map((m) => m.textureKey);
    const hasGlare = this.rpgState.objectives.some((o) => o.element === 'glare');
    const hasLantern = this.rpgState.objectives.some((o) => o.element === 'lantern');
    const icedEl = enc?.icedObjectiveElement;

    if (this.rpgState.briarFreezeActive) {
      return {
        title: 'Briar Vines Locked',
        shortTip: 'Clear Briar vines to unlock your objective!',
        iconKeys: objIcons,
        summary: 'Match braided Briar tiles to clear the vines.',
        tipLine: 'Then finish matching the shown tiles to drain Corruption.',
        accentColor: 0xc77dff,
      };
    }

    if (this.rpgState.glareFreezeActive) {
      return {
        title: 'Glare Locked',
        shortTip: 'Match with or beside Blinded tiles!',
        iconKeys: ['sun-glare-tile', ...objIcons],
        summary: 'Break Sun-Glazed tiles by matching with or next to them.',
        tipLine: 'Then finish matching to drain Corruption.',
        accentColor: 0xffe082,
      };
    }

    if (icedEl && hasLantern) {
      const icedMeta = this.getObjectiveMeta(icedEl);
      return {
        title: 'Ice & Lanterns',
        shortTip: 'Crack ice for gems & guide Lanterns down!',
        iconKeys: ['frost-lock-tile', icedMeta.textureKey, 'lantern-tile'],
        summary: `Match beside ice blocks to reveal ${icedMeta.label}.`,
        tipLine: 'Swap Lanterns sideways & drop them to the bottom row.',
        accentColor: 0xa8e6ff,
      };
    }

    if (icedEl) {
      const icedMeta = this.getObjectiveMeta(icedEl);
      return {
        title: 'Frost-Lock Ice',
        shortTip: 'Break ice blocks by matching next to them!',
        iconKeys: ['frost-lock-tile', icedMeta.textureKey],
        summary: `Match next to ice blocks to reveal ${icedMeta.label}.`,
        tipLine: 'Collect the revealed tiles to drain Corruption.',
        accentColor: 0xa8e6ff,
      };
    }

    if (hasGlare || (enc?.startingBlindedTiles ?? 0) > 0) {
      return {
        title: 'Sun-Glare',
        shortTip: 'Cure Blinded tiles while you match!',
        iconKeys: objIcons,
        summary: 'Match with or beside Blinded tiles to clear them.',
        tipLine: 'Blinded tiles stay on the board once cured.',
        accentColor: 0xf5c84c,
      };
    }

    if (objLabels.length >= 2) {
      return {
        title: 'Objectives',
        shortTip: `Match ${objLabels[0]} & ${objLabels[1]} to heal!`,
        iconKeys: objIcons,
        summary: 'Match both tiles below to drain the Corruption Bar.',
        tipLine: 'Reach 0% Corruption to heal the guardian!',
        accentColor: THEME.goldBright,
      };
    }

    const singleLabel = objLabels[0] ?? 'Elements';
    return {
      title: 'Objective',
      shortTip: `Match ${singleLabel} to drain Corruption!`,
      iconKeys: objIcons,
      summary: `Match ${singleLabel} tiles to drain the Corruption Bar.`,
      tipLine: 'Reach 0% Corruption to heal the guardian!',
      accentColor: THEME.goldBright,
    };
  }

  /**
   * Opens a clean dark-wood & burnished-gold popup with concise, icon-driven help
   * when the player taps either objective badge in the top HUD.
   */
  private openObjectiveHelpModal(): void {
    if (this.overlayActive) return;
    this.overlayActive = true;
    openObjectiveHelpModalUI(this, this.getObjectiveHelpCopy(), () => {
      this.overlayActive = false;
    });
  }

  private showRoundStartTipCard(): void {
    showRoundStartTipCardUI(this, this.getObjectiveHelpCopy());
  }

  private playComboStreakCallout(tilesCleared: number): void {
    playComboStreakCalloutFX(
      this,
      tilesCleared,
      GAME_WIDTH / 2,
      LAYOUT.boardCenterY - 12
    );
  }

  private openHeroInfoModal(): void {
    if (this.heroInfoOverlay) return;
    const hero = this.rpgState.getActiveHero();
    const weapon = this.rpgState.getEquippedWeapon();
    const affinityMeta = ELEMENT_META[hero.affinity];

    this.overlayActive = true;
    const root = this.add.container(0, 0).setDepth(140);
    this.heroInfoOverlay = root;

    const closeModal = () => {
      audioSynth.playSelect();
      root.destroy(true);
      this.heroInfoOverlay = undefined;
      this.overlayActive = false;
    };

    const scrim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.78)
      .setInteractive({ useHandCursor: true });
    scrim.on('pointerdown', closeModal);
    root.add(scrim);

    const cardW = 486;
    const cardH = 516;
    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.9).setAlpha(0);

    const bg = this.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.98);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    bg.fillStyle(THEME.bgDeep, 0.92);
    bg.fillRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 16);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);

    const cardBlocker = this.add.zone(0, 0, cardW, cardH).setInteractive();
    card.add([bg, cardBlocker]);

    // Circular framed hero avatar (`avatarKey`)
    const avCx = -cardW / 2 + 76;
    const avCy = -cardH / 2 + 80;
    const avSize = 98;
    const avFrame = this.add.graphics();
    avFrame.fillStyle(THEME.woodDark, 1);
    avFrame.fillRoundedRect(avCx - avSize / 2 - 4, avCy - avSize / 2 - 4, avSize + 8, avSize + 8, 18);
    avFrame.lineStyle(3, THEME.goldBright, 1);
    avFrame.strokeRoundedRect(avCx - avSize / 2 - 4, avCy - avSize / 2 - 4, avSize + 8, avSize + 8, 18);
    const avImg = this.add.image(avCx, avCy, hero.avatarKey).setDisplaySize(avSize, avSize);
    card.add([avFrame, avImg]);

    const nameTxt = this.add.text(-cardW / 2 + 144, -cardH / 2 + 34, hero.name, {
      fontFamily: FONT_DECORATIVE,
      fontSize: '23px',
      fontStyle: 'bold',
      color: THEME.goldText,
      stroke: '#0B1F1A',
      strokeThickness: 4,
    });
    applyGoldGradient(nameTxt, '#FFE082', '#D98A00', '#0B1F1A', 4);

    const subMeta = this.add.text(
      -cardW / 2 + 144,
      -cardH / 2 + 68,
      `Lv. ${this.rpgState.hero.level}  ·  ${weapon.name}`,
      {
        fontFamily: FONT_SUBTITLE,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#8ff5bd',
      }
    );

    // Affinity / Type & Weakness pills
    const typeBg = this.add.graphics();
    typeBg.fillStyle(affinityMeta.darkNum, 0.94);
    typeBg.fillRoundedRect(-cardW / 2 + 144, -cardH / 2 + 98, 168, 32, 10);
    typeBg.lineStyle(2, affinityMeta.colorNum, 1);
    typeBg.strokeRoundedRect(-cardW / 2 + 144, -cardH / 2 + 98, 168, 32, 10);
    const typeIcon = this.add
      .image(-cardW / 2 + 164, -cardH / 2 + 114, affinityMeta.textureKey)
      .setDisplaySize(20, 20);
    const typeTxt = this.add
      .text(-cardW / 2 + 182, -cardH / 2 + 114, `Type: ${affinityMeta.label}`, {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '14.5px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);

    const weakTxt = this.add
      .text(-cardW / 2 + 324, -cardH / 2 + 114, 'Weakness: None', {
        fontFamily: FONT_BODY,
        fontSize: '15.5px',
        fontStyle: 'bold',
        color: THEME.parchmentMuted,
      })
      .setOrigin(0, 0.5);

    const div1 = this.add.graphics();
    div1.lineStyle(1.5, THEME.goldMid, 0.5);
    div1.lineBetween(-cardW / 2 + 24, -cardH / 2 + 148, cardW / 2 - 24, -cardH / 2 + 148);

    const abilHead = this.add.text(-cardW / 2 + 26, -cardH / 2 + 162, 'ABILITIES (ACTIVE & PASSIVE):', {
      fontFamily: FONT_TITLE,
      fontSize: '14px',
      fontStyle: 'bold',
      color: THEME.goldText,
      letterSpacing: 1.3,
    });
    card.add([nameTxt, subMeta, typeBg, typeIcon, typeTxt, weakTxt, div1, abilHead]);

    const heroLvl = this.rpgState.hero.level;
    const rows: { badge: string; title: string; desc: string; color: number; unlocked: boolean }[] = [
      {
        badge: 'ACTIVE',
        title: 'Soothing Rain',
        desc: 'Heal +20 HP (10 Water · Free turn)',
        color: 0x1273f5,
        unlocked: true,
      },
      {
        badge: 'PASSIVE',
        title: 'Staggering Weave',
        desc: '50% chance on 4+ match to delay enemy +1 turn (max 1/move)',
        color: 0xf5a607,
        unlocked: true,
      },
      {
        badge: 'LV. 5',
        title: heroLvl >= 5 ? 'Elemental Breeze' : 'Weapon Active 1 (Locked)',
        desc: 'Clears a random row (10 Fire)',
        color: 0xe62247,
        unlocked: heroLvl >= 5,
      },
      {
        badge: 'LV. 10',
        title: heroLvl >= 10 ? 'Bramble Shield' : 'Weapon Active 2 (Locked)',
        desc: 'Grants +20 Shield (8 Earth)',
        color: 0x0fc26c,
        unlocked: heroLvl >= 10,
      },
    ];

    rows.forEach((row, idx) => {
      const ry = -cardH / 2 + 194 + idx * 61;
      const box = this.add.graphics();
      box.fillStyle(row.unlocked ? 0x10241d : 0x131110, 0.94);
      box.fillRoundedRect(-cardW / 2 + 24, ry, cardW - 48, 52, 12);
      box.lineStyle(1.8, row.unlocked ? row.color : 0x565044, row.unlocked ? 0.95 : 0.7);
      box.strokeRoundedRect(-cardW / 2 + 24, ry, cardW - 48, 52, 12);

      const pill = this.add.graphics();
      pill.fillStyle(row.unlocked ? row.color : 0x3b352c, 0.95);
      pill.fillRoundedRect(-cardW / 2 + 34, ry + 13, 72, 26, 8);
      const badgeTxt = this.add
        .text(-cardW / 2 + 70, ry + 26, row.badge, {
          fontFamily: FONT_TITLE,
          fontSize: '10.5px',
          fontStyle: 'bold',
          color: '#fff8e1',
        })
        .setOrigin(0.5);

      const titleTxt = this.add.text(-cardW / 2 + 118, ry + 8, row.title, {
        fontFamily: FONT_SUBTITLE,
        fontSize: '18.5px',
        fontStyle: 'bold',
        color: row.unlocked ? THEME.parchment : '#98a19d',
      });
      const descTxt = this.add.text(-cardW / 2 + 118, ry + 29, row.desc, {
        fontFamily: FONT_BODY,
        fontSize: '14.5px',
        color: row.unlocked ? '#cfe4d9' : '#7a827f',
      });

      card.add([box, pill, badgeTxt, titleTxt, descTxt]);
    });

    const closeBtn = this.makeModalButton(0, cardH / 2 - 42, 190, 48, 'Close', 0x0fc26c, closeModal);
    card.add(closeBtn);
    root.add(card);

    this.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 200,
      ease: 'Back.easeOut',
    });
  }

  // ---------------------------------------------------------------------------
  // ENEMY INSPECT POPUP (Type, Weaknesses, Attacks — no per-enemy HP bars)
  // ---------------------------------------------------------------------------

  private openEnemyInfoModal(): void {
    const enc = this.rpgState.getCurrentEncounter();
    if (!enc || this.enemyInfoOverlay) return;

    this.overlayActive = true;
    const root = this.add.container(0, 0).setDepth(140);
    this.enemyInfoOverlay = root;

    const closeModal = () => {
      audioSynth.playSelect();
      root.destroy(true);
      this.enemyInfoOverlay = undefined;
      this.overlayActive = false;
    };

    // Tap outside scrim dismisses popup
    const scrim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.78)
      .setInteractive({ useHandCursor: true });
    scrim.on('pointerdown', closeModal);
    root.add(scrim);

    const hasPassive = Boolean(enc.passiveName);
    const cardW = 486;
    const cardH = hasPassive ? 556 : 478;
    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.9).setAlpha(0);

    const bg = this.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.98);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    bg.fillStyle(THEME.bgDeep, 0.92);
    bg.fillRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 16);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);

    // Prevent clicks inside card from bubbling to scrim
    const cardBlocker = this.add.zone(0, 0, cardW, cardH).setInteractive();
    card.add([bg, cardBlocker]);

    // Guardian portrait & large scannable header
    const freeKey = this.textures.exists(`${enc.portraitKey}-free`)
      ? `${enc.portraitKey}-free`
      : enc.portraitKey;
    const portrait = this.add.image(-cardW / 2 + 78, -cardH / 2 + 84, freeKey).setDisplaySize(110, 110);
    portrait.setFlipX(Boolean(enc.flipX));
    if (enc.tint !== undefined) portrait.setTint(enc.tint);

    const nameTxt = this.add.text(-cardW / 2 + 148, -cardH / 2 + 38, enc.name, {
      fontFamily: FONT_DECORATIVE,
      fontSize: '23px',
      fontStyle: 'bold',
      color: THEME.goldText,
      stroke: '#0B1F1A',
      strokeThickness: 4,
      wordWrap: { width: cardW - 170 },
    });
    applyGoldGradient(nameTxt, '#FFE082', '#D98A00', '#0B1F1A', 4);

    // Primary elemental type badge (crisp, scannable)
    const primaryEl: ElementType =
      enc.primaryElement ??
      (enc.id === 'canopy-ember-wisp'
        ? 'fire'
        : enc.id === 'tangled-briar-golem'
          ? 'earth'
          : 'water');
    const primaryMeta = ELEMENT_META[primaryEl];
    const typeLabel =
      enc.id === 'tangled-briar-golem'
        ? 'Type: Earth / Spirit'
        : `Type: ${primaryMeta.label}`;

    const typeBg = this.add.graphics();
    typeBg.fillStyle(primaryMeta.darkNum, 0.94);
    typeBg.fillRoundedRect(-cardW / 2 + 148, -cardH / 2 + 96, 226, 34, 10);
    typeBg.lineStyle(2, primaryMeta.colorNum, 1);
    typeBg.strokeRoundedRect(-cardW / 2 + 148, -cardH / 2 + 96, 226, 34, 10);
    const typeIcon = this.add
      .image(-cardW / 2 + 168, -cardH / 2 + 113, primaryMeta.textureKey)
      .setDisplaySize(22, 22);
    const typeTxt = this.add
      .text(-cardW / 2 + 188, -cardH / 2 + 113, typeLabel, {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);

    const div1 = this.add.graphics();
    div1.lineStyle(1.5, THEME.goldMid, 0.5);
    div1.lineBetween(-cardW / 2 + 24, -cardH / 2 + 152, cardW / 2 - 24, -cardH / 2 + 152);

    // Weaknesses (larger, concise)
    const weakHead = this.add.text(-cardW / 2 + 26, -cardH / 2 + 168, 'WEAKNESS:', {
      fontFamily: 'Georgia, "Times New Roman", serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: THEME.goldText,
      letterSpacing: 1.5,
    });
    card.add([portrait, nameTxt, typeBg, typeIcon, typeTxt, div1, weakHead]);

    enc.objectives.forEach((obj, idx) => {
      const m = this.getObjectiveMeta(obj.element);
      const bx = -cardW / 2 + 26 + idx * 192;
      const by = -cardH / 2 + 196;
      const pill = this.add.graphics();
      pill.fillStyle(m.darkNum, 0.92);
      pill.fillRoundedRect(bx, by, 180, 42, 11);
      pill.lineStyle(2, m.colorNum, 1);
      pill.strokeRoundedRect(bx, by, 180, 42, 11);
      const ic = this.add.image(bx + 26, by + 21, m.textureKey).setDisplaySize(26, 26);
      const tx = this.add
        .text(bx + 48, by + 21, `${m.label} ×${obj.target}`, {
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0, 0.5);
      card.add([pill, ic, tx]);
    });

    // Guardian Attack / Spell Info (crisp 1-line desc + dynamic escalating damage & Phase 2!)
    const upcomingDmg = this.rpgState.getUpcomingEnemyDamage();
    const attackInfo = this.rpgState.getCurrentAttackInfo();

    const atkHead = this.add.text(-cardW / 2 + 26, -cardH / 2 + 258, 'NEXT ATTACK:', {
      fontFamily: 'Georgia, "Times New Roman", serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: THEME.goldText,
      letterSpacing: 1.5,
    });
    const atkBox = this.add.graphics();
    atkBox.fillStyle(0x160f0b, 0.95);
    atkBox.fillRoundedRect(-cardW / 2 + 24, -cardH / 2 + 286, cardW - 48, 86, 13);
    atkBox.lineStyle(2, THEME.goldDark, 0.95);
    atkBox.strokeRoundedRect(-cardW / 2 + 24, -cardH / 2 + 286, cardW - 48, 86, 13);

    const atkTitle = this.add.text(
      -cardW / 2 + 42,
      -cardH / 2 + 298,
      `${attackInfo.name} · ${upcomingDmg} dmg`,
      {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffcf99',
      }
    );
    const escPct = this.rpgState.chapterIndex >= 1 ? 15 : 25;
    const atkDesc = this.add.text(
      -cardW / 2 + 42,
      -cardH / 2 + 332,
      `${attackInfo.desc}  (Every ${enc.attackInterval} moves · +${escPct}%/hit)`,
      {
        fontFamily: FONT_BODY,
        fontSize: '17.5px',
        color: THEME.parchment,
        wordWrap: { width: cardW - 84 },
      }
    );

    if (hasPassive) {
      const pY = -cardH / 2 + 392;
      const isRime = enc.passiveId === 'rime-sheen' || enc.passiveName === 'Rime Sheen';
      const pBox = this.add.graphics();
      pBox.fillStyle(isRime ? 0x0b1f2b : 0x281f0b, 0.95);
      pBox.fillRoundedRect(-cardW / 2 + 24, pY, cardW - 48, 86, 13);
      pBox.lineStyle(2, isRime ? 0xa8e6ff : 0xf5c84c, 0.95);
      pBox.strokeRoundedRect(-cardW / 2 + 24, pY, cardW - 48, 86, 13);

      const rawChance = isRime
        ? this.rpgState.currentRimeChance
        : this.rpgState.currentReflectChance;
      const chancePct = Math.round(rawChance * 1000) / 10;
      const pTitle = this.add.text(
        -cardW / 2 + 40,
        pY + 10,
        `PASSIVE: ${enc.passiveName}  (Current chance: ${chancePct}%)`,
        {
          fontFamily: FONT_TITLE,
          fontSize: '12.5px',
          fontStyle: 'bold',
          color: isRime ? '#a8e6ff' : '#ffe082',
        }
      );
      const pDesc = this.add.text(
        -cardW / 2 + 40,
        pY + 34,
        isRime
          ? '20% chance when damaged to chill 2 random tiles into opaque Frost-Lock ice. (+2.5% chance after each attack, up to 30% max.)'
          : '10% chance when damaged to reflect that damage back as an erratic beam of light. (+2.5% per attack, max 20%.)',
        {
          fontFamily: FONT_BODY,
          fontSize: '14.5px',
          color: THEME.parchment,
          wordWrap: { width: cardW - 80 },
        }
      );
      card.add([pBox, pTitle, pDesc]);
    }

    const sharedNote = this.add
      .text(0, cardH / 2 - 86, 'Shared Corruption Bar · 0% heals guardian', {
        fontFamily: FONT_BODY,
        fontSize: '16.5px',
        fontStyle: 'bold',
        color: '#b8d4c7',
      })
      .setOrigin(0.5);

    const closeBtn = this.makeModalButton(0, cardH / 2 - 42, 190, 48, 'Close', 0x0fc26c, closeModal);
    card.add([atkHead, atkBox, atkTitle, atkDesc, sharedNote, closeBtn]);
    root.add(card);

    this.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 200,
      ease: 'Back.easeOut',
    });
  }

  // ---------------------------------------------------------------------------
  // AUTO-PAUSE & MUTE WHEN TAB/WINDOW LOSES FOCUS
  // ---------------------------------------------------------------------------

  private registerFocusPauseHandlers(): void {
    const onLoseFocus = () => {
      if (this.isAutoPaused) return;
      this.triggerAutoPause();
    };
    const onVisibilityChange = () => {
      if (document.hidden && !this.isAutoPaused) {
        this.triggerAutoPause();
      }
    };

    window.addEventListener('blur', onLoseFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);

    this.events.once('shutdown', () => {
      window.removeEventListener('blur', onLoseFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (this.isAutoPaused) {
        this.isAutoPaused = false;
        this.tweens.resumeAll();
        this.time.paused = false;
        audioSynth.setPausedMute(false);
      }
    });
  }

  private triggerAutoPause(): void {
    this.isAutoPaused = true;
    this.tweens.pauseAll();
    this.time.paused = true;
    audioSynth.setPausedMute(true);

    this.pauseOverlay?.destroy();
    const root = this.add.container(0, 0).setDepth(260);
    this.pauseOverlay = root;

    const scrim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.84)
      .setInteractive();
    root.add(scrim);

    const cardW = 360;
    const cardH = 228;
    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2);

    const bg = this.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.99);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    bg.fillStyle(THEME.bgDeep, 0.92);
    bg.fillRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 16);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);

    const heading = this.add
      .text(0, -56, 'PAUSED', {
        fontFamily: FONT_TITLE,
        fontSize: '34px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    applyGoldGradient(heading, '#FFE082', '#D98A00', '#0B1F1A', 5);

    const sub = this.add
      .text(0, -10, 'Audio is muted while away.', {
        fontFamily: FONT_BODY,
        fontSize: '19px',
        color: THEME.parchmentMuted,
      })
      .setOrigin(0.5);

    const contBtn = this.makeModalButton(0, 56, 220, 52, 'Continue', 0x0fc26c, () => {
      this.resumeFromAutoPause();
    });

    card.add([bg, heading, sub, contBtn]);
    root.add(card);
  }

  private resumeFromAutoPause(): void {
    if (!this.isAutoPaused) return;
    this.isAutoPaused = false;
    this.pauseOverlay?.destroy(true);
    this.pauseOverlay = undefined;
    this.tweens.resumeAll();
    this.time.paused = false;
    audioSynth.setPausedMute(false);
    audioSynth.playSelect();
  }

  // ---------------------------------------------------------------------------
  // PROMISE-WRAPPED TWEEN & DELAY UTILITIES
  // ---------------------------------------------------------------------------

  private tweenTo(
    target: object,
    props: Record<string, number>,
    duration: number,
    ease: string
  ): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.add({
        targets: target,
        ...props,
        duration,
        ease,
        onComplete: () => resolve(),
      });
    });
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.time.delayedCall(ms, () => resolve());
    });
  }

  // ---------------------------------------------------------------------------
  // BOSS PHASE INTRO CINEMATIC, PHASE 2 EVOLUTION & LEAVE CONFIRM MODAL
  // ---------------------------------------------------------------------------

  private async playBossPhaseIntroCinematic(
    phase: 1 | 2,
    bannerTitle: string,
    bossQuote?: string
  ): Promise<void> {
    if (!this.enemyRig) return;
    this.overlayActive = true;
    this.enemyAnimOverride = true;
    this.tweens.killTweensOf(this.enemyRig);

    const enc = this.rpgState.getCurrentEncounter();
    audioSynth.playGuardianVoice(enc?.id ?? 'tangled-briar-golem', 'attack');
    this.cameras.main.shake(420, 0.01);

    const origDepth = this.enemyRig.depth;
    const cineRoot = this.add.container(0, 0).setDepth(165);

    const scrim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040b09, 0)
      .setInteractive();
    cineRoot.add(scrim);

    // Smooth green/brown Elemental Weave-style vine ribbons sweeping across the viewport
    const vineGfx = this.add.graphics().setDepth(166);
    cineRoot.add(vineGfx);

    const drawWeaveBand = (baseY: number, progressT: number, phaseShift: number) => {
      const startX = -16;
      const endX = GAME_WIDTH + 16;
      const headX = Phaser.Math.Linear(startX, endX, progressT);
      const samples = 34;
      const wavePhase = progressT * Math.PI * 3.5 + phaseShift;

      const drawStrand = (width: number, color: number, alpha: number, amp: number, sign: number) => {
        vineGfx.lineStyle(width, color, alpha);
        vineGfx.beginPath();
        for (let s = 0; s <= samples; s++) {
          const f = s / samples;
          const along = Phaser.Math.Linear(startX, headX, f);
          const wave = Math.sin(f * Math.PI * 4.5 + wavePhase) * amp * sign;
          const py = baseY + wave;
          if (s === 0) vineGfx.moveTo(along, py);
          else vineGfx.lineTo(along, py);
        }
        vineGfx.strokePath();
      };

      // Deep bark-brown outer strand + intertwined emerald & moss-gold/amethyst ribbons
      drawStrand(16, 0x3b2412, 0.72, 16, 1);
      drawStrand(9, 0x0fc26c, 0.92, 22, -1);
      drawStrand(5, phase === 2 || phaseShift !== 0 ? 0xc77dff : 0x68f5ad, 0.9, 18, 1);
    };

    const weaveState = { t: 0 };
    const weaveTween = this.tweens.add({
      targets: weaveState,
      t: 1,
      duration: 620,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        vineGfx.clear();
        drawWeaveBand(250, weaveState.t, 0);
        drawWeaveBand(525, weaveState.t, Math.PI * 0.65);
      },
    });

    // Bold Cinzel Decorative Boss Callout Banner (+ optional spoken Phase 2 quote!)
    // Placed directly on the scene at depth 180 so it ALWAYS renders cleanly IN FRONT of enemyRig (170)!
    const banner = this.add
      .container(GAME_WIDTH / 2, 636)
      .setDepth(180)
      .setScale(0.7)
      .setAlpha(0);
    const bW = 492;
    const bH = bossQuote ? 142 : 90;
    const bBg = this.add.graphics();
    bBg.fillStyle(0x06100c, 0.9);
    bBg.fillRoundedRect(-bW / 2, -bH / 2 + 4, bW, bH, 16);
    bBg.fillGradientStyle(0x3a1c28, 0x3a1c28, 0x160a18, 0x160a18, 0.98);
    bBg.fillRoundedRect(-bW / 2, -bH / 2, bW, bH, 16);
    bBg.lineStyle(3.5, THEME.goldBright, 1);
    bBg.strokeRoundedRect(-bW / 2, -bH / 2, bW, bH, 16);

    const bTxt = this.add
      .text(0, bossQuote ? -28 : 0, bannerTitle, {
        fontFamily: FONT_DECORATIVE,
        fontSize: '25px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 6,
        align: 'center',
        wordWrap: { width: bW - 28 },
      })
      .setOrigin(0.5);
    applyGoldGradient(bTxt, '#FFE082', '#D98A00', '#0B1F1A', 5);
    banner.add([bBg, bTxt]);
    if (bossQuote) {
      const qTxt = this.add
        .text(0, 26, `"${bossQuote}"`, {
          fontFamily: FONT_BODY,
          fontSize: '25px',
          fontStyle: 'italic',
          color: '#fff6dc',
          align: 'center',
          wordWrap: { width: bW - 36 },
          lineSpacing: 4,
        })
        .setOrigin(0.5);
      banner.add(qTxt);
    }

    // Bring boss front-and-center above the scrim
    this.enemyRig.setDepth(170);

    await Promise.all([
      this.tweenTo(scrim, { fillAlpha: 0.72 }, 320, 'Quad.easeOut'),
      this.tweenTo(this.enemyRig, { x: GAME_WIDTH / 2, y: 392, scaleX: 1.56, scaleY: 1.56, rotation: 0 }, 440, 'Back.easeOut'),
      this.tweenTo(banner, { scale: 1, alpha: 1 }, 420, 'Back.easeOut'),
    ]);

    await this.delay(1300);
    weaveTween.stop();

    // Smoothly glide boss back to its towering resting spot behind the top HUD
    await Promise.all([
      this.tweenTo(scrim, { fillAlpha: 0 }, 360, 'Quad.easeIn'),
      this.tweenTo(vineGfx, { alpha: 0 }, 320, 'Quad.easeIn'),
      this.tweenTo(banner, { alpha: 0, scale: 0.9 }, 280, 'Quad.easeIn'),
      this.tweenTo(
        this.enemyRig,
        {
          x: this.enemyBaseX,
          y: this.enemyBaseY,
          scaleX: this.enemyBaseScale,
          scaleY: this.enemyBaseScale,
          rotation: 0,
        },
        480,
        'Cubic.easeInOut'
      ),
    ]);

    this.enemyRig.setDepth(origDepth);
    banner.destroy(true);
    cineRoot.destroy(true);
    this.enemyAnimOverride = false;
    this.overlayActive = false;
  }

  /**
   * Rewards the player for completing a boss/mini-boss objective by stunning
   * the guardian for 1 turn with a dizzy wobble animation and callout.
   */
  private async playBossStunAnimation(quote: string): Promise<void> {
    this.rpgState.turnsUntilEnemyAction += 1;
    this.refreshEnemyIntent();
    this.spawnBoonCallout(this.enemyBaseX, this.enemyBaseY - 68, 'STUNNED! +1 TURN', '#ffe082', 28);
    this.triggerEnemyReaction('bad', quote);

    if (!this.enemyRig) return;
    await this.tweenTo(this.enemyRig, { angle: -8, scaleX: 0.95, scaleY: 0.95 }, 130, 'Quad.easeOut');
    await this.tweenTo(this.enemyRig, { angle: 8, scaleX: 0.96, scaleY: 0.96 }, 150, 'Sine.easeInOut');
    await this.tweenTo(this.enemyRig, { angle: -5, scaleX: 0.98, scaleY: 0.98 }, 130, 'Sine.easeInOut');
    await this.tweenTo(this.enemyRig, { angle: 0, scaleX: this.enemyBaseScale, scaleY: this.enemyBaseScale }, 180, 'Back.easeOut');
  }

  private async triggerBriarBossPhase2(): Promise<void> {
    this.rpgState.bossPhase = 2;
    this.enemyBaseScale = 1.12;
    audioSynth.setMusicTrack('boss-elevated');

    // Subtle 1-turn stun reward when the player finishes Phase 1 objective!
    await this.playBossStunAnimation('My roots...!');

    // Evolve visual rune cracks & pulsing amethyst-gold aura
    if (this.bossRuneOverlay) {
      this.bossRuneOverlay.setAlpha(1);
    }
    if (this.enemyAura) {
      this.enemyAura.setTint(0xc77dff);
    }
    if (this.enemyPortrait) {
      this.enemyPortrait.setTint(0xe0c8ff);
    }

    await this.playBossPhaseIntroCinematic(
      2,
      'PHASE 2: BRIAR AWAKENED',
      'Grrr... enough! My briars will hold your threads still!'
    );

    // Weave 3 Briar-entangled tiles onto the board
    const entangled = this.board.entangleRandomTiles(3);
    for (const t of entangled) {
      const vis = this.tileContainers.get(t.id);
      if (vis) this.attachBriarVineOverlay(vis);
    }

    this.rpgState.briarFreezeActive = this.board.hasBriarEntangledTiles();
    this.refreshObjectiveBadges();
    this.refreshEnemyIntent();
    this.showBanner('Clear the Briar Vines to unfreeze the objective!');
  }

  /**
   * Stage 2-8 Solstice Roc Phase 2 evolution:
   * Stuns the Roc for 1 turn, plays `PHASE 2: HIGH-NOON SCORCH` with spoken quote,
   * and spawns 4 Blinded tiles that freeze the remaining objective.
   */
  private async triggerSolsticeRocPhase2(): Promise<void> {
    this.rpgState.bossPhase = 2;
    this.enemyBaseScale = 1.12;
    audioSynth.setMusicTrack('boss-elevated');

    // Subtle 1-turn stun reward when the player finishes Phase 1 objective!
    await this.playBossStunAnimation('Agh... my glare!');

    if (this.enemyAura) this.enemyAura.setTint(0xfff0a6);
    if (this.enemyPortrait) this.enemyPortrait.setTint(0xfff6cc);

    await this.playBossPhaseIntroCinematic(
      2,
      'PHASE 2: HIGH-NOON SCORCH',
      'No more dusk! Feel the blaze of high noon!'
    );

    const blinded = this.board.blindRandomTiles(4, true);
    for (const t of blinded) {
      const vis = this.tileContainers.get(t.id);
      if (vis) this.attachSunGlareOverlay(vis);
    }

    this.rpgState.glareFreezeActive = this.board.hasBlindedTiles();
    this.refreshObjectiveBadges();
    this.refreshEnemyIntent();
    this.showBanner('Shatter the Sun-Glare to unfreeze the objective!');
  }

  /**
   * Chapter 3 Signature Passive — Rime Sheen:
   * Floating pale-cyan callout, shimmering frost ripple from the Guardian down to 2 random tiles,
   * crisp crystalline chime, and snaps opaque `frost-lock-tile` overlays into place.
   */
  private async playRimeSheenTrigger(frozenTiles: TileData[]): Promise<void> {
    const originX = this.enemyBaseX;
    const originY = this.enemyBaseY;
    this.spawnBoonCallout(originX, originY - 46, 'RIME SHEEN!', '#a8e6ff', 28);
    audioSynth.playSpell('water');

    const charge = this.add
      .image(originX, originY, 'fx-orb')
      .setScale(0.75)
      .setTint(0xa8e6ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(54);
    await this.tweenTo(charge, { scale: 2.1, alpha: 0 }, 340, 'Cubic.easeOut');
    charge.destroy();

    const ripplePromises = frozenTiles.map((tile, idx) => {
      const dest = this.gridToScreen(tile.row, tile.col);
      const orb = this.add
        .image(originX, originY, 'fx-spark')
        .setScale(0.7)
        .setTint(0xd8f6ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(55);
      return new Promise<void>((resolve) => {
        this.tweens.add({
          targets: orb,
          x: dest.x,
          y: dest.y,
          delay: idx * 70,
          duration: 340,
          ease: 'Cubic.easeInOut',
          onComplete: () => {
            orb.destroy();
            this.spawnMatchBurst(dest.x, dest.y, 0xa8e6ff, 9);
            const vis = this.tileContainers.get(tile.id);
            if (vis) this.attachFrostLockOverlay(vis);
            resolve();
          },
        });
      });
    });

    await Promise.all(ripplePromises);
  }

  /**
   * Chapter 2 Signature Passive — Refracted Glare:
   * Slow, dramatic erratic jagged beam of golden-white light from the Guardian down to the
   * Hero's HP/Shield dock, reflecting damage (Shield first, then HP).
   */
  private async playRefractedGlareBeam(damage: number): Promise<void> {
    this.enemyAnimOverride = true;
    const originX = this.enemyBaseX;
    const originY = this.enemyBaseY + 26;
    const panel = LAYOUT.heroPanel;
    const targetX = panel.x + 275;
    const targetY = panel.y + 34;

    this.spawnBoonCallout(originX, originY - 46, 'REFRACTED GLARE!', '#ffe082', 28);
    audioSynth.playSpell('light');

    const chargeOrb = this.add
      .image(originX, originY, 'fx-orb')
      .setScale(0.4)
      .setTint(0xfff5c0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(62);
    await this.tweenTo(chargeOrb, { scale: 2.3 }, 360, 'Sine.easeOut');

    const beamGfx = this.add.graphics().setDepth(61).setBlendMode(Phaser.BlendModes.ADD);
    const state = { t: 0 };

    await new Promise<void>((resolve) => {
      this.tweens.add({
        targets: state,
        t: 1,
        duration: 680,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          beamGfx.clear();
          const curX = Phaser.Math.Linear(originX, targetX, state.t);
          const curY = Phaser.Math.Linear(originY, targetY, state.t);
          const segs = 12;
          const pts: { x: number; y: number }[] = [{ x: originX, y: originY }];
          for (let i = 1; i < segs; i++) {
            const f = i / segs;
            pts.push({
              x: Phaser.Math.Linear(originX, curX, f) + Phaser.Math.Between(-24, 24),
              y: Phaser.Math.Linear(originY, curY, f),
            });
          }
          pts.push({ x: curX, y: curY });

          beamGfx.lineStyle(12, 0xf5a607, 0.55);
          beamGfx.beginPath();
          beamGfx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) beamGfx.lineTo(pts[i].x, pts[i].y);
          beamGfx.strokePath();

          beamGfx.lineStyle(4.5, 0xfff8d6, 0.98);
          beamGfx.beginPath();
          beamGfx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) beamGfx.lineTo(pts[i].x, pts[i].y);
          beamGfx.strokePath();

          if (Math.random() < 0.65) {
            const sp = this.add
              .image(curX + Phaser.Math.Between(-14, 14), curY, 'fx-spark')
              .setScale(Phaser.Math.FloatBetween(0.35, 0.65))
              .setTint(0xffe082)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(63);
            this.tweens.add({
              targets: sp,
              alpha: 0,
              scale: 0.08,
              duration: 360,
              onComplete: () => sp.destroy(),
            });
          }
        },
        onComplete: () => resolve(),
      });
    });

    // Apply reflected damage (Shield first, then HP)
    const shieldAbsorbed = Math.min(this.rpgState.hero.shield, damage);
    this.rpgState.hero.shield -= shieldAbsorbed;
    const hpDamage = damage - shieldAbsorbed;
    this.rpgState.hero.hp = Math.max(0, this.rpgState.hero.hp - hpDamage);

    this.pulseHeroBarBoon(shieldAbsorbed > 0 ? 0x26c6da : 0xff7582, 0xfff0a6);
    this.spawnBoonCallout(
      targetX,
      panel.y + 4,
      hpDamage > 0 ? `-${hpDamage} HP` : `BLOCKED ${shieldAbsorbed}`,
      hpDamage > 0 ? '#ff9aa3' : '#6cf7ea',
      26
    );
    this.cameras.main.shake(220, 0.008);

    await this.delay(320);
    chargeOrb.destroy();
    beamGfx.destroy();
    this.enemyAnimOverride = false;
  }

  private openLeaveConfirmModal(): void {
    if (this.leaveOverlay) return;
    this.overlayActive = true;

    const root = this.add.container(0, 0).setDepth(180);
    this.leaveOverlay = root;

    const closeLeave = () => {
      audioSynth.playSelect();
      root.destroy(true);
      this.leaveOverlay = undefined;
      this.overlayActive = false;
    };

    const scrim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.78)
      .setInteractive({ useHandCursor: true });
    scrim.on('pointerdown', closeLeave);
    root.add(scrim);

    const cardW = 408;
    const cardH = 264;
    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.88).setAlpha(0);

    const bg = this.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.99);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    bg.fillStyle(THEME.bgDeep, 0.92);
    bg.fillRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 16);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);

    const blocker = this.add.zone(0, 0, cardW, cardH).setInteractive();

    const title = this.add
      .text(0, -68, 'Leave Battle?', {
        fontFamily: FONT_TITLE,
        fontSize: '28px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    applyGoldGradient(title, '#FFE082', '#D98A00', '#0B1F1A', 5);

    const sub = this.add
      .text(0, -14, 'Your progress in this stage will be lost.', {
        fontFamily: FONT_BODY,
        fontSize: '18.5px',
        color: THEME.parchment,
        align: 'center',
      })
      .setOrigin(0.5);

    const stayBtn = this.makeModalButton(-88, 66, 166, 50, 'Stay', 0x0fc26c, closeLeave);
    const leaveBtn = this.makeModalButton(88, 66, 152, 50, 'Leave', THEME.woodMid, () => {
      audioSynth.playSelect();
      root.destroy(true);
      this.leaveOverlay = undefined;
      this.overlayActive = false;
      if (this.rpgState.isWorldMapUnlocked()) {
        runMistTransition(this, 'WorldMapScene', {
          chapterIndex: this.rpgState.chapterIndex,
          autoStartNext: false,
        });
      } else {
        runMistTransition(this, 'HomeScene');
      }
    });

    card.add([bg, blocker, title, sub, stayBtn, leaveBtn]);
    root.add(card);

    this.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 210,
      ease: 'Back.easeOut',
    });
  }

  private exposeInspectionHelpers(): void {
    const win = window as unknown as Record<string, unknown>;
    win.__MATCHOLOGY__ = {
      getState: () => ({
        stage: this.currentStage.id,
        stageType: this.currentStage.type,
        encounter: this.rpgState.getCurrentEncounter()?.name ?? null,
        bossPhase: this.rpgState.bossPhase,
        briarCount: this.board.countBriarEntangledTiles(),
        briarFreezeActive: this.rpgState.briarFreezeActive,
        blindedCount: this.board.countBlindedTiles(),
        glareFreezeActive: this.rpgState.glareFreezeActive,
        reflectChancePct: Math.round(this.rpgState.currentReflectChance * 1000) / 10,
        enemyHpPercent: Math.round(this.rpgState.getEnemyHpPercent() * 100),
        turnsUntilEnemyAction: this.rpgState.turnsUntilEnemyAction,
        objectives: this.rpgState.objectives.map((o) => ({ ...o })),
        hero: { ...this.rpgState.hero },
        weapon: this.rpgState.getEquippedWeapon().name,
        mana: this.rpgState.getManaValues(),
        dialogueOpen: Boolean(this.activeDialogue),
        lastEnemyReaction: this.lastEnemyReaction,
        isBusy: this.isBusy,
      }),
    };
  }
}
