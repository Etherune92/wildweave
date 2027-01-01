import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, THEME } from '../config';
import { DialogueLine } from '../types';
import { audioSynth } from '../game/AudioSynth';
import { FONT_BODY, FONT_SUBTITLE, FONT_TITLE, applyGoldGradient } from './WildweaveText';

export interface DialogueModalOptions {
  headerLabel?: string;
  lines: DialogueLine[];
  finalPrompt?: string;
  dimBackdrop?: boolean;
  onComplete: () => void;
}

/**
 * Reusable stylized RPG Dialogue Popup in Deep Enchanted Forest dark-wood & burnished-gold styling.
 * Features:
 * - 144px (+50%) avatars popping boldly out above the top border of the dialogue card.
 * - Natural alternating left/right speaker placement (opposite the person they are talking to).
 * - Brisk Nintendo-like typewriter text reveal that locks card advancement until fully written.
 */
export class DialogueModal {
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private cardX: number;
  private cardY: number;
  private lines: DialogueLine[];
  private speakerSides: Array<'left' | 'right'>;
  private finalPrompt: string;
  private onComplete: () => void;
  private currentIndex = 0;
  private closing = false;

  // Typewriter state
  private isTyping = false;
  private typeTimer?: Phaser.Time.TimerEvent;
  private fullLineText = '';
  private typedChars = 0;
  private promptPulseTween?: Phaser.Tweens.Tween;

  private portraitGroup!: Phaser.GameObjects.Container;
  private portraitShadowGfx!: Phaser.GameObjects.Graphics;
  private portraitFrameGfx!: Phaser.GameObjects.Graphics;
  private portraitImg!: Phaser.GameObjects.Image;
  private portraitMaskGfx!: Phaser.GameObjects.Graphics;
  private speakerText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private stepText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;

  private readonly cardW = 512;
  private readonly cardH = 340;
  private readonly portraitSize = 144; // +50% bigger than previous 96px
  private readonly portraitSideOffset = 512 / 2 - 86; // Left: -170, Right: +170
  private readonly portraitCy = -340 / 2 + 12; // Pops ~60px boldly above top edge of card!
  private readonly msPerChar = 17; // +30% faster brisk Nintendo-like pacing (~59 chars/sec)

  constructor(scene: Phaser.Scene, options: DialogueModalOptions) {
    this.scene = scene;
    this.lines = options.lines;
    this.speakerSides = this.computeSpeakerSides(options.lines);
    this.finalPrompt = options.finalPrompt ?? 'Tap to continue ▸';
    this.onComplete = options.onComplete;

    this.root = scene.add.container(0, 0).setDepth(120);

    const scrimAlpha = options.dimBackdrop === false ? 0.16 : 0.66;
    const scrim = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, scrimAlpha)
      .setInteractive({ useHandCursor: true });
    this.root.add(scrim);

    this.cardX = GAME_WIDTH / 2;
    this.cardY = 716;

    const card = scene.add.container(this.cardX, this.cardY).setScale(0.92).setAlpha(0);

    // Header label pill centered above the popped-out avatar zone (zero overlap with either side)
    if (options.headerLabel) {
      const pillW = Math.min(480, Math.max(270, options.headerLabel.length * 12 + 52));
      const pillY = -this.cardH / 2 - 96;
      const pillBg = scene.add.graphics();
      pillBg.fillStyle(THEME.woodDark, 0.96);
      pillBg.fillRoundedRect(-pillW / 2, pillY - 19, pillW, 38, 12);
      pillBg.lineStyle(2.5, THEME.goldMid, 1);
      pillBg.strokeRoundedRect(-pillW / 2, pillY - 19, pillW, 38, 12);

      const pillTxt = scene.add
        .text(0, pillY, options.headerLabel, {
          fontFamily: FONT_SUBTITLE,
          fontSize: '20px',
          fontStyle: 'bold',
          color: THEME.goldText,
        })
        .setOrigin(0.5);
      applyGoldGradient(pillTxt, '#FFE082', '#D98A00', '#0B1F1A', 3);

      card.add([pillBg, pillTxt]);
    }

    // Main dark-wood & burnished-gold card
    const boxGfx = scene.add.graphics();
    boxGfx.fillStyle(THEME.woodDark, 0.98);
    boxGfx.fillRoundedRect(-this.cardW / 2, -this.cardH / 2, this.cardW, this.cardH, 22);
    boxGfx.fillStyle(THEME.bgDeep, 0.9);
    boxGfx.fillRoundedRect(
      -this.cardW / 2 + 8,
      -this.cardH / 2 + 8,
      this.cardW - 16,
      this.cardH - 16,
      16
    );
    boxGfx.lineStyle(3.5, THEME.goldBright, 1);
    boxGfx.strokeRoundedRect(-this.cardW / 2, -this.cardH / 2, this.cardW, this.cardH, 22);
    boxGfx.lineStyle(1, THEME.goldMid, 0.55);
    boxGfx.strokeRoundedRect(
      -this.cardW / 2 + 6,
      -this.cardH / 2 + 6,
      this.cardW - 12,
      this.cardH - 12,
      18
    );

    // Popped-out portrait container (moves left or right depending on active speaker)
    this.portraitGroup = scene.add.container(-this.portraitSideOffset, this.portraitCy);
    this.portraitShadowGfx = scene.add.graphics();
    this.portraitFrameGfx = scene.add.graphics();
    this.portraitImg = scene.add
      .image(0, 0, this.lines[0]?.portraitKey ?? 'hero-weaver')
      .setDisplaySize(this.portraitSize, this.portraitSize);

    this.portraitMaskGfx = scene.make.graphics({ x: 0, y: 0 }, false);
    this.portraitImg.setMask(this.portraitMaskGfx.createGeometryMask());
    this.portraitGroup.add([this.portraitShadowGfx, this.portraitFrameGfx, this.portraitImg]);

    // Speaker Name aligned beside the active portrait
    this.speakerText = scene.add
      .text(0, -this.cardH / 2 + 46, '', {
        fontFamily: FONT_TITLE,
        fontSize: '25px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
        wordWrap: { width: this.cardW - 210 },
      })
      .setOrigin(0, 0.5);
    applyGoldGradient(this.speakerText, '#FFE082', '#D98A00', '#0B1F1A', 4);

    // Clean divider beneath speaker header & portrait bottom
    const dividerY = -this.cardH / 2 + 98;
    const divider = scene.add.graphics();
    divider.lineStyle(2, THEME.goldMid, 0.55);
    divider.lineBetween(-this.cardW / 2 + 24, dividerY, this.cardW / 2 - 24, dividerY);

    // Large, high-readability full-width body text (EB Garamond)
    this.bodyText = scene.add
      .text(-this.cardW / 2 + 26, dividerY + 18, '', {
        fontFamily: FONT_BODY,
        fontSize: '25px',
        color: THEME.parchment,
        lineSpacing: 7,
        wordWrap: { width: this.cardW - 52 },
      })
      .setOrigin(0, 0);

    // Large footer step counter + tap prompt (hidden while typing!)
    this.stepText = scene.add
      .text(-this.cardW / 2 + 26, this.cardH / 2 - 28, '', {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        fontStyle: 'bold',
        color: THEME.parchmentMuted,
      })
      .setOrigin(0, 0.5);

    this.promptText = scene.add
      .text(this.cardW / 2 - 26, this.cardH / 2 - 28, 'Tap to continue ▸', {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(1, 0.5)
      .setAlpha(0);
    applyGoldGradient(this.promptText, '#FFE082', '#D98A00', '#0B1F1A', 3);

    card.add([
      boxGfx,
      divider,
      this.portraitGroup,
      this.speakerText,
      this.bodyText,
      this.stepText,
      this.promptText,
    ]);
    this.root.add(card);

    this.renderCurrentLine();

    scene.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });

    scrim.on('pointerdown', () => {
      audioSynth.unlock();
      this.advance();
    });
  }

  /**
   * Assigns left/right sides so conversations naturally alternate opposite the person being spoken to.
   * Same speaker keeps their side; changing speakers places them opposite the previous speaker
   * (while keeping consistent sides across 2-person back-and-forth exchanges).
   */
  private computeSpeakerSides(lines: DialogueLine[]): Array<'left' | 'right'> {
    const sides: Array<'left' | 'right'> = [];
    const lastSideBySpeaker = new Map<string, 'left' | 'right'>();

    for (let i = 0; i < lines.length; i++) {
      const speaker = lines[i].speaker;
      if (i === 0) {
        sides.push('left');
        lastSideBySpeaker.set(speaker, 'left');
        continue;
      }

      const prevSpeaker = lines[i - 1].speaker;
      const prevSide = sides[i - 1];
      if (speaker === prevSpeaker) {
        sides.push(prevSide);
        continue;
      }

      const remembered = lastSideBySpeaker.get(speaker);
      // Use remembered side only if it's already opposite the previous speaker; otherwise flip opposite!
      const chosen: 'left' | 'right' =
        remembered && remembered !== prevSide ? remembered : prevSide === 'left' ? 'right' : 'left';
      sides.push(chosen);
      lastSideBySpeaker.set(speaker, chosen);
    }

    return sides;
  }

  private renderCurrentLine(): void {
    const line = this.lines[this.currentIndex];
    if (!line) return;

    this.stopTypewriter();

    const side = this.speakerSides[this.currentIndex] ?? 'left';
    const isLeft = side === 'left';
    const accent = line.accentColor ?? THEME.goldBright;
    const portraitTargetX = isLeft ? -this.portraitSideOffset : this.portraitSideOffset;
    const half = this.portraitSize / 2;

    // Soft floating drop shadow beneath popped-out portrait frame
    this.portraitShadowGfx.clear();
    this.portraitShadowGfx.fillStyle(0x040d0a, 0.55);
    this.portraitShadowGfx.fillRoundedRect(-half - 2, -half + 6, this.portraitSize + 4, this.portraitSize + 4, 22);

    // Ornate carved frame around popped-out avatar
    this.portraitFrameGfx.clear();
    this.portraitFrameGfx.fillStyle(0x0c1c16, 1);
    this.portraitFrameGfx.fillRoundedRect(-half - 5, -half - 5, this.portraitSize + 10, this.portraitSize + 10, 22);
    this.portraitFrameGfx.lineStyle(4, accent, 1);
    this.portraitFrameGfx.strokeRoundedRect(-half - 5, -half - 5, this.portraitSize + 10, this.portraitSize + 10, 22);
    this.portraitFrameGfx.lineStyle(1.2, 0xfff3c4, 0.45);
    this.portraitFrameGfx.strokeRoundedRect(-half - 2, -half - 2, this.portraitSize + 4, this.portraitSize + 4, 20);

    const texKey = this.scene.textures.exists(line.portraitKey) ? line.portraitKey : 'hero-weaver';
    this.portraitImg.setTexture(texKey);
    this.portraitImg.setDisplaySize(this.portraitSize, this.portraitSize);

    // Update mask world coordinates to match active side
    const updateMask = (localX: number) => {
      this.portraitMaskGfx.clear();
      this.portraitMaskGfx.fillStyle(0xffffff);
      this.portraitMaskGfx.fillRoundedRect(
        this.cardX + localX - half,
        this.cardY + this.portraitCy - half,
        this.portraitSize,
        this.portraitSize,
        18
      );
    };

    const startOffsetX = portraitTargetX + (isLeft ? -14 : 14);
    this.portraitGroup.setPosition(startOffsetX, this.portraitCy).setScale(0.92);
    updateMask(startOffsetX);

    this.scene.tweens.add({
      targets: this.portraitGroup,
      x: portraitTargetX,
      scale: 1,
      duration: 210,
      ease: 'Back.easeOut',
      onUpdate: () => updateMask(this.portraitGroup.x),
      onComplete: () => updateMask(portraitTargetX),
    });

    // Align speaker name naturally beside the active portrait
    if (isLeft) {
      this.speakerText.setOrigin(0, 0.5).setPosition(portraitTargetX + half + 20, -this.cardH / 2 + 46);
    } else {
      this.speakerText.setOrigin(1, 0.5).setPosition(portraitTargetX - half - 20, -this.cardH / 2 + 46);
    }
    this.speakerText.setText(line.speaker);

    // Pre-measure full text to pick optimal font size BEFORE typing so lines never jump/reflow!
    this.fullLineText = line.text;
    let fontSize = 25;
    this.bodyText.setFontSize(fontSize);
    this.bodyText.setLineSpacing(7);
    this.bodyText.setText(this.fullLineText);
    const maxBodyHeight = 186;
    while (this.bodyText.height > maxBodyHeight && fontSize > 18) {
      fontSize -= 1;
      this.bodyText.setFontSize(fontSize);
      this.bodyText.setLineSpacing(Math.max(4, Math.round(fontSize * 0.24)));
    }

    this.stepText.setText(`${this.currentIndex + 1} / ${this.lines.length}`);
    const isLast = this.currentIndex >= this.lines.length - 1;
    this.promptText.setText(isLast ? this.finalPrompt : 'Tap to continue ▸');
    this.promptText.setAlpha(0);

    // Start brisk Nintendo-like typewriter reveal (advancing locked until full text completes)
    this.bodyText.setText('');
    this.typedChars = 0;
    this.isTyping = true;

    this.typeTimer = this.scene.time.addEvent({
      delay: this.msPerChar,
      repeat: Math.max(0, this.fullLineText.length - 1),
      callback: () => {
        if (this.closing || !this.bodyText.active) return;
        this.typedChars = Math.min(this.fullLineText.length, this.typedChars + 1);
        this.bodyText.setText(this.fullLineText.slice(0, this.typedChars));

        if (this.typedChars >= this.fullLineText.length) {
          this.finishTyping();
        }
      },
    });

    if (this.fullLineText.length === 0) {
      this.finishTyping();
    }
  }

  private finishTyping(): void {
    this.isTyping = false;
    this.stopTypewriter();
    this.bodyText.setText(this.fullLineText);
    this.promptPulseTween = this.scene.tweens.add({
      targets: this.promptText,
      alpha: { from: 0.65, to: 1 },
      duration: 720,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private stopTypewriter(): void {
    if (this.typeTimer) {
      this.typeTimer.remove(false);
      this.typeTimer = undefined;
    }
    if (this.promptPulseTween) {
      this.promptPulseTween.stop();
      this.promptPulseTween = undefined;
    }
  }

  private advance(): void {
    // Lock card progression strictly until the full line has finished typing
    if (this.closing || this.isTyping) return;
    audioSynth.playSelect();

    if (this.currentIndex + 1 < this.lines.length) {
      this.currentIndex++;
      this.renderCurrentLine();
      return;
    }

    this.closing = true;
    this.stopTypewriter();
    this.scene.tweens.add({
      targets: this.root,
      alpha: 0,
      duration: 180,
      onComplete: () => {
        this.destroy();
        this.onComplete();
      },
    });
  }

  public destroy(): void {
    this.stopTypewriter();
    this.portraitMaskGfx.destroy();
    this.root.destroy(true);
  }
}
