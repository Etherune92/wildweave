import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, THEME } from '../config';
import { audioSynth } from '../game/AudioSynth';
import { drawWildweaveButton } from './WildweaveButton';
import { FONT_BODY, FONT_TITLE, applyGoldGradient } from './WildweaveText';

export interface ObjectiveHelpInfo {
  title: string;
  shortTip: string;
  iconKeys: string[];
  summary: string;
  tipLine: string;
  accentColor: number;
}

/**
 * Reusable static & context combat modal builders extracted from GameScene.
 */
export function showRoundStartTipCardUI(
  scene: Phaser.Scene,
  info: ObjectiveHelpInfo
): void {
  const cardW = 486;
  const cardH = 68;
  const startY = -76;
  const targetY = 176;

  const tipCard = scene.add
    .container(GAME_WIDTH / 2, startY)
    .setDepth(90)
    .setAlpha(0);

  const bg = scene.add.graphics();
  bg.fillStyle(THEME.woodDark, 0.95);
  bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);
  bg.lineStyle(2.6, info.accentColor, 0.95);
  bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);

  const txt = scene.add
    .text(0, 0, info.shortTip, {
      fontFamily: FONT_TITLE,
      fontSize: '19px',
      fontStyle: 'bold',
      color: '#fff6dc',
      align: 'center',
      wordWrap: { width: cardW - 36 },
    })
    .setOrigin(0.5);

  tipCard.add([bg, txt]);

  let dismissed = false;
  const dismiss = () => {
    if (dismissed || !tipCard.active) return;
    dismissed = true;
    scene.tweens.add({
      targets: tipCard,
      y: startY,
      alpha: 0,
      duration: 280,
      ease: 'Quad.easeIn',
      onComplete: () => tipCard.destroy(),
    });
  };

  const hit = scene.add
    .rectangle(0, 0, cardW, cardH, 0xffffff, 0)
    .setInteractive({ useHandCursor: true });
  hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
    p.event?.stopPropagation();
    dismiss();
  });
  tipCard.add(hit);

  scene.tweens.add({
    targets: tipCard,
    y: targetY,
    alpha: 1,
    duration: 380,
    ease: 'Back.easeOut',
    onComplete: () => {
      scene.time.delayedCall(3100, dismiss);
    },
  });
}

export function openObjectiveHelpModalUI(
  scene: Phaser.Scene,
  info: ObjectiveHelpInfo,
  onClose: () => void
): Phaser.GameObjects.Container {
  const root = scene.add.container(0, 0).setDepth(135);
  const scrim = scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.62)
    .setInteractive({ useHandCursor: true });
  root.add(scrim);

  const cardW = 456;
  const cardH = 312;
  const card = scene.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.9).setAlpha(0);

  const bg = scene.add.graphics();
  bg.fillStyle(THEME.woodDark, 0.98);
  bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);
  bg.lineStyle(3.2, info.accentColor, 1);
  bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);

  const eyebrow = scene.add
    .text(0, -cardH / 2 + 28, 'STAGE GUIDE', {
      fontFamily: FONT_TITLE,
      fontSize: '14.5px',
      fontStyle: 'bold',
      color: '#a8e6ff',
    })
    .setOrigin(0.5);

  const title = scene.add
    .text(0, -cardH / 2 + 60, info.title, {
      fontFamily: FONT_TITLE,
      fontSize: '28px',
      fontStyle: 'bold',
      color: THEME.goldText,
    })
    .setOrigin(0.5);
  applyGoldGradient(title, '#FFE082', '#D98A00', '#0B1F1A', 4);

  const iconRow = scene.add.container(0, -30);
  const validKeys = info.iconKeys.filter((k) => scene.textures.exists(k));
  const iconSpacing = 74;
  const rowStartX = -((validKeys.length - 1) * iconSpacing) / 2;
  validKeys.forEach((key, idx) => {
    const ix = rowStartX + idx * iconSpacing;
    const socket = scene.add.graphics();
    socket.fillStyle(0x0b1c16, 0.95);
    socket.fillRoundedRect(ix - 28, -28, 56, 56, 13);
    socket.lineStyle(2.2, info.accentColor, 0.85);
    socket.strokeRoundedRect(ix - 28, -28, 56, 56, 13);
    const img = scene.add.image(ix, 0, key).setDisplaySize(44, 44);
    iconRow.add([socket, img]);

    if (idx < validKeys.length - 1) {
      const amp = scene.add
        .text(ix + iconSpacing / 2, 0, '+', {
          fontFamily: FONT_TITLE,
          fontSize: '22px',
          fontStyle: 'bold',
          color: THEME.goldText,
        })
        .setOrigin(0.5);
      iconRow.add(amp);
    }
  });

  const summary = scene.add
    .text(0, 32, info.summary, {
      fontFamily: FONT_BODY,
      fontSize: '23px',
      fontStyle: 'bold',
      color: '#fff6dc',
      align: 'center',
      wordWrap: { width: cardW - 52 },
      lineSpacing: 4,
    })
    .setOrigin(0.5);

  const tip = scene.add
    .text(0, 76, info.tipLine, {
      fontFamily: FONT_BODY,
      fontSize: '20.5px',
      color: THEME.parchment,
      align: 'center',
      wordWrap: { width: cardW - 52 },
      lineSpacing: 4,
    })
    .setOrigin(0.5);

  let closed = false;
  const closeModal = () => {
    if (closed) return;
    closed = true;
    audioSynth.playSelect();
    scene.tweens.add({
      targets: root,
      alpha: 0,
      duration: 160,
      onComplete: () => {
        root.destroy(true);
        onClose();
      },
    });
  };

  const btnY = cardH / 2 - 38;
  const btnGfx = scene.add.graphics();
  drawWildweaveButton(btnGfx, 0, btnY, 178, 46, 'primary', 13);
  const btnTxt = scene.add
    .text(0, btnY, 'Got It', {
      fontFamily: FONT_TITLE,
      fontSize: '18.5px',
      fontStyle: 'bold',
      color: THEME.goldText,
    })
    .setOrigin(0.5);
  applyGoldGradient(btnTxt, '#FFE082', '#D98A00', '#0B1F1A', 3);
  const btnHit = scene.add
    .rectangle(0, btnY, 178, 46, 0xffffff, 0)
    .setInteractive({ useHandCursor: true });
  btnHit.on('pointerdown', (p: Phaser.Input.Pointer) => {
    p.event?.stopPropagation();
    closeModal();
  });
  scrim.on('pointerdown', closeModal);

  card.add([bg, eyebrow, title, iconRow, summary, tip, btnGfx, btnTxt, btnHit]);
  root.add(card);

  scene.tweens.add({
    targets: card,
    scale: 1,
    alpha: 1,
    duration: 210,
    ease: 'Back.easeOut',
  });

  return root;
}
