import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, THEME } from '../config';
import { audioSynth } from '../game/AudioSynth';
import { sharedRpgState } from '../game/RpgState';
import { drawWildweaveButton } from './WildweaveButton';
import { runMistTransition } from './MistTransition';
import { FONT_BODY, FONT_SUBTITLE, FONT_TITLE, applyGoldGradient } from './WildweaveText';

export function isSkipIntroEnabled(): boolean {
  return sharedRpgState.isSkipIntroEnabled();
}

export function setSkipIntroEnabled(skip: boolean): void {
  sharedRpgState.setSkipIntroEnabled(skip);
}

/**
 * Modular Settings modal styled in Deep Enchanted Forest dark-wood & burnished gold.
 * Includes:
 *   - Skip Intro Narrative (ON / OFF) — persisted in localStorage
 *   - Music (ON / OFF)
 *   - SFX (ON / OFF)
 */
export class SettingsModal {
  private root: Phaser.GameObjects.Container;
  private onClose?: () => void;
  private onAudioChanged?: () => void;

  private card!: Phaser.GameObjects.Container;
  private confirmCard?: Phaser.GameObjects.Container;
  private godModeCard?: Phaser.GameObjects.Container;
  private codeCard?: Phaser.GameObjects.Container;
  private codeInputEl?: HTMLInputElement;
  private godModeChanged = false;
  /** Set back to `true` later to re-enable the `wwtov` password popup. */
  private readonly requireGodModePassword = false;
  private skipToggleGfx!: Phaser.GameObjects.Graphics;
  private skipToggleText!: Phaser.GameObjects.Text;
  private musicToggleGfx!: Phaser.GameObjects.Graphics;
  private musicToggleText!: Phaser.GameObjects.Text;
  private sfxToggleGfx!: Phaser.GameObjects.Graphics;
  private sfxToggleText!: Phaser.GameObjects.Text;
  private godModeLabel!: Phaser.GameObjects.Text;
  private godModeSub!: Phaser.GameObjects.Text;
  private godModeBtnGfx!: Phaser.GameObjects.Graphics;
  private godModeBtnText!: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    options?: { onClose?: () => void; onAudioChanged?: () => void }
  ) {
    this.onClose = options?.onClose;
    this.onAudioChanged = options?.onAudioChanged;

    this.root = scene.add.container(0, 0).setDepth(130);

    const scrim = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.78)
      .setInteractive();
    this.root.add(scrim);

    const cardW = 440;
    const cardH = 594;
    const card = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.9).setAlpha(0);
    this.card = card;

    const bg = scene.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.98);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    bg.fillStyle(THEME.bgDeep, 0.9);
    bg.fillRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 16);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    card.add(bg);

    const title = scene.add
      .text(0, -cardH / 2 + 42, 'SETTINGS', {
        fontFamily: FONT_TITLE,
        fontSize: '28px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
        letterSpacing: 3,
      })
      .setOrigin(0.5);
    applyGoldGradient(title, '#FFE082', '#D98A00', '#0B1F1A', 5);
    card.add(title);

    const divider = scene.add.graphics();
    divider.lineStyle(1.5, THEME.goldMid, 0.5);
    divider.lineBetween(-cardW / 2 + 28, -cardH / 2 + 72, cardW / 2 - 28, -cardH / 2 + 72);
    card.add(divider);

    // Row 1: Skip Intro Narrative (strictly locked until Stage 1-1 is completed!)
    const skipUnlocked = sharedRpgState.isStoryUnlocked();
    const row1Y = -172;
    const skipLabel = scene.add
      .text(-cardW / 2 + 30, row1Y - 9, 'Skip Intro Narrative', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '22px',
        fontStyle: 'bold',
        color: skipUnlocked ? THEME.parchment : '#7e8a85',
      })
      .setOrigin(0, 0.5);
    const skipSub = scene.add
      .text(
        -cardW / 2 + 30,
        row1Y + 13,
        skipUnlocked ? 'Always plays on Stage 1-1 when OFF' : 'Complete Stage 1-1 to unlock',
        {
          fontFamily: FONT_BODY,
          fontSize: '16px',
          color: skipUnlocked ? THEME.parchmentMuted : '#8b7e65',
        }
      )
      .setOrigin(0, 0.5);
    this.skipToggleGfx = scene.add.graphics().setAlpha(skipUnlocked ? 1 : 0.45);
    this.skipToggleText = scene.add
      .text(cardW / 2 - 74, row1Y, '', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: skipUnlocked ? '#fff6da' : '#9aa39f',
      })
      .setOrigin(0.5)
      .setAlpha(skipUnlocked ? 1 : 0.65);

    card.add([skipLabel, skipSub, this.skipToggleGfx, this.skipToggleText]);

    if (skipUnlocked) {
      const skipHit = scene.add
        .zone(cardW / 2 - 74, row1Y, 96, 44)
        .setInteractive({ useHandCursor: true });
      skipHit.on('pointerdown', () => {
        audioSynth.unlock();
        audioSynth.playSelect();
        setSkipIntroEnabled(!isSkipIntroEnabled());
        this.refreshToggles(cardW);
      });
      card.add(skipHit);
    }

    // Row 2: Music toggle + draggable Volume slider
    const row2Y = -100;
    const musicLabel = scene.add
      .text(-cardW / 2 + 30, row2Y, 'Background Music', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '22px',
        fontStyle: 'bold',
        color: THEME.parchment,
      })
      .setOrigin(0, 0.5);
    this.musicToggleGfx = scene.add.graphics();
    this.musicToggleText = scene.add
      .text(cardW / 2 - 74, row2Y, '', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fff6da',
      })
      .setOrigin(0.5);
    const musicHit = scene.add
      .zone(cardW / 2 - 74, row2Y, 96, 44)
      .setInteractive({ useHandCursor: true });
    musicHit.on('pointerdown', () => {
      const enabled = audioSynth.toggleMusic();
      this.refreshToggles(cardW);
      this.onAudioChanged?.();
      if (enabled) audioSynth.playSelect();
    });
    card.add([musicLabel, this.musicToggleGfx, this.musicToggleText, musicHit]);

    this.createVolumeSlider(scene, card, cardW, -62, () => audioSynth.getMusicVolume(), (v) => {
      audioSynth.setMusicVolume(v);
    });

    // Row 3: SFX toggle + draggable Volume slider
    const row3Y = -8;
    const sfxLabel = scene.add
      .text(-cardW / 2 + 30, row3Y, 'Sound Effects', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '22px',
        fontStyle: 'bold',
        color: THEME.parchment,
      })
      .setOrigin(0, 0.5);
    this.sfxToggleGfx = scene.add.graphics();
    this.sfxToggleText = scene.add
      .text(cardW / 2 - 74, row3Y, '', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fff6da',
      })
      .setOrigin(0.5);
    const sfxHit = scene.add
      .zone(cardW / 2 - 74, row3Y, 96, 44)
      .setInteractive({ useHandCursor: true });
    sfxHit.on('pointerdown', () => {
      const enabled = audioSynth.toggleSfx();
      this.refreshToggles(cardW);
      this.onAudioChanged?.();
      if (enabled) audioSynth.playSelect();
    });
    card.add([sfxLabel, this.sfxToggleGfx, this.sfxToggleText, sfxHit]);

    this.createVolumeSlider(scene, card, cardW, 30, () => audioSynth.getSfxVolume(), (v) => {
      audioSynth.setSfxVolume(v);
    });

    // Row 4: God Mode drillthrough row (opens dedicated God Mode popup)
    const rowCodeY = 98;
    const codeDivider = scene.add.graphics();
    codeDivider.lineStyle(1, THEME.goldDark, 0.5);
    codeDivider.lineBetween(-cardW / 2 + 28, rowCodeY - 34, cardW / 2 - 28, rowCodeY - 34);
    card.add(codeDivider);

    this.godModeLabel = scene.add
      .text(-cardW / 2 + 30, rowCodeY - 8, 'God Mode', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '21px',
        fontStyle: 'bold',
        color: THEME.parchment,
      })
      .setOrigin(0, 0.5);
    this.godModeSub = scene.add
      .text(-cardW / 2 + 30, rowCodeY + 14, 'Tap to configure testing options', {
        fontFamily: FONT_BODY,
        fontSize: '14.5px',
        color: THEME.parchmentMuted,
      })
      .setOrigin(0, 0.5);

    this.godModeBtnGfx = scene.add.graphics();
    this.godModeBtnText = scene.add
      .text(cardW / 2 - 74, rowCodeY, 'OPEN ›', {
        fontFamily: FONT_TITLE,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fff6da',
      })
      .setOrigin(0.5);
    const codeHit = scene.add
      .zone(0, rowCodeY, cardW - 44, 54)
      .setInteractive({ useHandCursor: true });
    codeHit.on('pointerdown', () => {
      audioSynth.unlock();
      if (this.requireGodModePassword && !sharedRpgState.isGodModeUnlocked()) {
        audioSynth.playSelect();
        this.showCodeEntryDialog(scene, cardW);
        return;
      }
      audioSynth.playSelect();
      this.showGodModeDialog(scene, cardW);
    });
    card.add([this.godModeLabel, this.godModeSub, this.godModeBtnGfx, this.godModeBtnText, codeHit]);

    // Row 5: Reset Progress (with extra confirmation step!)
    const row4Y = 174;
    const resetDivider = scene.add.graphics();
    resetDivider.lineStyle(1, THEME.goldDark, 0.5);
    resetDivider.lineBetween(-cardW / 2 + 28, row4Y - 34, cardW / 2 - 28, row4Y - 34);
    card.add(resetDivider);

    const resetLabel = scene.add
      .text(-cardW / 2 + 30, row4Y - 8, 'Reset Progress', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#f2a4a8',
      })
      .setOrigin(0, 0.5);
    const resetSub = scene.add
      .text(-cardW / 2 + 30, row4Y + 13, 'Clears stages, unlocks & intro flag', {
        fontFamily: FONT_BODY,
        fontSize: '16px',
        color: THEME.parchmentMuted,
      })
      .setOrigin(0, 0.5);

    const resetBtnGfx = scene.add.graphics();
    resetBtnGfx.fillStyle(0x6b1d28, 0.96);
    resetBtnGfx.fillRoundedRect(cardW / 2 - 122, row4Y - 20, 96, 40, 12);
    resetBtnGfx.lineStyle(2, 0xe66a75, 1);
    resetBtnGfx.strokeRoundedRect(cardW / 2 - 122, row4Y - 20, 96, 40, 12);
    const resetBtnTxt = scene.add
      .text(cardW / 2 - 74, row4Y, 'RESET', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '13.5px',
        fontStyle: 'bold',
        color: '#ffe3e6',
      })
      .setOrigin(0.5);
    const resetHit = scene.add
      .zone(cardW / 2 - 74, row4Y, 100, 44)
      .setInteractive({ useHandCursor: true });
    resetHit.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      this.showResetConfirmDialog(scene);
    });
    card.add([resetLabel, resetSub, resetBtnGfx, resetBtnTxt, resetHit]);

    // Done / Close button
    const closeBtnY = cardH / 2 - 46;
    const closeBtn = scene.add.container(0, closeBtnY);
    const cGfx = scene.add.graphics();
    drawWildweaveButton(cGfx, 0, 0, 196, 50, 'primary', 15);
    const cTxt = scene.add
      .text(0, 0, 'DONE', {
        fontFamily: FONT_TITLE,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#fff6da',
        stroke: '#0B1F1A',
        strokeThickness: 4,
        letterSpacing: 2,
      })
      .setOrigin(0.5);
    applyGoldGradient(cTxt, '#FFF2B2', '#E5A122', '#0B1F1A', 4);
    closeBtn.add([cGfx, cTxt]);
    closeBtn.setSize(192, 48);
    closeBtn.setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      this.close(scene);
    });
    card.add(closeBtn);

    this.root.add(card);
    this.refreshToggles(cardW);

    scene.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 200,
      ease: 'Back.easeOut',
    });
  }

  private showResetConfirmDialog(scene: Phaser.Scene): void {
    this.card.setVisible(false);
    this.confirmCard?.destroy();

    const w = 412;
    const h = 278;
    const confirm = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.9).setAlpha(0);
    this.confirmCard = confirm;

    const bg = scene.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.99);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    bg.fillStyle(0x1b0e10, 0.92);
    bg.fillRoundedRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 16);
    bg.lineStyle(3.5, 0xe66a75, 1);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 22);

    const heading = scene.add
      .text(0, -86, 'RESET PROGRESS?', {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '25px',
        fontStyle: 'bold',
        color: '#ffb3ba',
        stroke: '#140608',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const body = scene.add
      .text(0, -18, 'This will erase all completed stages,\nunlocked weapons, XP, and intro history.\nAre you sure you want to start over?', {
        fontFamily: FONT_BODY,
        fontSize: '18.5px',
        color: THEME.parchment,
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5);

    // Cancel button
    const cancelBtn = scene.add.container(-96, 82);
    const cancelG = scene.add.graphics();
    drawWildweaveButton(cancelG, 0, 0, 152, 48, 'wood', 13);
    const cancelT = scene.add
      .text(0, 0, 'CANCEL', {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '17px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5);
    cancelBtn.add([cancelG, cancelT]);
    cancelBtn.setSize(152, 48).setInteractive({ useHandCursor: true });
    cancelBtn.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      confirm.destroy();
      this.confirmCard = undefined;
      this.card.setVisible(true);
    });

    // Confirm Reset button
    const okBtn = scene.add.container(96, 82);
    const okG = scene.add.graphics();
    okG.fillStyle(0x8f1d2c, 1);
    okG.fillRoundedRect(-82, -24, 164, 48, 13);
    okG.lineStyle(2.5, 0xff9aa3, 1);
    okG.strokeRoundedRect(-82, -24, 164, 48, 13);
    const okT = scene.add
      .text(0, 0, 'CONFIRM RESET', {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fff2f4',
      })
      .setOrigin(0.5);
    okBtn.add([okG, okT]);
    okBtn.setSize(164, 48).setInteractive({ useHandCursor: true });
    okBtn.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playInvalidSwap();
      sharedRpgState.resetAllProgress();
      this.root.destroy(true);
      this.onClose?.();
      runMistTransition(scene, 'HomeScene');
    });

    confirm.add([bg, heading, body, cancelBtn, okBtn]);
    this.root.add(confirm);

    scene.tweens.add({
      targets: confirm,
      scale: 1,
      alpha: 1,
      duration: 180,
      ease: 'Back.easeOut',
    });
  }

  private createVolumeSlider(
    scene: Phaser.Scene,
    parent: Phaser.GameObjects.Container,
    cardW: number,
    y: number,
    getVal: () => number,
    setVal: (v: number) => void
  ): void {
    const trackX = -cardW / 2 + 32;
    const trackW = cardW - 122;
    const trackH = 10;

    const gfx = scene.add.graphics();
    const pctText = scene.add
      .text(trackX + trackW + 18, y, `${Math.round(getVal() * 100)}%`, {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0, 0.5);

    const draw = (val: number) => {
      const clamped = Phaser.Math.Clamp(val, 0, 1);
      gfx.clear();
      // Carved dark track
      gfx.fillStyle(0x160f0b, 0.96);
      gfx.fillRoundedRect(trackX, y - trackH / 2, trackW, trackH, 5);
      gfx.lineStyle(1.4, THEME.goldDark, 0.9);
      gfx.strokeRoundedRect(trackX, y - trackH / 2, trackW, trackH, 5);
      // Saturated gold-emerald fill
      const fillW = Math.round(trackW * clamped);
      if (fillW > 2) {
        gfx.fillStyle(0x1f9e62, 1);
        gfx.fillRoundedRect(trackX, y - trackH / 2, fillW, trackH, 5);
      }
      // Burnished-gold thumb knob
      const kx = trackX + trackW * clamped;
      gfx.fillStyle(0x160d07, 1);
      gfx.fillCircle(kx, y, 10.5);
      gfx.fillStyle(THEME.goldBright, 1);
      gfx.fillCircle(kx, y, 8.2);
      gfx.fillStyle(0xfff4c9, 0.9);
      gfx.fillCircle(kx - 1.5, y - 1.5, 2.6);

      pctText.setText(`${Math.round(clamped * 100)}%`);
    };

    draw(getVal());

    const hit = scene.add
      .zone(trackX + trackW / 2, y, trackW + 24, 30)
      .setInteractive({ useHandCursor: true });

    const applyPointer = (pointer: Phaser.Input.Pointer) => {
      const localX = pointer.x - parent.x;
      const ratio = Phaser.Math.Clamp((localX - trackX) / trackW, 0, 1);
      setVal(ratio);
      draw(ratio);
    };

    let dragging = false;
    hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      audioSynth.unlock();
      dragging = true;
      applyPointer(pointer);
    });
    scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!dragging || !pointer.isDown || !this.root.active) return;
      applyPointer(pointer);
    });
    const endDrag = () => {
      if (dragging) {
        dragging = false;
        audioSynth.playSelect();
      }
    };
    scene.input.on('pointerup', endDrag);
    scene.input.on('pointerupoutside', endDrag);

    parent.add([gfx, pctText, hit]);
  }

  private refreshToggles(cardW: number): void {
    const toggleX = cardW / 2 - 74;
    this.drawPill(this.skipToggleGfx, toggleX, -172, isSkipIntroEnabled(), 0xc9932e);
    this.skipToggleText.setText(isSkipIntroEnabled() ? 'ON' : 'OFF');

    this.drawPill(this.musicToggleGfx, toggleX, -100, audioSynth.isMusicEnabled(), 0x1f7a4c);
    this.musicToggleText.setText(audioSynth.isMusicEnabled() ? 'ON' : 'OFF');

    this.drawPill(this.sfxToggleGfx, toggleX, -8, audioSynth.isSfxEnabled(), 0x1f7a4c);
    this.sfxToggleText.setText(audioSynth.isSfxEnabled() ? 'ON' : 'OFF');

    const godOn = sharedRpgState.isGodModeEnabled();
    this.godModeLabel.setText(godOn ? 'God Mode · ON' : 'God Mode');
    this.godModeLabel.setColor(godOn ? '#ffe082' : THEME.parchment);
    this.godModeSub.setText(
      godOn
        ? `Active · All Heroes Lv. ${sharedRpgState.hero.level}`
        : `Lv. ${sharedRpgState.hero.level} · Tap for testing options`
    );
    this.drawPill(this.godModeBtnGfx, toggleX, 98, godOn, 0xb8760e);
    this.godModeBtnText.setText('OPEN ›');
  }

  private drawPill(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    on: boolean,
    onColor: number
  ): void {
    const w = 88;
    const h = 38;
    g.clear();
    g.fillStyle(on ? onColor : 0x252c29, 0.96);
    g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 12);
    g.lineStyle(2, on ? THEME.goldBright : 0x56615d, 1);
    g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 12);
  }

  private getLevelUnlockSummary(level: number): string {
    if (level >= 20) return 'All skills unlocked · Max Mastery (Lv. 20)';
    if (level >= 15) return 'Unlocks: Weapon Passive (Resonant Weave)';
    if (level >= 10) return 'Unlocks: Weapon Active 2 (Bramble Shield)';
    if (level >= 5) return 'Unlocks: Weapon Active 1 (Elemental Breeze)';
    return 'Unlocks: Soothing Rain · Staggering Weave';
  }

  private showGodModeDialog(scene: Phaser.Scene, settingsCardW: number): void {
    this.card.setVisible(false);
    this.godModeCard?.destroy(true);

    const w = 420;
    const h = 540;
    const modal = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.9).setAlpha(0);
    this.godModeCard = modal;

    const bg = scene.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.99);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    bg.fillStyle(THEME.bgDeep, 0.94);
    bg.fillRoundedRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 16);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
    bg.lineStyle(1.2, THEME.goldMid, 0.5);
    bg.strokeRoundedRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 18);

    const heading = scene.add
      .text(0, -h / 2 + 40, 'GOD MODE', {
        fontFamily: FONT_TITLE,
        fontSize: '26px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
        letterSpacing: 3,
      })
      .setOrigin(0.5);
    applyGoldGradient(heading, '#FFE082', '#D98A00', '#0B1F1A', 5);

    const divTop = scene.add.graphics();
    divTop.lineStyle(1.5, THEME.goldMid, 0.5);
    divTop.lineBetween(-w / 2 + 28, -h / 2 + 68, w / 2 - 28, -h / 2 + 68);

    // Enable / Disable God Mode toggle row
    const toggleY = -144;
    const enableLabel = scene.add
      .text(-w / 2 + 30, toggleY - 8, 'Enable God Mode', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '22px',
        fontStyle: 'bold',
        color: THEME.parchment,
      })
      .setOrigin(0, 0.5);
    const enableSub = scene.add
      .text(-w / 2 + 30, toggleY + 14, 'Unlocks all chapters & stages', {
        fontFamily: FONT_BODY,
        fontSize: '15px',
        color: THEME.parchmentMuted,
      })
      .setOrigin(0, 0.5);

    const pillGfx = scene.add.graphics();
    const pillX = w / 2 - 74;
    const pillText = scene.add
      .text(pillX, toggleY, '', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fff6da',
      })
      .setOrigin(0.5);
    const drawGodToggle = () => {
      const on = sharedRpgState.isGodModeEnabled();
      this.drawPill(pillGfx, pillX, toggleY, on, 0xb8760e);
      pillText.setText(on ? 'ON' : 'OFF');
      enableLabel.setColor(on ? '#ffe082' : THEME.parchment);
    };
    drawGodToggle();

    const pillHit = scene.add
      .zone(pillX, toggleY, 96, 44)
      .setInteractive({ useHandCursor: true });
    pillHit.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      sharedRpgState.setGodModeEnabled(!sharedRpgState.isGodModeEnabled());
      this.godModeChanged = true;
      drawGodToggle();
      this.refreshToggles(settingsCardW);
    });

    const divMid = scene.add.graphics();
    divMid.lineStyle(1, THEME.goldDark, 0.55);
    divMid.lineBetween(-w / 2 + 28, -94, w / 2 - 28, -94);

    // All Heroes Level Slider (Lv. 1 -> Lv. 20)
    const minLvl = 1;
    const maxLvl = 20;
    const sliderLabelY = -62;
    const sliderTrackY = -20;
    const trackX = -w / 2 + 34;
    const trackW = w - 68;
    const trackH = 12;

    const lvlLabel = scene.add
      .text(-w / 2 + 30, sliderLabelY, 'All Heroes Level', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '22px',
        fontStyle: 'bold',
        color: THEME.parchment,
      })
      .setOrigin(0, 0.5);

    const lvlBadge = scene.add
      .text(w / 2 - 30, sliderLabelY, `Lv. ${sharedRpgState.hero.level}`, {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 4,
      })
      .setOrigin(1, 0.5);
    applyGoldGradient(lvlBadge, '#FFE082', '#D98A00', '#0B1F1A', 4);

    const sliderGfx = scene.add.graphics();
    const unlockInfo = scene.add
      .text(0, 28, this.getLevelUnlockSummary(sharedRpgState.hero.level), {
        fontFamily: FONT_BODY,
        fontSize: '15.5px',
        fontStyle: 'bold',
        color: '#a8f0c9',
        align: 'center',
      })
      .setOrigin(0.5);

    // Milestone ticks at 1, 5, 10, 15, 20
    const milestones = [1, 5, 10, 15, 20];
    const milestoneLabels: Phaser.GameObjects.Text[] = [];
    for (const m of milestones) {
      const ratio = (m - minLvl) / (maxLvl - minLvl);
      const tx = trackX + trackW * ratio;
      milestoneLabels.push(
        scene.add
          .text(tx, sliderTrackY + 23, `${m}`, {
            fontFamily: '"Segoe UI", system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: 'bold',
            color: THEME.parchmentMuted,
          })
          .setOrigin(0.5)
      );
    }

    const drawLevelSlider = (lvl: number) => {
      const clamped = Phaser.Math.Clamp(Math.round(lvl), minLvl, maxLvl);
      const ratio = (clamped - minLvl) / (maxLvl - minLvl);
      sliderGfx.clear();

      sliderGfx.fillStyle(0x160f0b, 0.96);
      sliderGfx.fillRoundedRect(trackX, sliderTrackY - trackH / 2, trackW, trackH, 6);
      sliderGfx.lineStyle(1.6, THEME.goldDark, 0.95);
      sliderGfx.strokeRoundedRect(trackX, sliderTrackY - trackH / 2, trackW, trackH, 6);

      const fillW = Math.round(trackW * ratio);
      if (fillW > 2) {
        sliderGfx.fillStyle(0x1f9e62, 1);
        sliderGfx.fillRoundedRect(trackX, sliderTrackY - trackH / 2, fillW, trackH, 6);
      }

      // Tick notches for milestone levels
      for (const m of milestones) {
        const mr = (m - minLvl) / (maxLvl - minLvl);
        const mx = trackX + trackW * mr;
        sliderGfx.fillStyle(clamped >= m ? THEME.goldBright : 0x56615d, 0.95);
        sliderGfx.fillCircle(mx, sliderTrackY, 2.5);
      }

      const kx = trackX + trackW * ratio;
      sliderGfx.fillStyle(0x160d07, 1);
      sliderGfx.fillCircle(kx, sliderTrackY, 12);
      sliderGfx.fillStyle(THEME.goldBright, 1);
      sliderGfx.fillCircle(kx, sliderTrackY, 9.5);
      sliderGfx.fillStyle(0xfff4c9, 0.92);
      sliderGfx.fillCircle(kx - 1.8, sliderTrackY - 1.8, 3);

      lvlBadge.setText(`Lv. ${clamped}`);
      unlockInfo.setText(this.getLevelUnlockSummary(clamped));
    };

    drawLevelSlider(sharedRpgState.hero.level);

    const sliderHit = scene.add
      .zone(0, sliderTrackY, trackW + 30, 38)
      .setInteractive({ useHandCursor: true });

    let dragging = false;
    let lastAppliedLevel = sharedRpgState.hero.level;

    const applySliderPointer = (pointer: Phaser.Input.Pointer) => {
      const localX = pointer.x - modal.x;
      const ratio = Phaser.Math.Clamp((localX - trackX) / trackW, 0, 1);
      const targetLvl = Math.round(minLvl + ratio * (maxLvl - minLvl));
      if (targetLvl !== lastAppliedLevel) {
        lastAppliedLevel = targetLvl;
        sharedRpgState.setAllHeroesLevel(targetLvl);
        this.godModeChanged = true;
        drawLevelSlider(targetLvl);
        this.refreshToggles(settingsCardW);
      }
    };

    sliderHit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      audioSynth.unlock();
      dragging = true;
      applySliderPointer(pointer);
    });
    const onMove = (pointer: Phaser.Input.Pointer) => {
      if (!dragging || !pointer.isDown || !this.root.active || !modal.active) return;
      applySliderPointer(pointer);
    };
    const onUp = () => {
      if (dragging) {
        dragging = false;
        audioSynth.playSelect();
      }
      if (draggingCh) {
        draggingCh = false;
        audioSynth.playSelect();
      }
    };
    scene.input.on('pointermove', onMove);
    scene.input.on('pointerup', onUp);
    scene.input.on('pointerupoutside', onUp);

    // Chapters Completed Slider (0 = Fresh -> 3 = All Chapters Unlocked)
    const divCh = scene.add.graphics();
    divCh.lineStyle(1, THEME.goldDark, 0.55);
    divCh.lineBetween(-w / 2 + 28, 62, w / 2 - 28, 62);

    const chMax = 3;
    const chLabelY = 88;
    const chTrackY = 128;
    const chLabel = scene.add
      .text(-w / 2 + 30, chLabelY, 'Chapters Completed', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '21px',
        fontStyle: 'bold',
        color: THEME.parchment,
      })
      .setOrigin(0, 0.5);

    const chDescFor = (val: number): string => {
      if (val <= 0) return 'Fresh start (Ch. 1 · 1-1)';
      if (val === 1) return 'Ch. 1 done · Ch. 2 ready';
      if (val === 2) return 'Ch. 2 done · Ch. 3 ready';
      return 'All chapters unlocked';
    };

    let lastChVal = sharedRpgState.getGodModeChapterSliderValue();
    const chBadge = scene.add
      .text(w / 2 - 30, chLabelY, `${lastChVal} / ${chMax}`, {
        fontFamily: FONT_TITLE,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffe082',
      })
      .setOrigin(1, 0.5);

    const chSub = scene.add
      .text(0, chTrackY + 42, chDescFor(lastChVal), {
        fontFamily: FONT_BODY,
        fontSize: '16px',
        color: '#a8e6ff',
        align: 'center',
      })
      .setOrigin(0.5);

    const chSliderGfx = scene.add.graphics();
    const chTickLabels: Phaser.GameObjects.Text[] = [];
    for (let i = 0; i <= chMax; i++) {
      const tx = trackX + trackW * (i / chMax);
      const tLbl = scene.add
        .text(tx, chTrackY + 20, i === 0 ? '0' : `Ch.${i}`, {
          fontFamily: FONT_TITLE,
          fontSize: '11.5px',
          fontStyle: 'bold',
          color: THEME.parchmentMuted,
        })
        .setOrigin(0.5);
      chTickLabels.push(tLbl);
    }

    const drawChSlider = (val: number) => {
      const clamped = Math.max(0, Math.min(chMax, val));
      const ratio = clamped / chMax;
      chSliderGfx.clear();
      chSliderGfx.fillStyle(0x160f0b, 0.96);
      chSliderGfx.fillRoundedRect(trackX, chTrackY - trackH / 2, trackW, trackH, 6);
      chSliderGfx.lineStyle(1.6, THEME.goldDark, 0.95);
      chSliderGfx.strokeRoundedRect(trackX, chTrackY - trackH / 2, trackW, trackH, 6);
      const fillW = Math.round(trackW * ratio);
      if (fillW > 2) {
        chSliderGfx.fillStyle(0x1e7ab8, 1);
        chSliderGfx.fillRoundedRect(trackX, chTrackY - trackH / 2, fillW, trackH, 6);
      }
      for (let i = 0; i <= chMax; i++) {
        const mx = trackX + trackW * (i / chMax);
        chSliderGfx.fillStyle(clamped >= i ? THEME.goldBright : 0x56615d, 0.95);
        chSliderGfx.fillCircle(mx, chTrackY, 2.8);
      }
      const kx = trackX + trackW * ratio;
      chSliderGfx.fillStyle(0x160d07, 1);
      chSliderGfx.fillCircle(kx, chTrackY, 12);
      chSliderGfx.fillStyle(THEME.goldBright, 1);
      chSliderGfx.fillCircle(kx, chTrackY, 9.5);
      chSliderGfx.fillStyle(0xfff4c9, 0.92);
      chSliderGfx.fillCircle(kx - 1.8, chTrackY - 1.8, 3);

      chBadge.setText(`${clamped} / ${chMax}`);
      chSub.setText(chDescFor(clamped));
    };
    drawChSlider(lastChVal);

    const chSliderHit = scene.add
      .zone(0, chTrackY, trackW + 30, 38)
      .setInteractive({ useHandCursor: true });

    let draggingCh = false;
    const applyChPointer = (pointer: Phaser.Input.Pointer) => {
      const localX = pointer.x - modal.x;
      const ratio = Phaser.Math.Clamp((localX - trackX) / trackW, 0, 1);
      const targetVal = Math.round(ratio * chMax);
      if (targetVal !== lastChVal) {
        lastChVal = targetVal;
        sharedRpgState.setCompletedChaptersUpTo(targetVal);
        this.godModeChanged = true;
        drawChSlider(targetVal);
        this.refreshToggles(settingsCardW);
      }
    };

    chSliderHit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      audioSynth.unlock();
      draggingCh = true;
      applyChPointer(pointer);
    });
    const onMoveCh = (pointer: Phaser.Input.Pointer) => {
      if (!draggingCh || !pointer.isDown || !this.root.active || !modal.active) return;
      applyChPointer(pointer);
    };
    scene.input.on('pointermove', onMoveCh);

    const cleanupListeners = () => {
      scene.input.off('pointermove', onMove);
      scene.input.off('pointermove', onMoveCh);
      scene.input.off('pointerup', onUp);
      scene.input.off('pointerupoutside', onUp);
    };

    // Back / Done button
    const backBtn = scene.add.container(0, h / 2 - 44);
    const bG = scene.add.graphics();
    drawWildweaveButton(bG, 0, 0, 192, 48, 'primary', 14);
    const bT = scene.add
      .text(0, 0, 'BACK', {
        fontFamily: FONT_TITLE,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#fff6da',
        stroke: '#0B1F1A',
        strokeThickness: 4,
        letterSpacing: 2,
      })
      .setOrigin(0.5);
    applyGoldGradient(bT, '#FFF2B2', '#E5A122', '#0B1F1A', 4);
    backBtn.add([bG, bT]);
    backBtn.setSize(192, 48).setInteractive({ useHandCursor: true });
    backBtn.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      cleanupListeners();
      modal.destroy(true);
      this.godModeCard = undefined;
      this.refreshToggles(settingsCardW);
      this.card.setVisible(true);
    });

    modal.add([
      bg,
      heading,
      divTop,
      enableLabel,
      enableSub,
      pillGfx,
      pillText,
      pillHit,
      divMid,
      lvlLabel,
      lvlBadge,
      sliderGfx,
      ...milestoneLabels,
      unlockInfo,
      sliderHit,
      divCh,
      chLabel,
      chBadge,
      chSliderGfx,
      ...chTickLabels,
      chSub,
      chSliderHit,
      backBtn,
    ]);
    this.root.add(modal);

    scene.tweens.add({
      targets: modal,
      scale: 1,
      alpha: 1,
      duration: 180,
      ease: 'Back.easeOut',
    });
  }

  private showCodeEntryDialog(scene: Phaser.Scene, settingsCardW: number): void {
    this.card.setVisible(false);
    this.cleanupCodeDialog();

    const w = 412;
    const h = 278;
    const modal = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.9).setAlpha(0);
    this.codeCard = modal;

    const bg = scene.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.99);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    bg.fillStyle(THEME.bgDeep, 0.94);
    bg.fillRoundedRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 16);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
    bg.lineStyle(1.2, THEME.goldMid, 0.5);
    bg.strokeRoundedRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 18);

    const heading = scene.add
      .text(0, -88, 'ENTER CODE', {
        fontFamily: FONT_TITLE,
        fontSize: '25px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
        letterSpacing: 2,
      })
      .setOrigin(0.5);
    applyGoldGradient(heading, '#FFE082', '#D98A00', '#0B1F1A', 5);

    const sub = scene.add
      .text(0, -50, 'Enter a secret code to unlock testing tools.', {
        fontFamily: FONT_BODY,
        fontSize: '16.5px',
        color: THEME.parchmentMuted,
        align: 'center',
      })
      .setOrigin(0.5);

    // Carved inset frame behind the centered HTML input
    const inputW = 300;
    const inputH = 44;
    const inputFrame = scene.add.graphics();
    inputFrame.fillStyle(0x091612, 1);
    inputFrame.fillRoundedRect(-inputW / 2, -inputH / 2 - 4, inputW, inputH, 11);
    inputFrame.lineStyle(2.2, THEME.goldMid, 0.95);
    inputFrame.strokeRoundedRect(-inputW / 2, -inputH / 2 - 4, inputW, inputH, 11);

    const feedbackTxt = scene.add
      .text(0, 34, '', {
        fontFamily: FONT_BODY,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ff9aa3',
      })
      .setOrigin(0.5);

    // Create matching styled HTML <input> centered directly over the Phaser canvas slot
    const canvas = scene.game.canvas;
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / GAME_WIDTH;
    const scaleY = rect.height / GAME_HEIGHT;

    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Type code...';
    input.autocomplete = 'off';
    input.autocapitalize = 'none';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'Secret code');
    Object.assign(input.style, {
      position: 'fixed',
      left: `${rect.left + rect.width / 2}px`,
      top: `${rect.top + (GAME_HEIGHT / 2 - 4) * scaleY}px`,
      transform: 'translate(-50%, -50%)',
      width: `${Math.round((inputW - 8) * scaleX)}px`,
      height: `${Math.round((inputH - 6) * scaleY)}px`,
      background: '#0b1b16',
      color: '#ffe8a3',
      border: '2px solid #f4c753',
      borderRadius: `${Math.max(6, Math.round(10 * scaleY))}px`,
      textAlign: 'center',
      fontFamily: '"EB Garamond", Georgia, serif',
      fontSize: `${Math.max(15, Math.round(21 * scaleY))}px`,
      fontWeight: '600',
      letterSpacing: '2px',
      outline: 'none',
      boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.6), 0 0 12px rgba(244,199,83,0.22)',
      zIndex: '9999',
    });
    document.body.appendChild(input);
    this.codeInputEl = input;

    const reposition = () => {
      if (!this.codeInputEl) return;
      const r = canvas.getBoundingClientRect();
      const sx = r.width / GAME_WIDTH;
      const sy = r.height / GAME_HEIGHT;
      this.codeInputEl.style.left = `${r.left + r.width / 2}px`;
      this.codeInputEl.style.top = `${r.top + (GAME_HEIGHT / 2 - 4) * sy}px`;
      this.codeInputEl.style.width = `${Math.round((inputW - 8) * sx)}px`;
      this.codeInputEl.style.height = `${Math.round((inputH - 6) * sy)}px`;
    };
    window.addEventListener('resize', reposition);

    const closeDialog = () => {
      window.removeEventListener('resize', reposition);
      this.cleanupCodeDialog();
      this.card.setVisible(true);
    };

    const submitCode = () => {
      const val = input.value;
      if (sharedRpgState.tryUnlockGodMode(val)) {
        this.godModeChanged = true;
        audioSynth.playSpell('light');
        closeDialog();
        this.refreshToggles(settingsCardW);
      } else {
        audioSynth.playInvalidSwap();
        feedbackTxt.setText('Invalid code. Try again.');
        scene.tweens.add({
          targets: modal,
          x: GAME_WIDTH / 2 + 8,
          duration: 50,
          yoyo: true,
          repeat: 2,
          onComplete: () => {
            modal.setX(GAME_WIDTH / 2);
            reposition();
          },
        });
        input.focus();
      }
    };

    input.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitCode();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        audioSynth.playSelect();
        closeDialog();
      }
    });

    // Cancel button
    const cancelBtn = scene.add.container(-92, 86);
    const cancelG = scene.add.graphics();
    drawWildweaveButton(cancelG, 0, 0, 150, 48, 'wood', 13);
    const cancelT = scene.add
      .text(0, 0, 'CANCEL', {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5);
    applyGoldGradient(cancelT, '#FFE082', '#D98A00', '#0B1F1A', 3);
    cancelBtn.add([cancelG, cancelT]);
    cancelBtn.setSize(150, 48).setInteractive({ useHandCursor: true });
    cancelBtn.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      closeDialog();
    });

    // Submit button
    const okBtn = scene.add.container(92, 86);
    const okG = scene.add.graphics();
    drawWildweaveButton(okG, 0, 0, 162, 48, 'primary', 13);
    const okT = scene.add
      .text(0, 0, 'SUBMIT', {
        fontFamily: FONT_TITLE,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#fff6da',
      })
      .setOrigin(0.5);
    applyGoldGradient(okT, '#FFF2B2', '#E5A122', '#0B1F1A', 4);
    okBtn.add([okG, okT]);
    okBtn.setSize(162, 48).setInteractive({ useHandCursor: true });
    okBtn.on('pointerdown', () => {
      audioSynth.unlock();
      submitCode();
    });

    modal.add([bg, heading, sub, inputFrame, feedbackTxt, cancelBtn, okBtn]);
    this.root.add(modal);

    scene.tweens.add({
      targets: modal,
      scale: 1,
      alpha: 1,
      duration: 180,
      ease: 'Back.easeOut',
      onComplete: () => {
        reposition();
        input.focus();
      },
    });
  }

  private cleanupCodeDialog(): void {
    if (this.codeInputEl) {
      this.codeInputEl.remove();
      this.codeInputEl = undefined;
    }
    if (this.codeCard) {
      this.codeCard.destroy(true);
      this.codeCard = undefined;
    }
  }

  private close(scene: Phaser.Scene): void {
    this.cleanupCodeDialog();
    scene.tweens.add({
      targets: this.root,
      alpha: 0,
      duration: 150,
      onComplete: () => {
        this.root.destroy(true);
        this.onClose?.();
        if (this.godModeChanged && scene.scene.key === 'HomeScene') {
          scene.scene.restart();
        }
      },
    });
  }
}
