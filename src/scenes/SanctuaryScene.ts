import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, THEME } from '../config';
import {
  BESTIARY_CATALOG,
  CHAPTERS,
  EQUIPMENT_CATALOG,
  WEAPON_CATALOG,
  sharedRpgState,
} from '../game/RpgState';
import { INTRO_COMIC_SCRIPT } from './IntroComicScene';
import { audioSynth } from '../game/AudioSynth';
import { drawWildweaveButton } from '../ui/WildweaveButton';
import { drawEquipmentIcon } from '../ui/EquipmentArt';
import { revealMistOnEnter, runMistTransition, isMistTransitionPending } from '../ui/MistTransition';
import {
  FONT_BODY,
  FONT_DECORATIVE,
  FONT_SUBTITLE,
  FONT_TITLE,
  applyGoldGradient,
} from '../ui/WildweaveText';

type SanctuaryIconId = 'fishing' | 'crafting' | 'shop' | 'hearthfire' | 'greenhouse' | 'archive';

interface SanctuaryNode {
  id: SanctuaryIconId;
  label: string;
  subtitle: string;
  x: number;
  y: number;
  active: boolean;
  accent: number;
  modalTitle: string;
  modalBody: string[];
}

/**
 * Sanctuary Hub Map (9:16 portrait, unlocks at Chapter 2 / Stage 1-8 clear):
 *   - Uses `sanctuary-map.png` full-screen when present, with a cozy illustrated
 *     twilight forest fallback (lake, crafting town, hearthfire, greenhouse, stone arch).
 *   - 6 Phaser-drawn circular activity sockets with custom vector emblems inside.
 *   - Warm, mellow Peace Scene orchestration (no sharp flutes or harps).
 */
export class SanctuaryScene extends Phaser.Scene {
  private modalOverlay?: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'SanctuaryScene' });
  }

  public create(): void {
    this.modalOverlay = undefined;
    if (!isMistTransitionPending()) {
      this.cameras.main.fadeIn(300, 11, 31, 26);
    }
    audioSynth.setMusicTrack('ambient');

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'sanctuary-map');
    const coverScale = Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height);
    bg.setScale(coverScale);

    this.spawnFireflies(18);
    this.createHeader();
    this.createSanctuaryMapNodes();

    revealMistOnEnter(this);
  }

  private spawnFireflies(count: number): void {
    const tints = [0xffdf73, 0x8ef5c0, 0x7be0ff];
    for (let i = 0; i < count; i++) {
      const x = Phaser.Math.Between(24, GAME_WIDTH - 24);
      const y = Phaser.Math.Between(88, GAME_HEIGHT - 44);
      const orb = this.add
        .image(x, y, 'fx-orb')
        .setScale(Phaser.Math.FloatBetween(0.2, 0.44))
        .setTint(tints[i % tints.length])
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.32)
        .setDepth(3);
      this.tweens.add({
        targets: orb,
        y: y - Phaser.Math.Between(20, 48),
        alpha: { from: 0.16, to: 0.65 },
        duration: Phaser.Math.Between(2600, 4200),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private createHeader(): void {
    // Home button
    const hx = 58;
    const hy = 38;
    const hg = this.add.graphics().setDepth(20);
    drawWildweaveButton(hg, hx, hy, 92, 38, 'wood', 12);
    this.add
      .text(hx, hy, '← Home', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '17px',
        fontStyle: 'bold',
        color: THEME.parchment,
      })
      .setOrigin(0.5)
      .setDepth(21);
    const hZone = this.add
      .zone(hx, hy, 94, 42)
      .setInteractive({ useHandCursor: true })
      .setDepth(22);
    hZone.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      runMistTransition(this, 'HomeScene');
    });

    const title = this.add
      .text(GAME_WIDTH / 2, 42, 'SANCTUARY', {
        fontFamily: FONT_DECORATIVE,
        fontSize: '26px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
        letterSpacing: 2,
      })
      .setOrigin(0.5)
      .setDepth(20);
    applyGoldGradient(title, '#FFE082', '#D98A00', '#0B1F1A', 5);

    this.add
      .text(GAME_WIDTH / 2, 72, 'Loomhaven Refuge', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '17px',
        fontStyle: 'bold',
        color: THEME.parchment,
        stroke: '#06110d',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(20);

    // Coins pill top-right
    const pillW = 94;
    const pillH = 34;
    const px = GAME_WIDTH - pillW / 2 - 14;
    const py = 38;
    const pg = this.add.graphics().setDepth(20);
    pg.fillStyle(THEME.woodDark, 0.96);
    pg.fillRoundedRect(px - pillW / 2, py - pillH / 2, pillW, pillH, 12);
    pg.lineStyle(1.8, THEME.goldBright, 0.95);
    pg.strokeRoundedRect(px - pillW / 2, py - pillH / 2, pillW, pillH, 12);

    if (this.textures.exists('res-coins')) {
      const ci = this.add.image(px - 26, py, 'res-coins').setDepth(21);
      ci.setScale(26 / Math.max(1, ci.width, ci.height));
    }
    this.add
      .text(px + 11, py, `${sharedRpgState.coins}`, {
        fontFamily: FONT_TITLE,
        fontSize: '15.5px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5)
      .setDepth(21);
  }

  private createSanctuaryMapNodes(): void {
    const cx = GAME_WIDTH / 2;

    // Exact (x, y) coordinates are the TIP of each pin's downward-pointing arrow
    // mapped directly onto the matching landmark in `public/assets/sanctuary-map.png`.
    const nodes: SanctuaryNode[] = [
      {
        id: 'archive',
        label: 'Tapestry Archive',
        subtitle: 'Lore & Bestiary',
        x: 338,
        y: 206,
        active: true,
        accent: 0x8a2be2,
        modalTitle: 'TAPESTRY ARCHIVE',
        modalBody: [],
      },
      {
        id: 'crafting',
        label: 'Crafting',
        subtitle: 'Loom & Bench',
        x: 170,
        y: 336,
        active: true,
        accent: 0x0fc26c,
        modalTitle: 'CRAFTING LOOM',
        modalBody: [
          'Spend Coins & gathered resources to craft:',
          '• Weapon variants & Briar Scepter upgrades',
          '• Passive Charm trinkets (+Max HP, +Shield)',
          '• One-time Battle Poultices (heal / shield)',
        ],
      },
      {
        id: 'shop',
        label: 'Shop',
        subtitle: 'Merchant',
        x: 422,
        y: 344,
        active: true,
        accent: 0xf4c753,
        modalTitle: 'TRAVELING MERCHANT',
        modalBody: [
          'Trade surplus Coins with the roaming Weaver:',
          '• Missing crafting materials & silk spools',
          '• Rare elemental charms & curios',
          '• Seasonal Chapter 2 sunlit resin wares',
        ],
      },
      {
        id: 'hearthfire',
        label: 'Hearthfire',
        subtitle: 'Coming Soon',
        x: 130,
        y: 576,
        active: false,
        accent: 0xe62247,
        modalTitle: 'HEARTHFIRE',
        modalBody: [
          'Rest by the warm sanctuary flames for cozy passive',
          'expedition buffs and gentle recovery bonuses.',
        ],
      },
      {
        id: 'greenhouse',
        label: 'Greenhouse',
        subtitle: 'Coming Soon',
        x: 424,
        y: 538,
        active: false,
        accent: 0x0fc26c,
        modalTitle: 'HERBAL GREENHOUSE',
        modalBody: [
          'Tend rare elemental herbs over time to brew',
          'stronger healing & shield poultices.',
        ],
      },
      {
        id: 'fishing',
        label: 'Fishing',
        subtitle: 'Twilight Pond',
        x: 281,
        y: 758,
        active: true,
        accent: 0x1273f5,
        modalTitle: 'TWILIGHT POND FISHING',
        modalBody: [
          'Cast a woven lure of light into the elemental ripples:',
          '• Ember-Scale Minnow (Fire) & Dewdrop Koi (Water)',
          '• Mossback Loach (Earth) & Lanternfish (Spirit)',
          '• Sunken Frayed Silk & Amber Shards',
        ],
      },
    ];

    nodes.forEach((n, idx) => {
      const r = n.id === 'fishing' ? 38 : 34;
      const pointerH = 15;
      // Container rests so its downward arrow tip sits right at (n.x, n.y)!
      const pinBaseY = n.y - pointerH - r;
      const container = this.add.container(n.x, pinBaseY).setDepth(10 + idx);

      // Subtle anchor ripple/dot right on the landmark beneath the bobbing arrow
      const anchorDot = this.add
        .ellipse(n.x, n.y, 18, 7, 0x040c09, 0.55)
        .setDepth(9);
      this.tweens.add({
        targets: anchorDot,
        scaleX: { from: 1.0, to: 0.72 },
        alpha: { from: 0.62, to: 0.34 },
        duration: 1850 + idx * 90,
        delay: idx * 210,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      // Soft pulsing glow halo around active pins
      if (n.active) {
        const halo = this.add
          .image(0, 0, 'fx-orb')
          .setScale(n.id === 'fishing' ? 2.45 : 2.15)
          .setTint(n.accent)
          .setAlpha(0.36)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({
          targets: halo,
          alpha: { from: 0.24, to: 0.54 },
          scale: { from: n.id === 'fishing' ? 2.2 : 1.95, to: n.id === 'fishing' ? 2.65 : 2.35 },
          duration: 2100,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        container.add(halo);
      }

      // Unified circular pin frame + downward-pointing triangle arrow
      const pinGfx = this.add.graphics();
      const rimColor = n.active ? THEME.goldBright : 0xc9a86a;
      const fillColor = n.active ? 0x0b1f1a : 0x101c18;
      const rimW = n.active ? 3.2 : 2.4;

      // Soft drop shadow behind circle + pointer
      pinGfx.fillStyle(0x040b09, 0.62);
      pinGfx.fillCircle(0, 3, r + 1.5);
      pinGfx.fillTriangle(-11, r - 4, 11, r - 4, 0, r + pointerH + 2);

      // Circle body
      pinGfx.fillStyle(fillColor, 0.96);
      pinGfx.fillCircle(0, 0, r);

      // Downward-pointing pointer arrow welded to the bottom center
      pinGfx.fillStyle(fillColor, 0.96);
      pinGfx.fillTriangle(-11, r - 5, 11, r - 5, 0, r + pointerH);

      // Burnished-gold rim on circle & pointer edges
      pinGfx.lineStyle(rimW, rimColor, n.active ? 1 : 0.85);
      pinGfx.strokeCircle(0, 0, r);
      pinGfx.fillStyle(fillColor, 0.96);
      pinGfx.fillTriangle(-9.5, r - 6, 9.5, r - 6, 0, r + pointerH - 2);
      pinGfx.lineStyle(rimW, rimColor, n.active ? 1 : 0.85);
      pinGfx.lineBetween(-10.5, r - 3, 0, r + pointerH);
      pinGfx.lineBetween(10.5, r - 3, 0, r + pointerH);

      // Subtle inner gold ring highlight
      pinGfx.lineStyle(1.2, 0xfff3c4, n.active ? 0.55 : 0.32);
      pinGfx.strokeCircle(0, 0, r - 4);
      container.add(pinGfx);

      // Nano Banana PNG icon cleanly sized inside the circle with slight pop
      const iconKey = `sanctuary-${n.id}`;
      if (this.textures.exists(iconKey)) {
        const art = this.add.image(0, -1, iconKey);
        const iconDim = r * 1.72;
        art.setScale(iconDim / Math.max(1, art.width, art.height));
        if (!n.active) art.setAlpha(0.86);
        container.add(art);
      } else {
        const emblem = this.add.graphics();
        this.drawMarkerEmblem(emblem, n.id, n.active ? 0xffe082 : 0x9aa8a2, n.accent, n.active);
        container.add(emblem);
      }

      // Crisp label pill sitting neatly above the pin circle
      const pillY = -r - 15;
      const labelText = n.active ? n.label : `${n.label} · Soon`;
      const lbl = this.add
        .text(0, pillY, labelText, {
          fontFamily: FONT_TITLE,
          fontSize: n.active ? '12.5px' : '10.5px',
          fontStyle: 'bold',
          color: n.active ? THEME.goldText : '#cbd6d0',
          backgroundColor: 'rgba(11, 31, 26, 0.84)',
          padding: { left: 7, right: 7, top: 3, bottom: 3 },
          stroke: '#06110d',
          strokeThickness: 2,
        })
        .setOrigin(0.5);
      if (n.active) applyGoldGradient(lbl, '#FFE8A3', '#D98A00', '#06110d', 2);
      container.add(lbl);

      // Calm independent vertical sine-wave bobbing animation
      this.tweens.add({
        targets: container,
        y: pinBaseY - 6,
        duration: 1850 + idx * 90,
        delay: idx * 210,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      container.setSize(r * 2 + 12, r * 2 + pointerH + 22).setInteractive({ useHandCursor: true });
      container.on('pointerover', () => {
        this.tweens.add({ targets: container, scale: 1.08, duration: 110 });
      });
      container.on('pointerout', () => {
        this.tweens.add({ targets: container, scale: 1, duration: 110 });
      });
      container.on('pointerdown', () => {
        audioSynth.unlock();
        audioSynth.playSelect();
        if (n.id === 'archive') {
          this.openTapestryArchiveModal('equipment');
        } else {
          this.openStationModal(n);
        }
      });
    });

    // Bottom Hero & Bag shortcut
    const bagBtn = this.add.container(cx, 896).setDepth(12);
    const bG = this.add.graphics();
    drawWildweaveButton(bG, 0, 0, 224, 48, 'wood', 15);
    const bT = this.add
      .text(0, 0, `HERO & BAG (${sharedRpgState.getTotalBagItemCount()})`, {
        fontFamily: FONT_TITLE,
        fontSize: '14.5px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5);
    applyGoldGradient(bT, '#FFE082', '#D98A00', '#0B1F1A', 3);
    bagBtn.add([bG, bT]);
    bagBtn.setSize(224, 48).setInteractive({ useHandCursor: true });
    bagBtn.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      runMistTransition(this, 'CharacterScene');
    });
  }

  private drawMarkerEmblem(
    g: Phaser.GameObjects.Graphics,
    id: SanctuaryIconId,
    strokeColor: number,
    accent: number,
    active: boolean
  ): void {
    const a = active ? 1 : 0.72;
    switch (id) {
      case 'fishing':
        // Water ripple rings + glowing hook & lure
        g.lineStyle(2.4, 0x6ce5ff, a * 0.9);
        g.strokeEllipse(0, 12, 34, 11);
        g.lineStyle(1.8, 0xc8f6ff, a * 0.65);
        g.strokeEllipse(0, 12, 20, 6);
        g.lineStyle(2.6, strokeColor, a);
        g.lineBetween(0, -18, 0, 2);
        g.beginPath();
        g.arc(-5, 2, 5, 0, Math.PI, false);
        g.strokePath();
        g.fillStyle(0xffe082, a);
        g.fillCircle(0, -18, 4);
        break;
      case 'crafting':
        // Stylized anvil / loom shuttle silhouette
        g.fillStyle(strokeColor, a * 0.92);
        g.fillRoundedRect(-16, -6, 32, 9, 4);
        g.fillTriangle(-18, -6, -12, -12, -6, -6);
        g.fillTriangle(6, -6, 12, -12, 18, -6);
        g.fillRect(-8, 3, 16, 8);
        g.fillRoundedRect(-14, 10, 28, 6, 3);
        g.fillStyle(accent, a);
        g.fillCircle(0, -2, 3.5);
        break;
      case 'shop':
        // Coin pouch emblem with golden coin
        g.fillStyle(0xd99a2b, a * 0.9);
        g.fillCircle(0, 4, 13);
        g.lineStyle(2.4, 0xfff3c4, a);
        g.strokeCircle(0, 4, 13);
        g.fillStyle(0xb07616, a);
        g.fillTriangle(-8, -7, 0, -16, 8, -7);
        g.lineStyle(2, 0x3b2407, a);
        g.lineBetween(-7, -5, 7, -5);
        g.fillStyle(0xfff6da, a);
        g.fillCircle(0, 5, 4.5);
        break;
      case 'hearthfire':
        // Warm layered flame emblem
        g.fillStyle(0xe63946, a * 0.85);
        g.fillTriangle(-12, 12, 0, -16, 12, 12);
        g.fillCircle(0, 8, 10);
        g.fillStyle(0xffc95e, a);
        g.fillTriangle(-6, 12, 0, -5, 6, 12);
        g.fillCircle(0, 9, 5.5);
        break;
      case 'greenhouse':
        // Sprouting leaf emblem
        g.lineStyle(2.6, 0x6ef2a8, a);
        g.lineBetween(0, 14, 0, -6);
        g.fillStyle(0x0fc26c, a * 0.9);
        g.fillEllipse(-9, -4, 16, 9);
        g.fillEllipse(9, -8, 16, 9);
        break;
      case 'archive':
        // Woven diamond / scroll emblem
        g.lineStyle(2.4, 0xc77dff, a);
        g.beginPath();
        g.moveTo(0, -16);
        g.lineTo(14, 0);
        g.lineTo(0, 16);
        g.lineTo(-14, 0);
        g.closePath();
        g.strokePath();
        g.fillStyle(0xffe082, a * 0.85);
        g.fillCircle(0, 0, 4.5);
        break;
    }
  }

  private drawArchiveTabIcon(
    g: Phaser.GameObjects.Graphics,
    tab: 'bestiary' | 'equipment' | 'lore',
    cx: number,
    cy: number,
    active: boolean
  ): void {
    const outline = 0x0b1f1a;
    const gold = active ? 0xffe082 : 0xa38547;
    const a = active ? 1 : 0.72;

    if (tab === 'bestiary') {
      // Stylized fantasy beast paw / horned creature crest
      g.fillStyle(active ? 0x8a2be2 : 0x4d3d5e, a);
      g.lineStyle(2.4, outline, 1);
      g.fillCircle(cx, cy + 4, 10.5);
      g.strokeCircle(cx, cy + 4, 10.5);
      // 3 fierce claw pads / glowing horns
      const pads = [
        { x: cx - 10, y: cy - 7, r: 4.5 },
        { x: cx, y: cy - 11, r: 5 },
        { x: cx + 10, y: cy - 7, r: 4.5 },
      ];
      for (const p of pads) {
        g.fillStyle(active ? 0x0fc26c : 0x3b6e56, a);
        g.fillCircle(p.x, p.y, p.r);
        g.strokeCircle(p.x, p.y, p.r);
      }
      g.lineStyle(1.6, gold, a);
      g.strokeCircle(cx, cy + 4, 10.5);
      g.fillStyle(0xffe082, a);
      g.fillCircle(cx - 3.5, cy + 3, 2);
      g.fillCircle(cx + 3.5, cy + 3, 2);
    } else if (tab === 'equipment') {
      // Gleaming shield & sword emblem
      g.lineStyle(3.2, outline, 1);
      g.lineBetween(cx - 12, cy + 12, cx + 12, cy - 12);
      g.lineStyle(2.2, 0xd8e2dc, a);
      g.lineBetween(cx - 12, cy + 12, cx + 12, cy - 12);
      g.lineStyle(2.8, gold, a);
      g.lineBetween(cx - 11, cy + 5, cx - 5, cy + 11);

      g.fillStyle(active ? 0x1b5941 : 0x1f362d, a);
      g.lineStyle(2.6, outline, 1);
      g.beginPath();
      g.moveTo(cx, cy - 13);
      g.lineTo(cx + 12, cy - 7);
      g.lineTo(cx + 9, cy + 6);
      g.lineTo(cx, cy + 14);
      g.lineTo(cx - 9, cy + 6);
      g.lineTo(cx - 12, cy - 7);
      g.closePath();
      g.fillPath();
      g.strokePath();
      g.lineStyle(1.8, gold, a);
      g.strokePath();
      g.fillStyle(gold, a);
      g.fillCircle(cx, cy, 3.2);
    } else {
      // Unfurled parchment scroll with golden ribbon seal
      g.fillStyle(active ? 0xf2dfb3 : 0x8f8267, a);
      g.lineStyle(2.4, outline, 1);
      g.fillRoundedRect(cx - 11, cy - 12, 22, 24, 4);
      g.strokeRoundedRect(cx - 11, cy - 12, 22, 24, 4);
      g.fillStyle(active ? 0xc9932e : 0x6b5629, a);
      g.fillRoundedRect(cx - 14, cy - 14, 28, 6, 3);
      g.strokeRoundedRect(cx - 14, cy - 14, 28, 6, 3);
      g.fillRoundedRect(cx - 14, cy + 8, 28, 6, 3);
      g.strokeRoundedRect(cx - 14, cy + 8, 28, 6, 3);
      g.lineStyle(1.8, 0x5c3c1e, a * 0.9);
      g.lineBetween(cx - 6, cy - 4, cx + 6, cy - 4);
      g.lineBetween(cx - 6, cy + 1, cx + 4, cy + 1);
      g.fillStyle(0xe62247, a);
      g.fillCircle(cx + 6, cy + 4, 3.2);
    }
  }

  /**
   * LIVING TAPESTRY ARCHIVE CONTRACT:
   * Bestiary, Equipment, and Lore are ALL single-sourced from shared registries:
   *   - Bestiary  <- BESTIARY_CATALOG (RpgState.ts / GDD Section 6)
   *   - Equipment <- WEAPON_CATALOG + EQUIPMENT_CATALOG (RpgState.ts / EquipmentArt.ts)
   *   - Lore      <- INTRO_COMIC_SCRIPT (IntroComicScene.ts) + CHAPTERS dialogues (RpgState.ts)
   * Any future equipment item, Guardian/beast, or chapter/stage script added to those
   * shared arrays will automatically register and render here with zero extra edits.
   */
  public openTapestryArchiveModal(
    initialTab: 'bestiary' | 'equipment' | 'lore' = 'bestiary'
  ): void {
    this.modalOverlay?.destroy(true);

    const root = this.add.container(0, 0).setDepth(145);
    this.modalOverlay = root;

    const scrim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.86)
      .setInteractive();
    root.add(scrim);

    const cardW = 508;
    const cardH = 892;
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const card = this.add.container(cx, cy).setScale(0.92).setAlpha(0);

    const bg = this.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.99);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 24);
    bg.fillStyle(THEME.bgDeep, 0.96);
    bg.fillRoundedRect(-cardW / 2 + 7, -cardH / 2 + 7, cardW - 14, cardH - 14, 18);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 24);
    card.add(bg);

    const heading = this.add
      .text(0, -cardH / 2 + 36, 'TAPESTRY ARCHIVE', {
        fontFamily: FONT_DECORATIVE,
        fontSize: '26px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
        letterSpacing: 1.5,
      })
      .setOrigin(0.5);
    applyGoldGradient(heading, '#FFE082', '#D98A00', '#0B1F1A', 5);
    card.add(heading);

    // 3 horizontal ICON-ONLY tabs (Bestiary | Equipment | Lore)
    // Always start every accordion section collapsed by default on modal open & tab switch.
    let activeTab: 'bestiary' | 'equipment' | 'lore' = initialTab;
    let expandedSub: string | null = null;

    const tabY = -cardH / 2 + 92;
    const tabW = 148;
    const tabH = 54;
    const tabPositions: Array<{ id: 'bestiary' | 'equipment' | 'lore'; x: number }> = [
      { id: 'bestiary', x: -160 },
      { id: 'equipment', x: 0 },
      { id: 'lore', x: 160 },
    ];

    const tabGfxMap = new Map<string, Phaser.GameObjects.Graphics>();
    const tabIconMap = new Map<string, Phaser.GameObjects.Graphics>();

    for (const tp of tabPositions) {
      const tg = this.add.graphics();
      const ig = this.add.graphics();
      card.add([tg, ig]);
      tabGfxMap.set(tp.id, tg);
      tabIconMap.set(tp.id, ig);
    }

    const drawTabs = () => {
      for (const tp of tabPositions) {
        const selected = activeTab === tp.id;
        const tg = tabGfxMap.get(tp.id)!;
        tg.clear();
        tg.fillStyle(selected ? 0x194734 : 0x131f1b, 0.98);
        tg.fillRoundedRect(tp.x - tabW / 2, tabY - tabH / 2, tabW, tabH, 16);
        tg.lineStyle(selected ? 3 : 1.6, selected ? THEME.goldBright : THEME.goldDark, selected ? 1 : 0.72);
        tg.strokeRoundedRect(tp.x - tabW / 2, tabY - tabH / 2, tabW, tabH, 16);

        const ig = tabIconMap.get(tp.id)!;
        ig.clear();
        this.drawArchiveTabIcon(ig, tp.id, tp.x, tabY, selected);
      }
    };
    drawTabs();

    // Scrollable clipped viewport below the 3 horizontal icon tabs
    const viewTopLocal = -cardH / 2 + 132;
    const viewH = cardH - 216;
    const viewW = cardW - 30;
    const viewMaskGfx = this.make.graphics({ x: 0, y: 0 }, false);
    viewMaskGfx.fillStyle(0xffffff);
    viewMaskGfx.fillRect(cx - viewW / 2, cy + viewTopLocal, viewW, viewH);
    const viewMask = viewMaskGfx.createGeometryMask();

    const scrollContent = this.add.container(0, viewTopLocal);
    scrollContent.setMask(viewMask);

    // Drag zone placed behind scrollContent so accordion header hits always fire cleanly first!
    let dragging = false;
    let dragStartY = 0;
    let startScroll = 0;

    const dragZone = this.add.zone(0, viewTopLocal + viewH / 2, viewW, viewH).setInteractive();
    card.add(dragZone);
    card.add(scrollContent);

    let scrollOffset = 0;
    let maxScroll = 0;

    const applyScroll = (next: number) => {
      scrollOffset = Phaser.Math.Clamp(next, -maxScroll, 0);
      scrollContent.y = viewTopLocal + scrollOffset;
    };

    const addWrappedText = (
      x: number,
      y: number,
      txt: string,
      style: Phaser.Types.GameObjects.Text.TextStyle
    ): Phaser.GameObjects.Text => {
      const obj = this.add.text(x, y, txt, style);
      scrollContent.add(obj);
      return obj;
    };

    const rebuildTabBody = () => {
      scrollContent.removeAll(true);
      scrollOffset = 0;
      scrollContent.y = viewTopLocal;

      const rw = viewW - 8;
      let y = 6;

      const drawSubHeader = (subId: string, title: string, countLabel: string) => {
        const isOpen = expandedSub === subId;
        const hh = 56;
        const g = this.add.graphics();
        g.fillStyle(isOpen ? 0x194734 : 0x132620, 0.98);
        g.fillRoundedRect(-rw / 2, y, rw, hh, 15);
        g.lineStyle(isOpen ? 2.6 : 1.8, isOpen ? THEME.goldBright : THEME.goldMid, isOpen ? 1 : 0.78);
        g.strokeRoundedRect(-rw / 2, y, rw, hh, 15);
        scrollContent.add(g);

        scrollContent.add(
          this.add
            .text(-rw / 2 + 22, y + hh / 2, isOpen ? '▾' : '▸', {
              fontFamily: FONT_TITLE,
              fontSize: '22px',
              fontStyle: 'bold',
              color: THEME.goldText,
            })
            .setOrigin(0.5)
        );

        const hTxt = this.add
          .text(-rw / 2 + 44, y + hh / 2, title, {
            fontFamily: FONT_TITLE,
            fontSize: '18.5px',
            fontStyle: 'bold',
            color: THEME.goldText,
          })
          .setOrigin(0, 0.5);
        if (isOpen) applyGoldGradient(hTxt, '#FFE8A3', '#D98A00', '#0B1F1A', 3);
        scrollContent.add(hTxt);

        scrollContent.add(
          this.add
            .text(rw / 2 - 16, y + hh / 2, countLabel, {
              fontFamily: FONT_TITLE,
              fontSize: '14.5px',
              fontStyle: 'bold',
              color: isOpen ? '#8ff5bd' : THEME.parchmentMuted,
            })
            .setOrigin(1, 0.5)
        );

        const hit = this.add
          .zone(0, y + hh / 2, rw, hh)
          .setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () => {
          audioSynth.playSelect();
          expandedSub = isOpen ? null : subId;
          rebuildTabBody();
        });
        scrollContent.add(hit);

        y += hh + 10;
      };

      // -----------------------------------------------------------------------
      // TAB 1: BESTIARY (Accordions per Chapter)
      // -----------------------------------------------------------------------
      if (activeTab === 'bestiary') {
        const ch1 = BESTIARY_CATALOG.filter((e) => e.chapter === 1);
        const ch2 = BESTIARY_CATALOG.filter((e) => e.chapter === 2);
        const ch3 = BESTIARY_CATALOG.filter((e) => e.chapter === 3);

        const renderBestiaryEntries = (
          list: typeof ch1,
          passiveMode: 'none' | 'refracted' | 'rime'
        ) => {
          if (passiveMode === 'refracted' || passiveMode === 'rime') {
            const isRime = passiveMode === 'rime';
            const passiveText = addWrappedText(
              -rw / 2 + 16,
              y + 34,
              isRime
                ? '20% chance when damaged to chill 2 random tiles into opaque Frost-Lock ice. (+2.5% chance after each attack, up to 30% max.)'
                : '10% chance when damaged to reflect that damage back as an erratic beam of light. (+2.5% per attack, max 20%.)',
              {
                fontFamily: FONT_BODY,
                fontSize: '17.5px',
                color: THEME.parchment,
                wordWrap: { width: rw - 32 },
                lineSpacing: 5,
              }
            );
            const bH = passiveText.height + 46;
            const bG = this.add.graphics();
            bG.fillStyle(isRime ? 0x0b1f2b : 0x2d1e0c, 0.96);
            bG.fillRoundedRect(-rw / 2, y, rw, bH, 14);
            bG.lineStyle(2.2, isRime ? 0xa8e6ff : THEME.goldBright, 0.95);
            bG.strokeRoundedRect(-rw / 2, y, rw, bH, 14);
            scrollContent.add(bG);
            scrollContent.moveTo(passiveText, scrollContent.length - 1);

            addWrappedText(
              -rw / 2 + 16,
              y + 10,
              isRime ? 'PASSIVE · RIME SHEEN' : 'PASSIVE · REFRACTED GLARE',
              {
                fontFamily: FONT_TITLE,
                fontSize: '15px',
                fontStyle: 'bold',
                color: isRime ? '#a8e6ff' : THEME.goldText,
              }
            );
            y += bH + 12;
          }

          for (const entry of list) {
            const descObj = addWrappedText(-rw / 2 + 86, y + 76, entry.description, {
              fontFamily: FONT_BODY,
              fontSize: '17.5px',
              color: '#dbece3',
              wordWrap: { width: rw - 102 },
              lineSpacing: 5,
            });
            let innerBottom = y + 76 + descObj.height + 10;
            let effObj: Phaser.GameObjects.Text | undefined;
            if (entry.boardEffect !== 'None') {
              effObj = addWrappedText(-rw / 2 + 86, innerBottom - 2, `Effect: ${entry.boardEffect}`, {
                fontFamily: FONT_BODY,
                fontSize: '16px',
                fontStyle: 'bold',
                color: '#ffe082',
                wordWrap: { width: rw - 102 },
                lineSpacing: 4,
              });
              innerBottom += effObj.height + 8;
            }

            const rowH = Math.max(122, innerBottom - y + 6);
            const rg = this.add.graphics();
            rg.fillStyle(0x0f201a, 0.96);
            rg.fillRoundedRect(-rw / 2, y, rw, rowH, 15);
            rg.lineStyle(2, entry.accentColor, 0.85);
            rg.strokeRoundedRect(-rw / 2, y, rw, rowH, 15);
            scrollContent.add(rg);
            scrollContent.moveTo(descObj, scrollContent.length - 1);
            if (effObj) scrollContent.moveTo(effObj, scrollContent.length - 1);

            const pX = -rw / 2 + 44;
            const pY = y + 54;
            const ps = this.add.graphics();
            ps.fillStyle(0x081410, 0.96);
            ps.fillCircle(pX, pY, 32);
            ps.lineStyle(2.2, entry.accentColor, 0.95);
            ps.strokeCircle(pX, pY, 32);
            scrollContent.add(ps);

            if (this.textures.exists(entry.portraitKey)) {
              const img = this.add.image(pX, pY, entry.portraitKey);
              img.setScale(56 / Math.max(1, img.width, img.height));
              scrollContent.add(img);
            }

            addWrappedText(-rw / 2 + 86, y + 8, entry.name, {
              fontFamily: FONT_SUBTITLE,
              fontSize: '21px',
              fontStyle: 'bold',
              color: THEME.goldText,
              wordWrap: { width: rw - 100 },
            });
            addWrappedText(-rw / 2 + 86, y + 32, `${entry.stages} · ${entry.cadence} · ${entry.damage} dmg`, {
              fontFamily: FONT_BODY,
              fontSize: '15.5px',
              fontStyle: 'bold',
              color: '#e5cf9a',
              wordWrap: { width: rw - 100 },
            });
            addWrappedText(-rw / 2 + 86, y + 53, `Attack: ${entry.attackName}`, {
              fontFamily: FONT_BODY,
              fontSize: '16px',
              fontStyle: 'bold',
              color: '#8ff5bd',
              wordWrap: { width: rw - 100 },
            });

            y += rowH + 10;
          }
        };

        drawSubHeader('ch1', 'Ch. 1 — Twilight Woods', `${ch1.length}`);
        if (expandedSub === 'ch1') renderBestiaryEntries(ch1, 'none');

        drawSubHeader('ch2', 'Ch. 2 — Sunlit Canopy', `${ch2.length}`);
        if (expandedSub === 'ch2') renderBestiaryEntries(ch2, 'refracted');

        drawSubHeader('ch3', 'Ch. 3 — Frostbound Peaks', `${ch3.length}`);
        if (expandedSub === 'ch3') renderBestiaryEntries(ch3, 'rime');
      }

      // -----------------------------------------------------------------------
      // TAB 2: EQUIPMENT (Accordions per Slot)
      // -----------------------------------------------------------------------
      else if (activeTab === 'equipment') {
        drawSubHeader('weapons', 'Weapons', `${WEAPON_CATALOG.length}`);
        if (expandedSub === 'weapons') {
          for (const wpn of WEAPON_CATALOG) {
            const unlocked = sharedRpgState.isWeaponUnlocked(wpn.id);
            const rowH = 96;
            const rg = this.add.graphics();
            rg.fillStyle(unlocked ? 0x153b2c : 0x0f1d18, 0.96);
            rg.fillRoundedRect(-rw / 2, y, rw, rowH, 15);
            rg.lineStyle(unlocked ? 2.4 : 1.6, unlocked ? THEME.goldBright : THEME.goldDark, 0.9);
            rg.strokeRoundedRect(-rw / 2, y, rw, rowH, 15);
            scrollContent.add(rg);

            if (this.textures.exists(wpn.textureKey)) {
              const ic = this.add.image(-rw / 2 + 40, y + rowH / 2, wpn.textureKey).setAlpha(unlocked ? 1 : 0.45);
              ic.setScale(56 / Math.max(1, ic.width, ic.height));
              scrollContent.add(ic);
            }

            addWrappedText(-rw / 2 + 80, y + 10, wpn.name, {
              fontFamily: FONT_SUBTITLE,
              fontSize: '21.5px',
              fontStyle: 'bold',
              color: unlocked ? THEME.goldText : THEME.parchment,
            });
            addWrappedText(-rw / 2 + 80, y + 38, wpn.statSummary, {
              fontFamily: FONT_BODY,
              fontSize: '16.5px',
              color: '#a8f0c9',
            });
            addWrappedText(-rw / 2 + 80, y + 63, unlocked ? 'Available to equip' : (wpn.unlockHint ?? 'Locked'), {
              fontFamily: FONT_BODY,
              fontSize: '15.5px',
              color: '#c9b485',
            });
            scrollContent.add(
              this.add
                .text(rw / 2 - 14, y + 20, unlocked ? 'UNLOCKED' : 'LOCKED', {
                  fontFamily: FONT_TITLE,
                  fontSize: '14px',
                  fontStyle: 'bold',
                  color: unlocked ? '#8ff5bd' : '#c9a66b',
                })
                .setOrigin(1, 0.5)
            );
            y += rowH + 10;
          }
        }

        const slotOrder: Array<{ id: string; label: string }> = [
          { id: 'cloak', label: 'Cloak' },
          { id: 'charm', label: 'Charm' },
          { id: 'armor', label: 'Armor' },
          { id: 'offhand', label: 'Offhand' },
          { id: 'gloves', label: 'Gloves' },
          { id: 'boots', label: 'Boots' },
          { id: 'ring', label: 'Ring' },
        ];

        for (const sl of slotOrder) {
          const group = EQUIPMENT_CATALOG.filter((e) => e.slot === sl.id);
          drawSubHeader(sl.id, sl.label, `${group.length}`);
          if (expandedSub === sl.id) {
            for (const item of group) {
              const unlocked = sharedRpgState.isEquipmentUnlocked(item.id);
              const loreObj = addWrappedText(-rw / 2 + 84, y + 64, item.lore, {
                fontFamily: FONT_BODY,
                fontSize: '17px',
                color: '#cfe3d9',
                wordWrap: { width: rw - 100 },
                lineSpacing: 5,
              });
              const rowH = Math.max(118, 64 + loreObj.height + 16);
              const rg = this.add.graphics();
              rg.fillStyle(0x0f1f19, 0.96);
              rg.fillRoundedRect(-rw / 2, y, rw, rowH, 15);
              rg.lineStyle(1.8, item.accentColor, 0.8);
              rg.strokeRoundedRect(-rw / 2, y, rw, rowH, 15);
              scrollContent.add(rg);
              scrollContent.moveTo(loreObj, scrollContent.length - 1);

              const sock = this.add.graphics();
              sock.fillStyle(0x081410, 0.98);
              sock.fillCircle(-rw / 2 + 42, y + rowH / 2, 30);
              sock.lineStyle(2, THEME.goldMid, 0.85);
              sock.strokeCircle(-rw / 2 + 42, y + rowH / 2, 30);
              scrollContent.add(sock);

              const icG = this.add.graphics();
              drawEquipmentIcon(icG, -rw / 2 + 42, y + rowH / 2, item.id, 46);
              scrollContent.add(icG);

              addWrappedText(-rw / 2 + 84, y + 10, item.name, {
                fontFamily: FONT_SUBTITLE,
                fontSize: '21px',
                fontStyle: 'bold',
                color: THEME.parchment,
              });
              addWrappedText(-rw / 2 + 84, y + 36, `${item.statPreview} · ${item.sourceHint}`, {
                fontFamily: FONT_BODY,
                fontSize: '16px',
                fontStyle: 'bold',
                color: '#e5cf9a',
              });
              scrollContent.add(
                this.add
                  .text(rw / 2 - 14, y + 20, unlocked ? 'UNLOCKED' : 'LOCKED', {
                    fontFamily: FONT_TITLE,
                    fontSize: '14px',
                    fontStyle: 'bold',
                    color: unlocked ? '#8ff5bd' : '#c9a66b',
                  })
                  .setOrigin(1, 0.5)
              );
              y += rowH + 10;
            }
          }
        }
      }

      // -----------------------------------------------------------------------
      // TAB 3: LORE (Accordions for Intro + each Chapter from CHAPTERS)
      // -----------------------------------------------------------------------
      else {
        const renderLoreBody = (lines: string[], accent: number) => {
          const bodyObj = addWrappedText(-rw / 2 + 16, y + 16, lines.join('\n\n'), {
            fontFamily: FONT_BODY,
            fontSize: '18.5px',
            color: THEME.parchment,
            wordWrap: { width: rw - 32 },
            lineSpacing: 6,
          });
          const ch = bodyObj.height + 34;
          const cg = this.add.graphics();
          cg.fillStyle(0x10211b, 0.96);
          cg.fillRoundedRect(-rw / 2, y, rw, ch, 15);
          cg.lineStyle(2, accent, 0.85);
          cg.strokeRoundedRect(-rw / 2, y, rw, ch, 15);
          scrollContent.add(cg);
          scrollContent.moveTo(bodyObj, scrollContent.length - 1);
          y += ch + 12;
        };

        drawSubHeader('intro', 'Intro Narrative', `${INTRO_COMIC_SCRIPT.length} panels`);
        if (expandedSub === 'intro') {
          renderLoreBody(
            INTRO_COMIC_SCRIPT.map((p) => `${p.title}: ${p.caption}`),
            0xf4c753
          );
        }

        for (const ch of CHAPTERS) {
          const subId = `lore-ch-${ch.chapterNumber}`;
          const scriptLines: string[] = [];
          for (const st of ch.stages) {
            if (st.openingDialogue?.length) {
              scriptLines.push(`— Stage ${st.id}: ${st.title} (Opening) —`);
              for (const dl of st.openingDialogue) scriptLines.push(`${dl.speaker}: "${dl.text}"`);
            }
            if (st.narrativeDialogue?.length) {
              scriptLines.push(`— Stage ${st.id}: ${st.title} —`);
              for (const dl of st.narrativeDialogue) scriptLines.push(`${dl.speaker}: "${dl.text}"`);
            }
            if (st.endingDialogue?.length) {
              scriptLines.push(`— Stage ${st.id}: ${st.title} (Ending) —`);
              for (const dl of st.endingDialogue) scriptLines.push(`${dl.speaker}: "${dl.text}"`);
            }
          }
          drawSubHeader(subId, `Ch. ${ch.chapterNumber} — ${ch.name}`, `${scriptLines.length} lines`);
          if (expandedSub === subId && scriptLines.length > 0) {
            renderLoreBody(scriptLines, ch.chapterNumber === 1 ? 0x0fc26c : 0xf5a607);
          }
        }
      }

      maxScroll = Math.max(0, y - viewH + 20);
    };

    rebuildTabBody();

    // Horizontal Icon Tab hit zones
    for (const tp of tabPositions) {
      const hit = this.add.zone(tp.x, tabY, tabW, tabH).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        if (activeTab === tp.id) return;
        audioSynth.playSelect();
        activeTab = tp.id;
        expandedSub = null;
        drawTabs();
        rebuildTabBody();
      });
      card.add(hit);
    }

    // Smooth drag & mouse-wheel scrolling
    dragZone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      dragging = true;
      dragStartY = p.y;
      startScroll = scrollOffset;
    });
    const onMove = (p: Phaser.Input.Pointer) => {
      if (!dragging || !p.isDown || !root.active) return;
      applyScroll(startScroll + (p.y - dragStartY));
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (_p: Phaser.Input.Pointer, _go: unknown[], _dx: number, dy: number) => {
      if (!root.active) return;
      applyScroll(scrollOffset - dy * 0.72);
    };
    this.input.on('pointermove', onMove);
    this.input.on('pointerup', onUp);
    this.input.on('pointerupoutside', onUp);
    this.input.on('wheel', onWheel);

    const close = () => {
      this.input.off('pointermove', onMove);
      this.input.off('pointerup', onUp);
      this.input.off('pointerupoutside', onUp);
      this.input.off('wheel', onWheel);
      this.tweens.add({
        targets: root,
        alpha: 0,
        duration: 150,
        onComplete: () => {
          viewMaskGfx.destroy();
          root.destroy(true);
          if (this.modalOverlay === root) this.modalOverlay = undefined;
        },
      });
    };

    const closeBtn = this.add.container(0, cardH / 2 - 42);
    const cG = this.add.graphics();
    drawWildweaveButton(cG, 0, 0, 204, 50, 'primary', 14);
    const cT = this.add
      .text(0, 0, 'CLOSE', {
        fontFamily: FONT_TITLE,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#fff6da',
        stroke: '#0B1F1A',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    applyGoldGradient(cT, '#FFF2B2', '#E5A122', '#0B1F1A', 4);
    closeBtn.add([cG, cT]);
    closeBtn.setSize(204, 50).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      audioSynth.playSelect();
      close();
    });
    card.add(closeBtn);

    root.add(card);
    this.tweens.add({
      targets: card,
      scale: 1,
      alpha: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });
  }

  private openStationModal(node: SanctuaryNode): void {
    this.modalOverlay?.destroy(true);

    const root = this.add.container(0, 0).setDepth(140);
    this.modalOverlay = root;

    const scrim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.78)
      .setInteractive();
    root.add(scrim);

    const cardW = 424;
    const cardH = 340;
    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.9).setAlpha(0);

    const bg = this.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.99);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    bg.fillStyle(THEME.bgDeep, 0.94);
    bg.fillRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 16);
    bg.lineStyle(3.5, node.active ? THEME.goldBright : THEME.goldMid, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    card.add(bg);

    const heading = this.add
      .text(0, -cardH / 2 + 40, node.modalTitle, {
        fontFamily: FONT_TITLE,
        fontSize: '23px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
        letterSpacing: 2,
      })
      .setOrigin(0.5);
    applyGoldGradient(heading, '#FFE082', '#D98A00', '#0B1F1A', 5);
    card.add(heading);

    const div = this.add.graphics();
    div.lineStyle(1.4, THEME.goldMid, 0.5);
    div.lineBetween(-cardW / 2 + 28, -cardH / 2 + 68, cardW / 2 - 28, -cardH / 2 + 68);
    card.add(div);

    card.add(
      this.add
        .text(0, -10, node.modalBody.join('\n'), {
          fontFamily: FONT_BODY,
          fontSize: '17.5px',
          color: THEME.parchment,
          align: 'center',
          lineSpacing: 8,
          wordWrap: { width: cardW - 56 },
        })
        .setOrigin(0.5)
    );

    card.add(
      this.add
        .text(0, 74, node.active ? 'ACTIVITY COMING SOON' : 'COMING IN A FUTURE UPDATE', {
          fontFamily: FONT_TITLE,
          fontSize: '13px',
          fontStyle: 'bold',
          color: node.active ? '#8ff5bd' : THEME.goldText,
          letterSpacing: 1.4,
        })
        .setOrigin(0.5)
    );

    const close = () => {
      this.tweens.add({
        targets: root,
        alpha: 0,
        duration: 150,
        onComplete: () => {
          root.destroy(true);
          if (this.modalOverlay === root) this.modalOverlay = undefined;
        },
      });
    };

    scrim.on('pointerdown', () => {
      audioSynth.playSelect();
      close();
    });

    const closeBtn = this.add.container(0, cardH / 2 - 44);
    const cG = this.add.graphics();
    drawWildweaveButton(cG, 0, 0, 178, 46, 'primary', 14);
    const cT = this.add
      .text(0, 0, 'CLOSE', {
        fontFamily: FONT_TITLE,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fff6da',
        stroke: '#0B1F1A',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    applyGoldGradient(cT, '#FFF2B2', '#E5A122', '#0B1F1A', 4);
    closeBtn.add([cG, cT]);
    closeBtn.setSize(178, 46).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      audioSynth.playSelect();
      close();
    });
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
}
