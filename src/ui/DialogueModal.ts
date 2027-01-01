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
 * Updated with large, high-readability narrative text (~2x larger than initial MVP).
 */
export class DialogueModal {
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private lines: DialogueLine[];
  private finalPrompt: string;
  private onComplete: () => void;
  private currentIndex = 0;
  private closing = false;

  private portraitImg!: Phaser.GameObjects.Image;
  private portraitFrameGfx!: Phaser.GameObjects.Graphics;
  private speakerText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private stepText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;

  private readonly cardW = 512;
  private readonly cardH = 384;
  private readonly portraitSize = 96;
  private readonly portraitCx = -512 / 2 + 68;
  private readonly portraitCy = -384 / 2 + 68;

  constructor(scene: Phaser.Scene, options: DialogueModalOptions) {
    this.scene = scene;
    this.lines = options.lines;
    this.finalPrompt = options.finalPrompt ?? 'Tap to continue ▸';
    this.onComplete = options.onComplete;

    this.root = scene.add.container(0, 0).setDepth(120);

    const scrimAlpha = options.dimBackdrop === false ? 0.16 : 0.66;
    const scrim = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, scrimAlpha)
      .setInteractive({ useHandCursor: true });
    this.root.add(scrim);

    const cardX = GAME_WIDTH / 2;
    const cardY = 678;

    const card = scene.add.container(cardX, cardY).setScale(0.92).setAlpha(0);

    // Header label pill above the dialogue card
    if (options.headerLabel) {
      const pillW = Math.min(480, Math.max(270, options.headerLabel.length * 12 + 52));
      const pillBg = scene.add.graphics();
      pillBg.fillStyle(THEME.woodDark, 0.96);
      pillBg.fillRoundedRect(-pillW / 2, -this.cardH / 2 - 48, pillW, 38, 12);
      pillBg.lineStyle(2.5, THEME.goldMid, 1);
      pillBg.strokeRoundedRect(-pillW / 2, -this.cardH / 2 - 48, pillW, 38, 12);

      const pillTxt = scene.add
        .text(0, -this.cardH / 2 - 29, options.headerLabel, {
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

    // Top row: Character portrait + large Speaker Name
    this.portraitFrameGfx = scene.add.graphics();
    this.portraitImg = scene.add
      .image(this.portraitCx, this.portraitCy, this.lines[0]?.portraitKey ?? 'hero-weaver')
      .setDisplaySize(this.portraitSize, this.portraitSize);

    const maskGfx = scene.make.graphics({ x: 0, y: 0 }, false);
    maskGfx.fillStyle(0xffffff);
    maskGfx.fillRoundedRect(
      cardX + this.portraitCx - this.portraitSize / 2,
      cardY + this.portraitCy - this.portraitSize / 2,
      this.portraitSize,
      this.portraitSize,
      14
    );
    this.portraitImg.setMask(maskGfx.createGeometryMask());

    this.speakerText = scene.add
      .text(this.portraitCx + this.portraitSize / 2 + 22, this.portraitCy, '', {
        fontFamily: FONT_TITLE,
        fontSize: '24px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
        wordWrap: { width: this.cardW - 164 },
      })
      .setOrigin(0, 0.5);
    applyGoldGradient(this.speakerText, '#FFE082', '#D98A00', '#0B1F1A', 4);

    // Clean divider beneath portrait/speaker header
    const dividerY = -this.cardH / 2 + 128;
    const divider = scene.add.graphics();
    divider.lineStyle(2, THEME.goldMid, 0.55);
    divider.lineBetween(-this.cardW / 2 + 24, dividerY, this.cardW / 2 - 24, dividerY);

    // Large, high-readability full-width body text (EB Garamond)
    this.bodyText = scene.add
      .text(-this.cardW / 2 + 26, dividerY + 18, '', {
        fontFamily: FONT_BODY,
        fontSize: '27px',
        color: THEME.parchment,
        lineSpacing: 7,
        wordWrap: { width: this.cardW - 52 },
      })
      .setOrigin(0, 0);

    // Large footer step counter + tap prompt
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
      .setOrigin(1, 0.5);
    applyGoldGradient(this.promptText, '#FFE082', '#D98A00', '#0B1F1A', 3);

    scene.tweens.add({
      targets: this.promptText,
      alpha: { from: 0.65, to: 1 },
      duration: 720,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    card.add([
      boxGfx,
      this.portraitFrameGfx,
      this.portraitImg,
      this.speakerText,
      divider,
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

  private renderCurrentLine(): void {
    const line = this.lines[this.currentIndex];
    if (!line) return;

    const accent = line.accentColor ?? THEME.goldBright;

    this.portraitFrameGfx.clear();
    this.portraitFrameGfx.fillStyle(0x0c1c16, 1);
    this.portraitFrameGfx.fillRoundedRect(
      this.portraitCx - this.portraitSize / 2 - 4,
      this.portraitCy - this.portraitSize / 2 - 4,
      this.portraitSize + 8,
      this.portraitSize + 8,
      16
    );
    this.portraitFrameGfx.lineStyle(3.5, accent, 1);
    this.portraitFrameGfx.strokeRoundedRect(
      this.portraitCx - this.portraitSize / 2 - 4,
      this.portraitCy - this.portraitSize / 2 - 4,
      this.portraitSize + 8,
      this.portraitSize + 8,
      16
    );

    const texKey = this.scene.textures.exists(line.portraitKey) ? line.portraitKey : 'hero-weaver';
    this.portraitImg.setTexture(texKey);
    this.portraitImg.setDisplaySize(this.portraitSize, this.portraitSize);

    this.speakerText.setText(line.speaker);
    this.bodyText.setText(line.text);

    // Auto-scale body text slightly down only when a longer line would overlap the footer
    let fontSize = 25;
    this.bodyText.setFontSize(fontSize);
    this.bodyText.setLineSpacing(7);
    const maxBodyHeight = 186;
    while (this.bodyText.height > maxBodyHeight && fontSize > 18) {
      fontSize -= 1;
      this.bodyText.setFontSize(fontSize);
      this.bodyText.setLineSpacing(Math.max(4, Math.round(fontSize * 0.24)));
    }

    this.stepText.setText(`${this.currentIndex + 1} / ${this.lines.length}`);

    const isLast = this.currentIndex >= this.lines.length - 1;
    this.promptText.setText(isLast ? this.finalPrompt : 'Tap to continue ▸');
  }

  private advance(): void {
    if (this.closing) return;
    audioSynth.playSelect();

    if (this.currentIndex + 1 < this.lines.length) {
      this.currentIndex++;
      this.renderCurrentLine();
      return;
    }

    this.closing = true;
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
    this.root.destroy(true);
  }
}
