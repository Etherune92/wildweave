import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, THEME } from '../config';
import { ELEMENT_META } from '../types';
import {
  HERO_CATALOG,
  RESOURCE_CATALOG,
  WEAPON_CATALOG,
  WEAVER_SKILL_SLOTS,
  sharedRpgState,
} from '../game/RpgState';
import { audioSynth } from '../game/AudioSynth';
import { drawWildweaveButton } from '../ui/WildweaveButton';
import { revealMistOnEnter, runMistTransition, isMistTransitionPending } from '../ui/MistTransition';
import { FONT_BODY, FONT_SUBTITLE, FONT_TITLE, applyGoldGradient } from '../ui/WildweaveText';
import { drawEquipmentIcon } from '../ui/EquipmentArt';

type EquipSlotId =
  | 'cloak'
  | 'charm'
  | 'weapon'
  | 'armor'
  | 'offhand'
  | 'gloves'
  | 'boots'
  | 'ring';

interface EquipSlotDef {
  id: EquipSlotId;
  label: string;
  x: number;
  y: number;
  size: number;
  hint: string;
}

/**
 * Wildweave RuneScape-Style Equipment Screen (9:16 portrait):
 *   1. Top Info Panel: Active Hero portrait, stats, XP progress bar & equipped weapon
 *   2. Center Equipment Paperdoll: 8 linked Wildweave slots (Cloak, Charm, Weapon,
 *      Armor [center of mass], Offhand, Gloves, Boots, Ring) — tapping any slot
 *      opens a selection popup
 *   3. Skills Action Row: Two buttons ("Hero Skills" & "Weapon Skills") opening
 *      split Active / Passive selection popups
 *   4. Borderless Bottom Hero Selector Bar: Large round avatars with names underneath
 *
 * (Previous accordion version backed up at scratch/CharacterScene.accordion.backup.ts)
 */
export class CharacterScene extends Phaser.Scene {
  private infoGroup!: Phaser.GameObjects.Container;
  private paperdollGroup!: Phaser.GameObjects.Container;
  private skillsRowGroup!: Phaser.GameObjects.Container;
  private heroBarGroup!: Phaser.GameObjects.Container;
  private modalOverlay?: Phaser.GameObjects.Container;
  private toastText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'CharacterScene' });
  }

  public create(): void {
    this.modalOverlay = undefined;
    if (!isMistTransitionPending()) {
      this.cameras.main.fadeIn(260, 11, 31, 26);
    }
    audioSynth.setMusicTrack('ambient');

    const bgKey =
      sharedRpgState.chapterIndex === 1 && this.textures.exists('sunlit-canopy-bg')
        ? 'sunlit-canopy-bg'
        : 'forest-bg';
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, bgKey);
    const coverScale = Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height);
    bg.setScale(coverScale);

    const shade = this.add.graphics();
    shade.fillStyle(0x061511, 0.78);
    shade.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    this.createHeader();

    this.infoGroup = this.add.container(0, 0).setDepth(10);
    this.paperdollGroup = this.add.container(0, 0).setDepth(10);
    this.skillsRowGroup = this.add.container(0, 0).setDepth(10);
    this.heroBarGroup = this.add.container(0, 0).setDepth(15);

    this.toastText = this.add
      .text(GAME_WIDTH / 2, 812, '', {
        fontFamily: FONT_BODY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: THEME.goldText,
        backgroundColor: '#132a22',
        padding: { left: 16, right: 16, top: 8, bottom: 8 },
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(60);

    this.rebuildUI();
    revealMistOnEnter(this);
  }

  private createHeader(): void {
    const btnX = 58;
    const btnY = 38;
    const g = this.add.graphics().setDepth(20);
    drawWildweaveButton(g, btnX, btnY, 92, 38, 'wood', 12);

    this.add
      .text(btnX, btnY, '← Home', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '17px',
        fontStyle: 'bold',
        color: THEME.parchment,
      })
      .setOrigin(0.5)
      .setDepth(21);

    const backZone = this.add
      .zone(btnX, btnY, 94, 42)
      .setInteractive({ useHandCursor: true })
      .setDepth(22);
    backZone.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      runMistTransition(this, 'HomeScene');
    });

    if (this.textures.exists('logo-icon')) {
      this.add.image(GAME_WIDTH / 2 - 84, 36, 'logo-icon').setDisplaySize(30, 30).setDepth(20);
    }
    const headerTitle = this.add
      .text(GAME_WIDTH / 2 + 8, 36, 'HERO', {
        fontFamily: FONT_TITLE,
        fontSize: '27px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
        letterSpacing: 3,
      })
      .setOrigin(0.5)
      .setDepth(20);
    applyGoldGradient(headerTitle, '#FFE082', '#D98A00', '#0B1F1A', 5);

    // Top-right Bag button with painted `inventory-bag.png` icon
    const bagX = GAME_WIDTH - 64;
    const bagY = 38;
    const bagW = 108;
    const bg = this.add.graphics().setDepth(20);
    drawWildweaveButton(bg, bagX, bagY, bagW, 38, 'wood', 14);

    if (this.textures.exists('inventory-bag')) {
      const bagIcon = this.add.image(bagX - 31, bagY, 'inventory-bag').setDepth(21);
      bagIcon.setDisplaySize(28, 28);
    } else {
      const pouchGfx = this.add.graphics().setDepth(21);
      this.drawMoneyBagIcon(pouchGfx, bagX - 30, bagY + 1, 0.92);
    }

    const bagCount = sharedRpgState.getTotalBagItemCount();
    this.add
      .text(bagX + 12, bagY, bagCount > 0 ? `Bag (${bagCount})` : 'Bag', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '17px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5)
      .setDepth(21);

    const bagZone = this.add
      .zone(bagX, bagY, bagW + 4, 42)
      .setInteractive({ useHandCursor: true })
      .setDepth(22);
    bagZone.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      this.openBagModal();
    });
  }

  private rebuildUI(): void {
    this.infoGroup.removeAll(true);
    this.paperdollGroup.removeAll(true);
    this.skillsRowGroup.removeAll(true);
    this.heroBarGroup.removeAll(true);

    this.buildTopInfoPanel();
    this.buildEquipmentPaperdoll();
    this.buildSkillsRow();
    this.buildBottomHeroBar();
  }

  // ---------------------------------------------------------------------------
  // 1. TOP INFO PANEL
  // ---------------------------------------------------------------------------

  private buildTopInfoPanel(): void {
    const x = 16;
    const y = 68;
    const w = 508;
    const h = 182;
    const hero = sharedRpgState.getActiveHero();
    const weapon = sharedRpgState.getEquippedWeapon();
    const weaponMeta = ELEMENT_META[weapon.element];
    const xpProg = sharedRpgState.getXpProgress();
    const { maxHp, maxShield } = sharedRpgState.hero;

    const card = this.add.graphics();
    card.fillStyle(THEME.woodDark, 0.96);
    card.fillRoundedRect(x, y, w, h, 18);
    card.fillStyle(THEME.bgDeep, 0.84);
    card.fillRoundedRect(x + 6, y + 6, w - 12, h - 12, 13);
    card.lineStyle(2.8, THEME.goldMid, 1);
    card.strokeRoundedRect(x, y, w, h, 18);
    this.infoGroup.add(card);

    if (this.textures.exists('logo-crest')) {
      this.infoGroup.add(
        this.add.image(x + w - 82, y + h / 2, 'logo-crest').setDisplaySize(150, 150).setAlpha(0.08)
      );
    }

    const pCx = x + 64;
    const pCy = y + h / 2;
    const pSize = 98;
    const pFrame = this.add.graphics();
    pFrame.fillStyle(THEME.woodDark, 1);
    pFrame.fillRoundedRect(pCx - pSize / 2 - 4, pCy - pSize / 2 - 4, pSize + 8, pSize + 8, 18);
    pFrame.lineStyle(3, THEME.goldBright, 1);
    pFrame.strokeRoundedRect(pCx - pSize / 2 - 4, pCy - pSize / 2 - 4, pSize + 8, pSize + 8, 18);
    this.infoGroup.add(pFrame);

    const portrait = this.add.image(pCx, pCy, hero.avatarKey ?? hero.portraitKey).setDisplaySize(pSize, pSize);
    this.tweens.add({
      targets: portrait,
      scaleX: portrait.scaleX * 1.03,
      scaleY: portrait.scaleY * 1.03,
      duration: 2100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.infoGroup.add(portrait);

    const ix = x + 130;
    const nameTxt = this.add.text(ix, y + 14, hero.name, {
      fontFamily: FONT_TITLE,
      fontSize: '24px',
      fontStyle: 'bold',
      color: THEME.goldText,
      stroke: '#0B1F1A',
      strokeThickness: 4,
    });
    applyGoldGradient(nameTxt, '#FFE8A3', '#D98A00', '#0B1F1A', 4);
    this.infoGroup.add(nameTxt);

    this.infoGroup.add(
      this.add.text(ix, y + 44, hero.title, {
        fontFamily: FONT_SUBTITLE,
        fontSize: '19.5px',
        fontStyle: 'bold',
        color: '#8ff5bd',
      })
    );

    const xpY = y + 72;
    const lvW = 68;
    const lvH = 26;
    const lvG = this.add.graphics();
    lvG.fillStyle(0x2c190d, 0.96);
    lvG.fillRoundedRect(ix, xpY, lvW, lvH, 8);
    lvG.lineStyle(1.8, THEME.goldBright, 0.95);
    lvG.strokeRoundedRect(ix, xpY, lvW, lvH, 8);
    this.infoGroup.add(lvG);

    const lvTxt = this.add
      .text(ix + lvW / 2, xpY + lvH / 2, `Lv. ${sharedRpgState.hero.level}`, {
        fontFamily: FONT_TITLE,
        fontSize: '14.5px',
        fontStyle: 'bold',
        color: THEME.goldText,
      })
      .setOrigin(0.5);
    applyGoldGradient(lvTxt, '#FFE082', '#D98A00', '#0B1F1A', 2);
    this.infoGroup.add(lvTxt);

    const barX = ix + lvW + 10;
    const barW = w - (barX - x) - 18;
    const barG = this.add.graphics();
    barG.fillStyle(0x0b1612, 0.98);
    barG.fillRoundedRect(barX, xpY + 2, barW, 22, 8);
    barG.lineStyle(1.5, THEME.goldMid, 0.85);
    barG.strokeRoundedRect(barX, xpY + 2, barW, 22, 8);
    const fillW = Math.max(0, Math.round((barW - 4) * xpProg.ratio));
    if (fillW > 2) {
      barG.fillGradientStyle(0xffe082, 0xffe082, 0xd98a00, 0xd98a00, 1);
      barG.fillRoundedRect(barX + 2, xpY + 4, fillW, 18, 6);
    }
    this.infoGroup.add(barG);

    this.infoGroup.add(
      this.add
        .text(barX + barW / 2, xpY + 13, `${xpProg.currentXp} / ${xpProg.nextLevelXp} XP`, {
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#fff9e6',
          stroke: '#120a04',
          strokeThickness: 2.5,
        })
        .setOrigin(0.5)
    );

    const statsY = y + 104;
    this.infoGroup.add(
      this.add.text(
        ix,
        statsY,
        `HP ${maxHp}  ·  Shield Cap ${maxShield}${weapon.startingShield > 0 ? `  ·  +${weapon.startingShield}` : ''}`,
        {
          fontFamily: FONT_BODY,
          fontSize: '18.5px',
          fontStyle: 'bold',
          color: '#f2f7f4',
        }
      )
    );

    const eqY = y + 132;
    const eqW = w - (ix - x) - 18;
    const eqH = 40;
    const eqG = this.add.graphics();
    eqG.fillStyle(0x133025, 0.94);
    eqG.fillRoundedRect(ix, eqY, eqW, eqH, 10);
    eqG.lineStyle(1.6, weaponMeta.colorNum, 0.9);
    eqG.strokeRoundedRect(ix, eqY, eqW, eqH, 10);
    this.infoGroup.add(eqG);

    const wKey = this.textures.exists(weapon.textureKey) ? weapon.textureKey : weaponMeta.textureKey;
    const wIcon = this.add.image(ix + 20, eqY + eqH / 2, wKey);
    wIcon.setScale(30 / Math.max(1, wIcon.width, wIcon.height));
    this.infoGroup.add(wIcon);

    this.infoGroup.add(
      this.add
        .text(ix + 40, eqY + eqH / 2, `${weapon.name} · ${weapon.statSummary}`, {
          fontFamily: FONT_BODY,
          fontSize: '15.5px',
          fontStyle: 'bold',
          color: THEME.goldText,
        })
        .setOrigin(0, 0.5)
    );
  }

  // ---------------------------------------------------------------------------
  // 2. RUNESCAPE-STYLE WILDWEAVE EQUIPMENT PAPERDOLL (8 LINKED SLOTS)
  // ---------------------------------------------------------------------------

  private buildEquipmentPaperdoll(): void {
    const px = 16;
    const py = 264;
    const pw = 508;
    const ph = 432;

    const panel = this.add.graphics();
    panel.fillStyle(THEME.woodDark, 0.94);
    panel.fillRoundedRect(px, py, pw, ph, 20);
    panel.fillStyle(THEME.bgDeep, 0.8);
    panel.fillRoundedRect(px + 6, py + 6, pw - 12, ph - 12, 15);
    panel.lineStyle(2.5, THEME.goldMid, 1);
    panel.strokeRoundedRect(px, py, pw, ph, 20);
    this.paperdollGroup.add(panel);

    const title = this.add
      .text(GAME_WIDTH / 2, py + 24, 'EQUIPMENT', {
        fontFamily: FONT_TITLE,
        fontSize: '18px',
        fontStyle: 'bold',
        color: THEME.goldText,
        letterSpacing: 3,
      })
      .setOrigin(0.5);
    applyGoldGradient(title, '#FFE082', '#D98A00', '#0B1F1A', 3);
    this.paperdollGroup.add(title);

    this.paperdollGroup.add(
      this.add
        .text(GAME_WIDTH / 2, py + 45, 'Tap any slot to equip or inspect', {
          fontFamily: FONT_BODY,
          fontSize: '14px',
          color: THEME.parchmentMuted,
        })
        .setOrigin(0.5)
    );

    const cx = GAME_WIDTH / 2;
    const row1Y = py + 114;
    const row2Y = py + 236;
    const row3Y = py + 358;

    // Subtle crest filigree watermark behind the cross-linked armor slots
    if (this.textures.exists('logo-crest')) {
      this.paperdollGroup.add(
        this.add.image(cx, row2Y, 'logo-crest').setDisplaySize(290, 290).setAlpha(0.11)
      );
    }

    const slots: EquipSlotDef[] = [
      // Row 1: Cloak (left) + Charm/Necklace (center)
      { id: 'cloak', label: 'Cloak', x: cx - 128, y: row1Y, size: 78, hint: 'Woven forest cloaks & resistance perks.' },
      { id: 'charm', label: 'Charm', x: cx, y: row1Y, size: 78, hint: 'Amulet & necklace talismans for elemental power.' },
      // Row 2: Weapon (left) + Armor center of mass (center) + Offhand (right)
      { id: 'weapon', label: 'Weapon', x: cx - 134, y: row2Y, size: 84, hint: 'Select your active Wildweave weapon.' },
      { id: 'armor', label: 'Armor', x: cx, y: row2Y, size: 96, hint: 'Chest & leg vestments fused into one Weaver robe slot.' },
      { id: 'offhand', label: 'Offhand', x: cx + 134, y: row2Y, size: 84, hint: 'Focus orbs, lanterns, and ward shields.' },
      // Row 3: Gloves (left) + Boots (center) + Ring (right)
      { id: 'gloves', label: 'Gloves', x: cx - 134, y: row3Y, size: 78, hint: 'Handwraps for faster weaves & mana gain.' },
      { id: 'boots', label: 'Boots', x: cx, y: row3Y, size: 78, hint: 'Boots granting speed & opening turn perks.' },
      { id: 'ring', label: 'Ring', x: cx + 134, y: row3Y, size: 78, hint: 'Enchanted signets with passive resonances.' },
    ];

    // Draw RuneScape-inspired dark-wood & burnished-gold connecting bars behind the slots
    const links = this.add.graphics();
    const drawLink = (x1: number, y1: number, x2: number, y2: number) => {
      links.lineStyle(12, 0x160e09, 0.96);
      links.lineBetween(x1, y1, x2, y2);
      links.lineStyle(4, THEME.goldDark, 0.9);
      links.lineBetween(x1, y1, x2, y2);
      links.lineStyle(1.4, THEME.goldBright, 0.55);
      links.lineBetween(x1, y1, x2, y2);
    };

    // Row 1 links (Cloak <-> Charm, Charm <-> Armor)
    drawLink(cx - 128, row1Y, cx, row1Y);
    drawLink(cx, row1Y, cx, row2Y);
    // Row 2 horizontal (Weapon <-> Armor <-> Offhand)
    drawLink(cx - 134, row2Y, cx + 134, row2Y);
    // Vertical side columns down to Row 3 (Weapon <-> Gloves, Armor <-> Boots, Offhand <-> Ring)
    drawLink(cx - 134, row2Y, cx - 134, row3Y);
    drawLink(cx, row2Y, cx, row3Y);
    drawLink(cx + 134, row2Y, cx + 134, row3Y);
    // Row 3 horizontal (Gloves <-> Boots <-> Ring)
    drawLink(cx - 134, row3Y, cx + 134, row3Y);
    this.paperdollGroup.add(links);

    const weapon = sharedRpgState.getEquippedWeapon();
    const weaponMeta = ELEMENT_META[weapon.element];

    for (const slot of slots) {
      const isWeapon = slot.id === 'weapon';
      const s = slot.size;
      const half = s / 2;

      // Subtle glow behind equipped Weapon slot
      if (isWeapon) {
        const glow = this.add
          .image(slot.x, slot.y, 'fx-orb')
          .setScale(2.1)
          .setTint(weaponMeta.colorNum)
          .setAlpha(0.32)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.paperdollGroup.add(glow);
      }

      const box = this.add.graphics();
      // Soft ambient drop shadow
      box.fillStyle(0x040b09, 0.55);
      box.fillRoundedRect(slot.x - half, slot.y - half + 3, s, s, 20);
      // Fluid rounded outer frame
      box.fillGradientStyle(
        isWeapon ? 0x1c4a38 : 0x1a2621,
        isWeapon ? 0x1c4a38 : 0x1a2621,
        isWeapon ? 0x0f2c21 : 0x0e1613,
        isWeapon ? 0x0f2c21 : 0x0e1613,
        0.98
      );
      box.fillRoundedRect(slot.x - half, slot.y - half, s, s, 20);
      // Subtle inner bevel recess
      box.fillStyle(isWeapon ? 0x205741 : 0x1f2d27, 0.42);
      box.fillRoundedRect(slot.x - half + 6, slot.y - half + 6, s - 12, s - 12, 15);
      box.lineStyle(1.4, isWeapon ? 0xfff3c4 : 0x4b6359, isWeapon ? 0.45 : 0.3);
      box.strokeRoundedRect(slot.x - half + 5, slot.y - half + 5, s - 10, s - 10, 15);
      // Burnished-gold outer trim
      box.lineStyle(isWeapon ? 3.2 : 2, isWeapon ? THEME.goldBright : 0xa38547, isWeapon ? 1 : 0.72);
      box.strokeRoundedRect(slot.x - half, slot.y - half, s, s, 20);
      this.paperdollGroup.add(box);

      if (isWeapon) {
        const wKey = this.textures.exists(weapon.textureKey) ? weapon.textureKey : weaponMeta.textureKey;
        const wIcon = this.add.image(slot.x, slot.y, wKey);
        wIcon.setScale((s - 22) / Math.max(1, wIcon.width, wIcon.height));
        this.paperdollGroup.add(wIcon);
      } else {
        const iconGfx = this.add.graphics();
        this.drawSlotSilhouette(iconGfx, slot.id, slot.x, slot.y, s * 0.32);
        this.paperdollGroup.add(iconGfx);
      }

      this.paperdollGroup.add(
        this.add
          .text(slot.x, slot.y + half + 17, slot.label, {
            fontFamily: FONT_SUBTITLE,
            fontSize: '18px',
            fontStyle: 'bold',
            color: isWeapon ? THEME.goldText : THEME.parchmentMuted,
            stroke: '#06110d',
            strokeThickness: 3.5,
          })
          .setOrigin(0.5)
      );

      const hit = this.add
        .zone(slot.x, slot.y, s + 8, s + 18)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        audioSynth.unlock();
        audioSynth.playSelect();
        if (slot.id === 'weapon') {
          this.openWeaponSelectModal();
        } else {
          this.openEmptySlotModal(slot);
        }
      });
      this.paperdollGroup.add(hit);
    }
  }

  private drawSlotSilhouette(
    g: Phaser.GameObjects.Graphics,
    slotId: EquipSlotId,
    cx: number,
    cy: number,
    r: number
  ): void {
    const fill = 0x3b4d44;
    const stroke = 0xc9a86a;
    g.fillStyle(fill, 0.72);
    g.lineStyle(2.2, stroke, 0.65);

    switch (slotId) {
      case 'cloak':
        // Curved flowing mantle with rounded hood & draped scalloped hem
        g.beginPath();
        g.moveTo(cx - r * 0.56, cy - r * 0.72);
        g.lineTo(cx - r * 0.88, cy - r * 0.25);
        g.lineTo(cx - r * 0.96, cy + r * 0.65);
        g.lineTo(cx - r * 0.5, cy + r * 0.92);
        g.lineTo(cx, cy + r * 0.78);
        g.lineTo(cx + r * 0.5, cy + r * 0.92);
        g.lineTo(cx + r * 0.96, cy + r * 0.65);
        g.lineTo(cx + r * 0.88, cy - r * 0.25);
        g.lineTo(cx + r * 0.56, cy - r * 0.72);
        g.closePath();
        g.fillPath();
        g.strokePath();
        g.strokeEllipse(cx, cy - r * 0.66, r * 0.92, r * 0.42);
        break;
      case 'charm':
        g.beginPath();
        g.arc(cx, cy - r * 0.15, r * 0.62, Math.PI * 1.15, Math.PI * 1.85, false);
        g.strokePath();
        g.beginPath();
        g.moveTo(cx - r * 0.48, cy - r * 0.45);
        g.lineTo(cx, cy + r * 0.35);
        g.lineTo(cx + r * 0.48, cy - r * 0.45);
        g.strokePath();
        g.fillCircle(cx, cy + r * 0.5, r * 0.34);
        g.strokeCircle(cx, cy + r * 0.5, r * 0.34);
        break;
      case 'armor':
        // Sculpted curved tunic/cuirass with rounded shoulders, tapered waist & flared hem
        g.beginPath();
        g.moveTo(cx - r * 0.44, cy - r * 0.84);
        g.lineTo(cx - r * 0.9, cy - r * 0.52);
        g.lineTo(cx - r * 1.0, cy - r * 0.08);
        g.lineTo(cx - r * 0.68, cy + r * 0.14);
        g.lineTo(cx - r * 0.5, cy + r * 0.04);
        g.lineTo(cx - r * 0.44, cy + r * 0.34);
        g.lineTo(cx - r * 0.64, cy + r * 0.84);
        g.lineTo(cx, cy + r * 0.94);
        g.lineTo(cx + r * 0.64, cy + r * 0.84);
        g.lineTo(cx + r * 0.44, cy + r * 0.34);
        g.lineTo(cx + r * 0.5, cy + r * 0.04);
        g.lineTo(cx + r * 0.68, cy + r * 0.14);
        g.lineTo(cx + r * 1.0, cy - r * 0.08);
        g.lineTo(cx + r * 0.9, cy - r * 0.52);
        g.lineTo(cx + r * 0.44, cy - r * 0.84);
        g.lineTo(cx, cy - r * 0.56);
        g.closePath();
        g.fillPath();
        g.strokePath();
        break;
      case 'offhand':
        g.beginPath();
        g.moveTo(cx, cy - r * 0.9);
        g.lineTo(cx + r * 0.78, cy - r * 0.48);
        g.lineTo(cx + r * 0.58, cy + r * 0.38);
        g.lineTo(cx, cy + r * 0.92);
        g.lineTo(cx - r * 0.58, cy + r * 0.38);
        g.lineTo(cx - r * 0.78, cy - r * 0.48);
        g.closePath();
        g.fillPath();
        g.strokePath();
        g.lineBetween(cx, cy - r * 0.68, cx, cy + r * 0.68);
        g.lineBetween(cx - r * 0.54, cy - r * 0.08, cx + r * 0.54, cy - r * 0.08);
        break;
      case 'gloves':
        g.fillRoundedRect(cx - r * 0.78, cy - r * 0.25, r * 0.64, r * 1.0, 5);
        g.strokeRoundedRect(cx - r * 0.78, cy - r * 0.25, r * 0.64, r * 1.0, 5);
        g.fillRoundedRect(cx + r * 0.14, cy - r * 0.25, r * 0.64, r * 1.0, 5);
        g.strokeRoundedRect(cx + r * 0.14, cy - r * 0.25, r * 0.64, r * 1.0, 5);
        g.fillRoundedRect(cx - r * 0.85, cy - r * 0.62, r * 0.72, r * 0.45, 5);
        g.strokeRoundedRect(cx - r * 0.85, cy - r * 0.62, r * 0.72, r * 0.45, 5);
        g.fillRoundedRect(cx + r * 0.13, cy - r * 0.62, r * 0.72, r * 0.45, 5);
        g.strokeRoundedRect(cx + r * 0.13, cy - r * 0.62, r * 0.72, r * 0.45, 5);
        break;
      case 'boots':
        g.fillRoundedRect(cx - r * 0.72, cy - r * 0.68, r * 0.44, r * 1.0, 4);
        g.strokeRoundedRect(cx - r * 0.72, cy - r * 0.68, r * 0.44, r * 1.0, 4);
        g.fillRoundedRect(cx - r * 0.82, cy + r * 0.22, r * 0.7, r * 0.48, 6);
        g.strokeRoundedRect(cx - r * 0.82, cy + r * 0.22, r * 0.7, r * 0.48, 6);
        g.fillRoundedRect(cx + r * 0.28, cy - r * 0.68, r * 0.44, r * 1.0, 4);
        g.strokeRoundedRect(cx + r * 0.28, cy - r * 0.68, r * 0.44, r * 1.0, 4);
        g.fillRoundedRect(cx + r * 0.12, cy + r * 0.22, r * 0.7, r * 0.48, 6);
        g.strokeRoundedRect(cx + r * 0.12, cy + r * 0.22, r * 0.7, r * 0.48, 6);
        break;
      case 'ring':
        g.lineStyle(5, stroke, 0.72);
        g.strokeCircle(cx, cy + r * 0.18, r * 0.56);
        g.fillStyle(0x9b5de5, 0.55);
        g.fillCircle(cx, cy - r * 0.42, r * 0.3);
        g.lineStyle(2, stroke, 0.8);
        g.strokeCircle(cx, cy - r * 0.42, r * 0.3);
        break;
      default:
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // 3. PLAYER SKILLS & WEAPON SKILLS BUTTON ROW
  // ---------------------------------------------------------------------------

  private buildSkillsRow(): void {
    const y = 748;
    const w = 246;
    const h = 76;
    const gap = 16;
    const leftX = GAME_WIDTH / 2 - gap / 2 - w / 2;
    const rightX = GAME_WIDTH / 2 + gap / 2 + w / 2;

    const weapon = sharedRpgState.getEquippedWeapon();
    const heroLvl = sharedRpgState.hero.level;
    const weaponSkills = sharedRpgState.getWeaponSkills(weapon.id);
    const unlockedWepCount = weaponSkills.filter((s) => heroLvl >= s.unlockLevel).length;

    // Hero Skills Button
    const hBtn = this.add.container(leftX, y);
    const hG = this.add.graphics();
    drawWildweaveButton(hG, 0, 0, w, h, 'wood', 16);
    const hTitle = this.add
      .text(0, -12, 'PLAYER SKILLS', {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        fontStyle: 'bold',
        color: THEME.goldText,
        letterSpacing: 1.4,
      })
      .setOrigin(0.5);
    applyGoldGradient(hTitle, '#FFE082', '#D98A00', '#0B1F1A', 3);
    const hSub = this.add
      .text(0, 14, '1 Active · 1 Passive (View)', {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: '#a8f0c9',
      })
      .setOrigin(0.5);
    hBtn.add([hG, hTitle, hSub]);
    hBtn.setSize(w, h).setInteractive({ useHandCursor: true });
    hBtn.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      this.openSkillsModal('hero');
    });
    this.skillsRowGroup.add(hBtn);

    // Weapon Skills Button
    const wBtn = this.add.container(rightX, y);
    const wG = this.add.graphics();
    drawWildweaveButton(wG, 0, 0, w, h, 'wood', 16);
    const wTitle = this.add
      .text(0, -12, 'WEAPON SKILLS', {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        fontStyle: 'bold',
        color: THEME.goldText,
        letterSpacing: 1.4,
      })
      .setOrigin(0.5);
    applyGoldGradient(wTitle, '#FFE082', '#D98A00', '#0B1F1A', 3);
    const wSub = this.add
      .text(0, 14, `${unlockedWepCount}/3 · ${weapon.name}`, {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: THEME.parchmentMuted,
      })
      .setOrigin(0.5);
    wBtn.add([wG, wTitle, wSub]);
    wBtn.setSize(w, h).setInteractive({ useHandCursor: true });
    wBtn.on('pointerdown', () => {
      audioSynth.unlock();
      audioSynth.playSelect();
      this.openSkillsModal('weapon');
    });
    this.skillsRowGroup.add(wBtn);
  }

  // ---------------------------------------------------------------------------
  // 4. BORDERLESS BOTTOM HERO SELECTOR BAR (LARGE ROUND AVATARS)
  // ---------------------------------------------------------------------------

  private buildBottomHeroBar(): void {
    const barCenterY = 884;
    const count = HERO_CATALOG.length;
    const sidePad = 30;
    const usableW = GAME_WIDTH - sidePad * 2;
    const stepX = usableW / count;
    const radius = 36;

    const softStrip = this.add.graphics();
    softStrip.fillGradientStyle(0x050f0c, 0x050f0c, 0x050f0c, 0x050f0c, 0, 0, 0.62, 0.62);
    softStrip.fillRect(0, 818, GAME_WIDTH, 142);
    this.heroBarGroup.add(softStrip);

    HERO_CATALOG.forEach((hero, idx) => {
      const cx = sidePad + stepX * (idx + 0.5);
      const cy = barCenterY - 8;
      const isSelected = hero.id === sharedRpgState.activeHeroId;

      if (isSelected) {
        const halo = this.add
          .image(cx, cy, 'fx-orb')
          .setScale(2.1)
          .setTint(0xf4c753)
          .setAlpha(0.5)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({
          targets: halo,
          alpha: { from: 0.34, to: 0.6 },
          scale: { from: 1.95, to: 2.25 },
          duration: 1800,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.heroBarGroup.add(halo);
      }

      this.heroBarGroup.add(this.add.ellipse(cx, cy + radius + 3, 56, 14, 0x020705, 0.58));

      const faceKey = hero.avatarKey ?? hero.portraitKey;
      const face = this.add
        .image(cx, cy, faceKey)
        .setDisplaySize(radius * 2, radius * 2)
        .setAlpha(hero.unlocked ? 1 : 0.38);

      const maskGfx = this.make.graphics({ x: 0, y: 0 }, false);
      maskGfx.fillStyle(0xffffff);
      maskGfx.fillCircle(cx, cy, radius);
      face.setMask(maskGfx.createGeometryMask());
      this.heroBarGroup.add(face);

      const rim = this.add.graphics();
      rim.lineStyle(isSelected ? 3.5 : 1.8, isSelected ? THEME.goldBright : 0x5c7369, isSelected ? 1 : 0.65);
      rim.strokeCircle(cx, cy, radius);
      this.heroBarGroup.add(rim);

      if (!hero.unlocked) {
        const lockBadge = this.add.graphics();
        lockBadge.fillStyle(0x16120e, 0.92);
        lockBadge.fillCircle(cx + radius - 8, cy - radius + 10, 12);
        lockBadge.lineStyle(1.5, THEME.goldMid, 0.85);
        lockBadge.strokeCircle(cx + radius - 8, cy - radius + 10, 12);
        this.heroBarGroup.add(lockBadge);

        this.heroBarGroup.add(
          this.add
            .text(cx + radius - 8, cy - radius + 10, '🔒', { fontSize: '11px' })
            .setOrigin(0.5)
        );
      }

      const shortName = hero.name.replace('The ', '').split(' ')[0];
      const nameTxt = this.add
        .text(cx, cy + radius + 20, shortName, {
          fontFamily: FONT_SUBTITLE,
          fontSize: '18.5px',
          fontStyle: 'bold',
          color: isSelected ? THEME.goldText : hero.unlocked ? THEME.parchment : '#82948c',
          stroke: '#06110d',
          strokeThickness: 3.5,
        })
        .setOrigin(0.5);
      if (isSelected) applyGoldGradient(nameTxt, '#FFE8A3', '#D98A00', '#06110d', 3.5);
      this.heroBarGroup.add(nameTxt);

      const hit = this.add
        .zone(cx, cy + 8, radius * 2 + 16, radius * 2 + 40)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        audioSynth.unlock();
        audioSynth.playSelect();
        if (hero.unlocked) {
          sharedRpgState.selectHero(hero.id);
          this.rebuildUI();
          this.showToast(`${hero.name} selected`);
        } else {
          this.showToast(`${hero.name} — ${hero.unlockHint ?? 'Locked'}`);
        }
      });
      this.heroBarGroup.add(hit);
    });
  }

  // ---------------------------------------------------------------------------
  // 5. POPUP MODALS (WEAPON SELECT, EMPTY SLOT, SPLIT ACTIVE/PASSIVE SKILLS)
  // ---------------------------------------------------------------------------

  private createModalShell(
    titleText: string,
    cardW: number,
    cardH: number
  ): { root: Phaser.GameObjects.Container; card: Phaser.GameObjects.Container; close: () => void } {
    this.modalOverlay?.destroy(true);

    const root = this.add.container(0, 0).setDepth(140);
    this.modalOverlay = root;

    const scrim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x040d0a, 0.78)
      .setInteractive();
    root.add(scrim);

    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScale(0.9).setAlpha(0);
    const bg = this.add.graphics();
    bg.fillStyle(THEME.woodDark, 0.99);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    bg.fillStyle(THEME.bgDeep, 0.94);
    bg.fillRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 16);
    bg.lineStyle(3.5, THEME.goldBright, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    card.add(bg);

    const title = this.add
      .text(0, -cardH / 2 + 38, titleText, {
        fontFamily: FONT_TITLE,
        fontSize: '23px',
        fontStyle: 'bold',
        color: THEME.goldText,
        stroke: '#0B1F1A',
        strokeThickness: 5,
        letterSpacing: 2,
      })
      .setOrigin(0.5);
    applyGoldGradient(title, '#FFE082', '#D98A00', '#0B1F1A', 5);
    card.add(title);

    const div = this.add.graphics();
    div.lineStyle(1.4, THEME.goldMid, 0.5);
    div.lineBetween(-cardW / 2 + 28, -cardH / 2 + 64, cardW / 2 - 28, -cardH / 2 + 64);
    card.add(div);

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

    const closeBtn = this.add.container(0, cardH / 2 - 42);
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

    return { root, card, close };
  }

  private openWeaponSelectModal(): void {
    const cardW = 446;
    const cardH = 486;
    const { card, close } = this.createModalShell('SELECT WEAPON', cardW, cardH);

    const rowW = cardW - 44;
    const rowH = 74;
    const gap = 10;
    const startY = -cardH / 2 + 86;

    WEAPON_CATALOG.forEach((weapon, idx) => {
      const ry = startY + idx * (rowH + gap);
      const unlocked = sharedRpgState.isWeaponUnlocked(weapon.id);
      const equipped = weapon.id === sharedRpgState.equippedWeaponId;
      const meta = ELEMENT_META[weapon.element];

      const g = this.add.graphics();
      if (equipped) {
        g.fillGradientStyle(0x1f5941, 0x1f5941, 0x103325, 0x103325, 0.98);
        g.fillRoundedRect(-rowW / 2, ry, rowW, rowH, 16);
        g.lineStyle(1.2, 0xfff3c4, 0.4);
        g.strokeRoundedRect(-rowW / 2 + 4, ry + 4, rowW - 8, rowH - 8, 12);
        g.lineStyle(3, THEME.goldBright, 1);
        g.strokeRoundedRect(-rowW / 2, ry, rowW, rowH, 16);
      } else if (unlocked) {
        g.fillGradientStyle(0x142c24, 0x142c24, 0x0b1914, 0x0b1914, 0.96);
        g.fillRoundedRect(-rowW / 2, ry, rowW, rowH, 16);
        g.lineStyle(2, meta.colorNum, 0.9);
        g.strokeRoundedRect(-rowW / 2, ry, rowW, rowH, 16);
      } else {
        g.fillStyle(0x0b1512, 0.9);
        g.fillRoundedRect(-rowW / 2, ry, rowW, rowH, 16);
        g.lineStyle(1.4, THEME.goldDark, 0.6);
        g.strokeRoundedRect(-rowW / 2, ry, rowW, rowH, 16);
      }
      card.add(g);

      const iconKey = this.textures.exists(weapon.textureKey) ? weapon.textureKey : meta.textureKey;
      const icon = this.add.image(-rowW / 2 + 38, ry + rowH / 2, iconKey).setAlpha(unlocked ? 1 : 0.36);
      icon.setScale(52 / Math.max(1, icon.width, icon.height));
      card.add(icon);

      card.add(
        this.add.text(-rowW / 2 + 76, ry + 12, weapon.name, {
          fontFamily: FONT_SUBTITLE,
          fontSize: '21px',
          fontStyle: 'bold',
          color: equipped ? THEME.goldText : unlocked ? THEME.parchment : '#7e938a',
        })
      );
      card.add(
        this.add.text(
          -rowW / 2 + 76,
          ry + 40,
          unlocked ? weapon.statSummary : (weapon.unlockHint ?? 'Locked'),
          {
            fontFamily: FONT_BODY,
            fontSize: '15px',
            color: unlocked ? '#cde3d8' : '#7b7867',
          }
        )
      );

      card.add(
        this.add
          .text(rowW / 2 - 14, ry + rowH / 2, equipped ? 'EQUIPPED ✓' : unlocked ? 'EQUIP' : 'LOCKED', {
            fontFamily: FONT_TITLE,
            fontSize: '11.5px',
            fontStyle: 'bold',
            color: equipped ? '#8ff5bd' : unlocked ? THEME.goldText : '#807664',
          })
          .setOrigin(1, 0.5)
      );

      const hit = this.add
        .zone(0, ry + rowH / 2, rowW, rowH)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        audioSynth.unlock();
        if (!unlocked) {
          audioSynth.playInvalidSwap();
          this.showToast(`${weapon.name} — ${weapon.unlockHint ?? 'Locked'}`);
          return;
        }
        sharedRpgState.equipWeapon(weapon.id);
        audioSynth.playElementMove(weapon.element);
        this.rebuildUI();
        close();
        this.showToast(`Equipped ${weapon.name}!`);
      });
      card.add(hit);
    });
  }

  private openEmptySlotModal(slot: EquipSlotDef): void {
    const items =
      slot.id === 'weapon'
        ? []
        : sharedRpgState.getEquipmentForSlot(slot.id);
    const cardW = 486;
    const cardH = Math.max(410, 210 + items.length * 134);
    const { card } = this.createModalShell(`${slot.label.toUpperCase()} SLOT`, cardW, cardH);

    card.add(
      this.add
        .text(0, -cardH / 2 + 86, slot.hint, {
          fontFamily: FONT_BODY,
          fontSize: '18px',
          color: THEME.parchmentMuted,
          align: 'center',
          wordWrap: { width: cardW - 56 },
        })
        .setOrigin(0.5)
    );

    const rowW = cardW - 40;
    const rowH = 118;
    const gap = 14;
    const startY = -cardH / 2 + 122;

    items.forEach((item, idx) => {
      const ry = startY + idx * (rowH + gap);
      const unlocked = sharedRpgState.isEquipmentUnlocked(item.id);

      const g = this.add.graphics();
      g.fillGradientStyle(
        unlocked ? 0x1a4a37 : 0x111f1a,
        unlocked ? 0x1a4a37 : 0x111f1a,
        unlocked ? 0x0f2d21 : 0x0a1310,
        unlocked ? 0x0f2d21 : 0x0a1310,
        0.96
      );
      g.fillRoundedRect(-rowW / 2, ry, rowW, rowH, 16);
      g.lineStyle(unlocked ? 2.4 : 1.6, unlocked ? item.accentColor : THEME.goldDark, unlocked ? 1 : 0.7);
      g.strokeRoundedRect(-rowW / 2, ry, rowW, rowH, 16);
      card.add(g);

      const icX = -rowW / 2 + 44;
      const icY = ry + rowH / 2;
      const sock = this.add.graphics();
      sock.fillStyle(0x091612, 0.96);
      sock.fillCircle(icX, icY, 32);
      sock.lineStyle(2, unlocked ? THEME.goldBright : 0x6b7c74, unlocked ? 0.95 : 0.65);
      sock.strokeCircle(icX, icY, 32);
      card.add(sock);

      const iconG = this.add.graphics().setAlpha(unlocked ? 1 : 0.78);
      drawEquipmentIcon(iconG, icX, icY, item.id, 48);
      card.add(iconG);

      card.add(
        this.add.text(-rowW / 2 + 88, ry + 10, item.name, {
          fontFamily: FONT_SUBTITLE,
          fontSize: '23px',
          fontStyle: 'bold',
          color: unlocked ? THEME.goldText : THEME.parchment,
        })
      );

      card.add(
        this.add.text(-rowW / 2 + 88, ry + 39, `${item.statPreview} · ${item.sourceHint}`, {
          fontFamily: FONT_BODY,
          fontSize: '16.5px',
          fontStyle: 'bold',
          color: unlocked ? '#8ff5bd' : '#e0c689',
        })
      );

      card.add(
        this.add.text(-rowW / 2 + 88, ry + 64, item.lore, {
          fontFamily: FONT_BODY,
          fontSize: '16px',
          color: '#cfe3d9',
          wordWrap: { width: rowW - 110 },
          lineSpacing: 4,
        })
      );

      const badgeTxt = unlocked ? 'EQUIP' : 'LOCKED';
      card.add(
        this.add
          .text(rowW / 2 - 14, ry + 22, badgeTxt, {
            fontFamily: FONT_TITLE,
            fontSize: '14px',
            fontStyle: 'bold',
            color: unlocked ? '#8ff5bd' : '#c9a66b',
          })
          .setOrigin(1, 0.5)
      );

      const hit = this.add
        .zone(0, ry + rowH / 2, rowW, rowH)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        audioSynth.unlock();
        audioSynth.playInvalidSwap();
        this.showToast('Locked — Discover in the Tapestry Archive');
      });
      card.add(hit);
    });
  }

  private openSkillsModal(source: 'hero' | 'weapon'): void {
    const isHero = source === 'hero';
    const weapon = sharedRpgState.getEquippedWeapon();
    const heroLvl = sharedRpgState.hero.level;
    const allSlots = isHero
      ? WEAVER_SKILL_SLOTS.filter((s) => s.source === 'hero')
      : sharedRpgState.getWeaponSkills(weapon.id);

    const actives = allSlots.filter((s) => s.kind === 'active');
    const passives = allSlots.filter((s) => s.kind === 'passive');

    const cardW = 446;
    const cardH = isHero ? 426 : 496;
    const { card } = this.createModalShell(
      isHero ? 'PLAYER SKILLS' : `${weapon.name.toUpperCase()}`,
      cardW,
      cardH
    );

    const rowW = cardW - 44;
    const rowH = 74;
    let curY = -cardH / 2 + 80;

    const renderGroup = (header: string, color: string, list: typeof allSlots) => {
      card.add(
        this.add.text(-rowW / 2 + 4, curY, header, {
          fontFamily: FONT_TITLE,
          fontSize: '13px',
          fontStyle: 'bold',
          color,
          letterSpacing: 1.6,
        })
      );
      curY += 24;

      for (const slot of list) {
        const unlocked = heroLvl >= slot.unlockLevel;
        const meta = ELEMENT_META[slot.element ?? 'light'];

        const g = this.add.graphics();
        g.fillGradientStyle(
          unlocked ? 0x1a4a37 : 0x0e1915,
          unlocked ? 0x1a4a37 : 0x0e1915,
          unlocked ? 0x0f2d21 : 0x09110e,
          unlocked ? 0x0f2d21 : 0x09110e,
          0.96
        );
        g.fillRoundedRect(-rowW / 2, curY, rowW, rowH, 16);
        g.lineStyle(unlocked ? 2.4 : 1.4, unlocked ? meta.colorNum : THEME.goldDark, unlocked ? 1 : 0.6);
        g.strokeRoundedRect(-rowW / 2, curY, rowW, rowH, 16);
        card.add(g);

        card.add(
          this.add
            .image(-rowW / 2 + 32, curY + rowH / 2, meta.textureKey)
            .setDisplaySize(34, 34)
            .setAlpha(unlocked ? 1 : 0.34)
        );
        card.add(
          this.add.text(-rowW / 2 + 60, curY + 12, unlocked ? slot.name : `🔒 ${slot.name}`, {
            fontFamily: FONT_SUBTITLE,
            fontSize: '20.5px',
            fontStyle: 'bold',
            color: unlocked ? THEME.parchment : '#82918b',
          })
        );
        card.add(
          this.add.text(
            -rowW / 2 + 60,
            curY + 40,
            unlocked ? slot.shortDesc : `Unlocks at Lv. ${slot.unlockLevel}`,
            {
              fontFamily: FONT_BODY,
              fontSize: '15.5px',
              color: unlocked ? '#cde3d8' : '#73827c',
            }
          )
        );
        card.add(
          this.add
            .text(rowW / 2 - 14, curY + rowH / 2, unlocked ? 'EQUIPPED' : `LV. ${slot.unlockLevel}`, {
              fontFamily: FONT_TITLE,
              fontSize: '11.5px',
              fontStyle: 'bold',
              color: unlocked ? '#8ff5bd' : '#c9a66b',
            })
            .setOrigin(1, 0.5)
        );

        curY += rowH + 10;
      }
      curY += 10;
    };

    renderGroup('ACTIVE SKILLS', '#8ff5bd', actives);
    renderGroup('PASSIVE SKILLS', '#ffe082', passives);
  }

  /** Cozy Phaser-drawn cinched leather & burnished-gold money bag / pouch icon. */
  private drawMoneyBagIcon(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    scale = 1
  ): void {
    const s = scale;
    // Soft shadow behind pouch
    g.fillStyle(0x050b09, 0.55);
    g.fillEllipse(cx, cy + 10 * s, 20 * s, 6 * s);

    // Ruffled cinched top flap
    g.fillStyle(0x9a6b38, 1);
    g.fillTriangle(cx - 7 * s, cy - 11 * s, cx, cy - 3 * s, cx - 1 * s, cy - 11 * s);
    g.fillTriangle(cx + 7 * s, cy - 11 * s, cx, cy - 3 * s, cx + 1 * s, cy - 11 * s);
    g.fillRoundedRect(cx - 6 * s, cy - 12 * s, 12 * s, 6 * s, 3 * s);
    g.lineStyle(1.4 * s, 0x2a180a, 0.9);
    g.strokeRoundedRect(cx - 6 * s, cy - 12 * s, 12 * s, 6 * s, 3 * s);

    // Rounded pouch body (warm leather brown + subtle tan highlight)
    g.fillStyle(0x7c4f24, 1);
    g.fillEllipse(cx, cy + 3 * s, 20 * s, 18 * s);
    g.fillStyle(0xa8723d, 0.85);
    g.fillEllipse(cx - 2 * s, cy + 1 * s, 13 * s, 12 * s);
    g.lineStyle(1.6 * s, THEME.goldBright, 0.9);
    g.strokeEllipse(cx, cy + 3 * s, 20 * s, 18 * s);

    // Tied gold/rope neck cord + knot
    g.fillStyle(THEME.goldBright, 1);
    g.fillRoundedRect(cx - 6 * s, cy - 6.5 * s, 12 * s, 3.2 * s, 1.5 * s);
    g.fillCircle(cx + 5.5 * s, cy - 5 * s, 2 * s);

    // Tiny embossed gold coin emblem on center of pouch
    g.fillStyle(0xffdf73, 1);
    g.fillCircle(cx, cy + 4 * s, 4.2 * s);
    g.lineStyle(1 * s, 0x6e470c, 0.9);
    g.strokeCircle(cx, cy + 4 * s, 4.2 * s);
  }

  private openBagModal(): void {
    const cardW = 452;
    const cardH = 548;
    const { card } = this.createModalShell('BAG & RESOURCES', cardW, cardH);

    const innerW = cardW - 44;

    // Coins banner at top
    const coinY = -cardH / 2 + 102;
    const coinG = this.add.graphics();
    coinG.fillStyle(0x281a0d, 0.96);
    coinG.fillRoundedRect(-innerW / 2, coinY - 26, innerW, 52, 13);
    coinG.lineStyle(2.2, THEME.goldBright, 0.95);
    coinG.strokeRoundedRect(-innerW / 2, coinY - 26, innerW, 52, 13);
    card.add(coinG);

    if (this.textures.exists('res-coins')) {
      const ci = this.add.image(-innerW / 2 + 32, coinY, 'res-coins');
      ci.setScale(36 / Math.max(1, ci.width, ci.height));
      card.add(ci);
    }
    card.add(
      this.add
        .text(-innerW / 2 + 60, coinY, 'Coins', {
          fontFamily: FONT_SUBTITLE,
          fontSize: '21px',
          fontStyle: 'bold',
          color: THEME.goldText,
        })
        .setOrigin(0, 0.5)
    );
    card.add(
      this.add
        .text(innerW / 2 - 18, coinY, `${sharedRpgState.coins}`, {
          fontFamily: FONT_TITLE,
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#fff2b2',
        })
        .setOrigin(1, 0.5)
    );

    // Consumable slot note (raw materials stack freely with no cap!)
    card.add(
      this.add
        .text(
          0,
          coinY + 42,
          `Battle Consumables: ${sharedRpgState.consumablesEquipped.length} / 2  ·  Materials stack freely`,
          {
            fontFamily: FONT_BODY,
            fontSize: '14px',
            color: THEME.parchmentMuted,
          }
        )
        .setOrigin(0.5)
    );

    // Collected resources list
    const owned = RESOURCE_CATALOG.filter((r) => (sharedRpgState.bag[r.id] ?? 0) > 0);
    const listStartY = coinY + 66;

    if (owned.length === 0) {
      card.add(
        this.add
          .text(
            0,
            listStartY + 110,
            'No items gathered yet.\nClear stages to earn Coins & crafting materials!',
            {
              fontFamily: FONT_BODY,
              fontSize: '18px',
              color: THEME.parchmentMuted,
              align: 'center',
              lineSpacing: 6,
            }
          )
          .setOrigin(0.5)
      );
      return;
    }

    const rowH = 58;
    const gap = 8;
    owned.forEach((res, idx) => {
      const qty = sharedRpgState.bag[res.id] ?? 0;
      const ry = listStartY + idx * (rowH + gap);

      const g = this.add.graphics();
      g.fillStyle(0x0f221c, 0.96);
      g.fillRoundedRect(-innerW / 2, ry, innerW, rowH, 12);
      g.lineStyle(1.8, res.accentColor, 0.85);
      g.strokeRoundedRect(-innerW / 2, ry, innerW, rowH, 12);
      card.add(g);

      if (this.textures.exists(res.textureKey)) {
        const icon = this.add.image(-innerW / 2 + 30, ry + rowH / 2, res.textureKey);
        icon.setScale(40 / Math.max(1, icon.width, icon.height));
        card.add(icon);
      }

      card.add(
        this.add.text(-innerW / 2 + 60, ry + 9, res.name, {
          fontFamily: FONT_SUBTITLE,
          fontSize: '19px',
          fontStyle: 'bold',
          color: THEME.parchment,
        })
      );
      card.add(
        this.add.text(-innerW / 2 + 60, ry + 32, res.description, {
          fontFamily: FONT_BODY,
          fontSize: '12.5px',
          color: '#bcd4c7',
          wordWrap: { width: innerW - 122 },
        })
      );
      card.add(
        this.add
          .text(innerW / 2 - 14, ry + rowH / 2, `×${qty}`, {
            fontFamily: FONT_TITLE,
            fontSize: '19px',
            fontStyle: 'bold',
            color: THEME.goldText,
          })
          .setOrigin(1, 0.5)
      );
    });
  }

  private showToast(msg: string): void {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(msg).setAlpha(1);
    this.tweens.add({
      targets: this.toastText,
      alpha: 0,
      delay: 1450,
      duration: 320,
    });
  }
}
