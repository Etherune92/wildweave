import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, THEME } from '../config';
import { ELEMENTS, ELEMENT_META, ElementType } from '../types';
import { SPIRIT_PORTRAITS } from '../game/RpgState';
import { FONT_SUBTITLE } from '../ui/WildweaveText';

/**
 * Loads visual assets from public/assets/, generates high-contrast procedural fallback
 * silhouettes for the 5 Elemental Symbols if any PNG fails to load, creates feathered
 * box-free spirit textures, hero/traveler portraits, and particle/spell FX textures.
 */
export class BootScene extends Phaser.Scene {
  private failedKeys = new Set<string>();

  constructor() {
    super({ key: 'BootScene' });
  }

  public preload(): void {
    this.cameras.main.setBackgroundColor('#0b1f1a');

    const barBg = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 260, 14, THEME.woodDark);
    barBg.setStrokeStyle(2, THEME.goldMid);
    const barFill = this.add.rectangle(GAME_WIDTH / 2 - 126, GAME_HEIGHT / 2, 4, 8, THEME.goldBright);
    barFill.setOrigin(0, 0.5);

    const loadingLabel = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 28, 'Weaving Wildweave: Tapestry of Veyra...', {
        fontFamily: FONT_SUBTITLE,
        fontSize: '20px',
        fontStyle: 'bold',
        color: THEME.parchment,
      })
      .setOrigin(0.5);

    this.load.on('progress', (value: number) => {
      barFill.width = Math.max(4, Math.floor(252 * value));
    });

    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      this.failedKeys.add(file.key);
    });

    this.load.on('complete', () => {
      loadingLabel.destroy();
      barBg.destroy();
      barFill.destroy();
    });

    // Load forest backdrop & Shattered Tapestry comic artwork (graceful fallback if absent)
    this.load.image('forest-bg', 'assets/forest-bg.png');
    this.load.image('sunlit-canopy-bg', 'assets/sunlit-canopy-bg.png');
    this.load.image('shattered-tapestry', 'assets/shattered-tapestry.png');

    // Load official Wildweave brand assets
    this.load.image('logo-wordmark-full', 'assets/wildweave-wordmark-full.png');
    this.load.image('logo-wordmark', 'assets/wildweave-wordmark.png');
    this.load.image('logo-icon', 'assets/wildweave-icon.png');
    this.load.image('logo-crest', 'assets/wildweave-crest.png');

    // Load Home Screen pop-out button icons
    this.load.image('icon-world-map', 'assets/icon-world-map.png');
    this.load.image('icon-hero', 'assets/icon-hero.png');
    this.load.image('icon-sanctuary', 'assets/icon-sanctuary.png');
    this.load.image('icon-portal', 'assets/icon-portal.png');

    // Load painted Hero portraits (Dual Hero Asset Standard: avatarKey + unframed bodyPortraitKey)
    this.load.image('hero-weaver', 'assets/hero-weaver.png');
    this.load.image('hero-weaver-body', 'assets/hero-weaver-body.png');
    this.load.image('hero-traveler', 'assets/hero-traveler.png');

    // Load Chapter 1 & Chapter 2 Overworld Maps, Sanctuary Map & Hero Map Token
    this.load.image('world-map-ch1', 'assets/world-map-ch1.png');
    this.load.image('world-map-ch2', 'assets/world-map-ch2.png');
    this.load.image('sanctuary-map', 'assets/sanctuary-map.png');
    this.load.image('hero-map-token', 'assets/hero-map-token.png');

    // Load Sanctuary activity pin icons & Inventory Bag icon
    this.load.image('sanctuary-fishing', 'assets/sanctuary-fishing.png');
    this.load.image('sanctuary-crafting', 'assets/sanctuary-crafting.png');
    this.load.image('sanctuary-shop', 'assets/sanctuary-shop.png');
    this.load.image('sanctuary-hearthfire', 'assets/sanctuary-hearthfire.png');
    this.load.image('sanctuary-greenhouse', 'assets/sanctuary-greenhouse.png');
    this.load.image('sanctuary-archive', 'assets/sanctuary-archive.png');
    this.load.image('inventory-bag', 'assets/inventory-bag.png');

    // Load equipped Hero Weapon icons
    this.load.image('weapon-ashwood-loom', 'assets/weapon-ashwood-loom.png');
    this.load.image('weapon-dewdrop-spindle', 'assets/weapon-dewdrop-spindle.png');
    this.load.image('weapon-ember-shuttle', 'assets/weapon-ember-shuttle.png');
    this.load.image('weapon-briar-scepter', 'assets/weapon-briar-scepter.png');

    // Load painted 5-panel narrative comic art (Nano Banana)
    this.load.image('panel-1-veyra', 'assets/panel-1-veyra.png');
    this.load.image('panel-2-corrupter', 'assets/panel-2-corrupter.png');
    this.load.image('panel-3-spirits', 'assets/panel-3-spirits.png');
    this.load.image('panel-4-loomhaven', 'assets/panel-4-loomhaven.png');
    this.load.image('panel-5-restore', 'assets/panel-5-restore.png');

    // Load 5 Elemental Symbols (fire, water, earth, spirit, light)
    for (const el of ELEMENTS) {
      const meta = ELEMENT_META[el];
      this.load.image(meta.textureKey, meta.assetPath);
    }

    // Load 3 starter forest spirit portraits
    for (const spirit of SPIRIT_PORTRAITS) {
      this.load.image(spirit.key, spirit.asset);
    }

    // Load painted Sun Glare overlay (briar vines are now Phaser-generated woven brown/purple brambles)
    this.load.image('sun-glare-tile', 'assets/sun-glare-tile.png');

    // Load Chapter 2 Sunlit Canopy Guardians & Boss
    this.load.image('spirit-blinded-wisps', 'assets/blinded-ember-wisps.png');
    this.load.image('spirit-sun-moth', 'assets/sun-moth-herald.png');
    this.load.image('spirit-gilded-stag', 'assets/gilded-bark-stag.png');
    this.load.image('spirit-resonant-gale', 'assets/resonant-gale-wisp.png');
    this.load.image('spirit-lantern-leaf', 'assets/lantern-leaf-guardian.png');
    this.load.image('boss-solstice-roc', 'assets/solstice-roc-boss.png');

    // Load Chapter 3 Frostbound Peaks core assets
    this.load.image('frostbound-peaks-bg', 'assets/frostbound-peaks-bg.png');
    this.load.image('world-map-ch3', 'assets/world-map-ch3.png');
    this.load.image('char-sera-avatar', 'assets/char-sera-avatar.png');
    this.load.image('char-sera-body', 'assets/char-sera-body.png');
    this.load.image('char-kaelen-avatar', 'assets/char-kaelen-avatar.png');
    this.load.image('char-kaelen-body', 'assets/char-kaelen-body.png');
    this.load.image('frost-lock-tile', 'assets/frost-lock-tile.png');
    this.load.image('lantern-tile', 'assets/lantern-tile.png');

    // Load Sanctuary / Stage Reward resource & currency icons
    this.load.image('res-coins', 'assets/res-coins.png');
    this.load.image('res-twilight-wood', 'assets/res-twilight-wood.png');
    this.load.image('res-frayed-silk', 'assets/res-frayed-silk.png');
    this.load.image('res-dewdrop-crystal', 'assets/res-dewdrop-crystal.png');
    this.load.image('res-briar-thorn', 'assets/res-briar-thorn.png');
    this.load.image('res-sunlit-amber', 'assets/res-sunlit-amber.png');
  }

  public create(): void {
    this.ensureFallbackTextures();
    this.generateFeatheredSpiritTextures();
    this.generateCharacterPortraits();
    this.generateEffectTextures();

    // Wait briefly for Google Fonts to finish loading (with safe offline timeout fallback)
    let started = false;
    const proceed = () => {
      if (started) return;
      started = true;
      this.scene.start('HomeScene');
    };

    const timer = this.time.delayedCall(1200, proceed);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        timer.remove();
        proceed();
      }).catch(() => {
        timer.remove();
        proceed();
      });
    } else {
      timer.remove();
      proceed();
    }
  }

  private generateFeatheredSpiritTextures(): void {
    for (const spirit of SPIRIT_PORTRAITS) {
      const freeKey = `${spirit.key}-free`;
      if (this.textures.exists(freeKey)) continue;
      const srcTex = this.textures.get(spirit.key);
      const sourceImg = srcTex?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
      if (!sourceImg) continue;

      const size = 256;
      const canvasTex = this.textures.createCanvas(freeKey, size, size);
      if (!canvasTex) continue;

      const ctx = canvasTex.getContext();
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(sourceImg, 0, 0, size, size);

      ctx.globalCompositeOperation = 'destination-in';
      const grad = ctx.createRadialGradient(
        size * 0.5,
        size * 0.48,
        size * 0.27,
        size * 0.5,
        size * 0.5,
        size * 0.5
      );
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.98)');
      grad.addColorStop(0.84, 'rgba(255, 255, 255, 0.45)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      ctx.globalCompositeOperation = 'source-over';
      canvasTex.refresh();
    }
  }

  /**
   * Ensures `hero-weaver` / `hero-traveler` exist (preferring the loaded Nano Banana PNGs
   * in public/assets/) and generates soft-feathered `-free` versions for seamless overlays.
   */
  private generateCharacterPortraits(): void {
    if (this.failedKeys.has('hero-weaver') || !this.textures.exists('hero-weaver')) {
      this.buildHoodedPortrait('hero-weaver', '#081b15', '#154d3a', '#0c2e22', '#f4c753', '#68f5ad');
    }
    this.createFeatheredCopy('hero-weaver', 'hero-weaver-free');

    // Graceful fallback if separate unframed body portrait isn't present yet
    if (this.failedKeys.has('hero-weaver-body') || !this.textures.exists('hero-weaver-body')) {
      this.createFeatheredCopy('hero-weaver', 'hero-weaver-body');
    }

    if (this.failedKeys.has('hero-traveler') || !this.textures.exists('hero-traveler')) {
      this.buildHoodedPortrait('hero-traveler', '#071726', '#114170', '#092440', '#78c6ff', '#b3e8ff');
    }
    this.createFeatheredCopy('hero-traveler', 'hero-traveler-free');
  }

  private createFeatheredCopy(srcKey: string, dstKey: string): void {
    if (this.textures.exists(dstKey)) return;
    const srcTex = this.textures.get(srcKey);
    const sourceImg = srcTex?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
    if (!sourceImg) return;
    const size = 256;
    const canvasTex = this.textures.createCanvas(dstKey, size, size);
    if (!canvasTex) return;
    const ctx = canvasTex.getContext();
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(sourceImg, 0, 0, size, size);
    ctx.globalCompositeOperation = 'destination-in';
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.48, size * 0.27, size * 0.5, size * 0.5, size * 0.5);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.66, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.86, 'rgba(255, 255, 255, 0.48)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
    canvasTex.refresh();
  }

  private buildHoodedPortrait(
    key: string,
    bgHex: string,
    cloakLightHex: string,
    cloakDarkHex: string,
    trimHex: string,
    eyeHex: string
  ): void {
    const size = 256;
    const canvasTex = this.textures.createCanvas(key, size, size);
    if (!canvasTex) return;
    const ctx = canvasTex.getContext();

    // 1. Deep twilight forest atmosphere backdrop with soft dappled canopy light
    const bgGrad = ctx.createRadialGradient(128, 102, 16, 128, 128, 152);
    bgGrad.addColorStop(0, cloakLightHex);
    bgGrad.addColorStop(0.55, cloakDarkHex);
    bgGrad.addColorStop(1, bgHex);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle soft background foliage silhouettes matching the spirit portraits
    ctx.fillStyle = 'rgba(4, 14, 11, 0.42)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(42, 72, 22, 168);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.quadraticCurveTo(214, 78, 236, 174);
    ctx.lineTo(256, 256);
    ctx.closePath();
    ctx.fill();

    // Ambient warm golden-emerald firefly motes
    const motes = [
      [42, 54, 4.5, trimHex],
      [212, 48, 3.8, eyeHex],
      [204, 148, 3.2, trimHex],
      [48, 166, 3.5, eyeHex],
      [78, 32, 2.5, eyeHex],
      [182, 86, 2.6, trimHex],
    ] as const;
    for (const [mx, my, mr, mc] of motes) {
      const mg = ctx.createRadialGradient(mx, my, 0.5, mx, my, mr * 3.5);
      mg.addColorStop(0, '#fffdf0');
      mg.addColorStop(0.4, mc);
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, mr * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Painterly rim-lit shoulders & layered woven traveling mantle
    const cloakGrad = ctx.createLinearGradient(56, 152, 200, 256);
    cloakGrad.addColorStop(0, cloakLightHex);
    cloakGrad.addColorStop(0.48, cloakDarkHex);
    cloakGrad.addColorStop(1, '#061510');
    ctx.fillStyle = cloakGrad;
    ctx.strokeStyle = '#09120e';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 256);
    ctx.bezierCurveTo(36, 190, 74, 160, 128, 158);
    ctx.bezierCurveTo(182, 160, 220, 190, 234, 256);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft shoulder rim highlight on left & right (matches cozy painted rim lighting)
    ctx.save();
    ctx.strokeStyle = eyeHex;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(46, 214);
    ctx.quadraticCurveTo(72, 168, 108, 163);
    ctx.stroke();
    ctx.strokeStyle = trimHex;
    ctx.beginPath();
    ctx.moveTo(210, 214);
    ctx.quadraticCurveTo(184, 168, 148, 163);
    ctx.stroke();
    ctx.restore();

    // Draped woven scarf & layered fabric folds around shoulders
    const scarfGrad = ctx.createLinearGradient(68, 152, 188, 212);
    scarfGrad.addColorStop(0, '#1f6e52');
    scarfGrad.addColorStop(0.5, cloakLightHex);
    scarfGrad.addColorStop(1, cloakDarkHex);
    ctx.fillStyle = scarfGrad;
    ctx.strokeStyle = '#09120e';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(64, 164);
    ctx.quadraticCurveTo(128, 216, 192, 164);
    ctx.quadraticCurveTo(198, 194, 178, 214);
    ctx.quadraticCurveTo(128, 240, 78, 214);
    ctx.quadraticCurveTo(58, 194, 64, 164);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fine gold embroidered stitching along the woven scarf edge
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 2.8;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(74, 198);
    ctx.quadraticCurveTo(128, 228, 182, 198);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Soft sunlit mossy-green/emerald hood with painterly depth folds
    const hoodGrad = ctx.createRadialGradient(104, 66, 14, 128, 114, 98);
    hoodGrad.addColorStop(0, '#36a87d');
    hoodGrad.addColorStop(0.45, cloakLightHex);
    hoodGrad.addColorStop(0.85, cloakDarkHex);
    hoodGrad.addColorStop(1, '#071712');
    ctx.fillStyle = hoodGrad;
    ctx.strokeStyle = '#09120e';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(128, 24);
    ctx.bezierCurveTo(196, 36, 208, 114, 184, 174);
    ctx.quadraticCurveTo(128, 198, 72, 174);
    ctx.bezierCurveTo(48, 114, 60, 36, 128, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Painterly upper hood rim light arc
    ctx.save();
    ctx.strokeStyle = '#a8ffd6';
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(76, 98);
    ctx.bezierCurveTo(80, 56, 102, 36, 134, 34);
    ctx.stroke();
    ctx.restore();

    // Ornate burnished-gold woven hood trim
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(128, 36);
    ctx.bezierCurveTo(182, 46, 188, 114, 168, 164);
    ctx.quadraticCurveTo(128, 182, 88, 164);
    ctx.bezierCurveTo(68, 114, 74, 46, 128, 36);
    ctx.stroke();

    // Inner hood shadow recess (soft atmospheric gradient instead of flat black oval)
    const faceShadow = ctx.createRadialGradient(128, 116, 10, 128, 116, 56);
    faceShadow.addColorStop(0, '#09241c');
    faceShadow.addColorStop(0.55, '#071713');
    faceShadow.addColorStop(1, '#040a08');
    ctx.fillStyle = faceShadow;
    ctx.beginPath();
    ctx.ellipse(128, 116, 46, 52, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Warm expressive glowing eyes with soft radiant bloom (like the Veyra Spirits!)
    const drawEye = (ex: number, ey: number, tilt: number) => {
      const bloom = ctx.createRadialGradient(ex, ey, 2, ex, ey, 22);
      bloom.addColorStop(0, eyeHex);
      bloom.addColorStop(0.5, 'rgba(104, 245, 173, 0.25)');
      bloom.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(ex, ey, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(tilt);
      ctx.fillStyle = eyeHex;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eafff5';
      ctx.beginPath();
      ctx.ellipse(-1, -1.5, 5.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-3.5, -2.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawEye(108, 116, -0.08);
    drawEye(148, 116, 0.08);

    // 5. Woven diamond Loomhaven emblem clasp at throat with luminous gem core
    const claspY = 186;
    ctx.fillStyle = trimHex;
    ctx.strokeStyle = '#160d07';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, claspY - 19);
    ctx.lineTo(146, claspY);
    ctx.lineTo(128, claspY + 19);
    ctx.lineTo(110, claspY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const gemCore = ctx.createRadialGradient(126, claspY - 2, 1, 128, claspY, 10);
    gemCore.addColorStop(0, '#ffffff');
    gemCore.addColorStop(0.5, eyeHex);
    gemCore.addColorStop(1, cloakLightHex);
    ctx.fillStyle = gemCore;
    ctx.beginPath();
    ctx.arc(128, claspY, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle soft sprout/feather accent pinned beside the hood clasp (unifying with nature-fantasy tone)
    ctx.save();
    ctx.fillStyle = '#19b86c';
    ctx.strokeStyle = '#072b19';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(176, 152);
    ctx.quadraticCurveTo(194, 134, 198, 118);
    ctx.quadraticCurveTo(176, 122, 166, 146);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    canvasTex.refresh();
  }

  private ensureFallbackTextures(): void {
    if (this.failedKeys.has('forest-bg') || !this.textures.exists('forest-bg')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillGradientStyle(0x0b1f1a, 0x0b1f1a, 0x133128, 0x081713, 1);
      g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      g.fillStyle(0x1b4538, 0.35);
      g.fillCircle(GAME_WIDTH * 0.5, 220, 220);
      g.generateTexture('forest-bg', GAME_WIDTH, GAME_HEIGHT);
      g.destroy();
    }

    if (this.failedKeys.has('shattered-tapestry') || !this.textures.exists('shattered-tapestry')) {
      this.createFallbackTapestryTexture();
    }

    if (this.failedKeys.has('world-map-ch1') || !this.textures.exists('world-map-ch1')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillGradientStyle(0x0b1f1a, 0x0b1f1a, 0x133128, 0x081713, 1);
      g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      g.generateTexture('world-map-ch1', GAME_WIDTH, GAME_HEIGHT);
      g.destroy();
    }

    if (this.failedKeys.has('hero-map-token') || !this.textures.exists('hero-map-token')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0xf4c753, 1);
      g.fillCircle(32, 32, 24);
      g.lineStyle(4, 0x160d07, 1);
      g.strokeCircle(32, 32, 24);
      g.generateTexture('hero-map-token', 64, 64);
      g.destroy();
    }

    for (const el of ELEMENTS) {
      const meta = ELEMENT_META[el];
      if (this.failedKeys.has(meta.textureKey) || !this.textures.exists(meta.textureKey)) {
        this.createFallbackElementTexture(el, meta.textureKey);
      }
    }

    const spiritColors: Record<string, number> = {
      'spirit-mossy-dew': 0x0fc26c,
      'spirit-canopy-ember': 0xe62247,
      'spirit-tangled-briar': 0x8a2be2,
    };
    for (const spirit of SPIRIT_PORTRAITS) {
      if (this.failedKeys.has(spirit.key) || !this.textures.exists(spirit.key)) {
        const g = this.make.graphics({ x: 0, y: 0 }, false);
        const accent = spiritColors[spirit.key] ?? 0x0fc26c;
        g.fillStyle(0x0e2922, 1);
        g.fillRect(0, 0, 128, 128);
        g.fillStyle(accent, 0.85);
        g.fillCircle(64, 68, 36);
        g.lineStyle(4, 0x120b07, 1);
        g.strokeCircle(64, 68, 36);
        g.fillStyle(0xfff5d6, 1);
        g.fillCircle(52, 62, 5);
        g.fillCircle(76, 62, 5);
        g.generateTexture(spirit.key, 128, 128);
        g.destroy();
      }
    }
  }

  /**
   * High-contrast procedural fallback for `shattered-tapestry.png`:
   * A vast ancient stone sanctuary chamber holding a colossal translucent tapestry
   * woven from five luminous elemental rivers of light (crimson, cobalt, emerald, violet, gold),
   * frayed and tearing open at the center with drifting glowing threads.
   */
  private createFallbackTapestryTexture(): void {
    const w = 480;
    const h = 216;
    const canvasTex = this.textures.createCanvas('shattered-tapestry', w, h);
    if (!canvasTex) return;
    const ctx = canvasTex.getContext();

    // Deep twilight stone atrium backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#071412');
    bgGrad.addColorStop(0.5, '#0f2922');
    bgGrad.addColorStop(1, '#081512');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Towering ancient stone pillars framing the chamber
    ctx.fillStyle = '#091814';
    ctx.strokeStyle = '#25473d';
    ctx.lineWidth = 2;
    for (const px of [18, 66, w - 98, w - 50]) {
      ctx.fillRect(px, 0, 32, h);
      ctx.strokeRect(px, 0, 32, h);
    }

    // Grand sanctuary arch behind the tapestry
    ctx.strokeStyle = 'rgba(244, 199, 83, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.62, 165, Math.PI, 0, false);
    ctx.stroke();

    // Colossal glowing translucent tapestry curtain
    const curX = w * 0.24;
    const curW = w * 0.52;
    const curGrad = ctx.createLinearGradient(curX, 0, curX + curW, h);
    curGrad.addColorStop(0, 'rgba(18, 115, 245, 0.22)');
    curGrad.addColorStop(0.5, 'rgba(138, 43, 226, 0.28)');
    curGrad.addColorStop(1, 'rgba(15, 194, 108, 0.22)');
    ctx.fillStyle = curGrad;
    ctx.fillRect(curX, 10, curW, h - 18);

    // Five luminous elemental rivers woven vertically through the tapestry
    const rivers = [
      { color: '#e62247', x: curX + curW * 0.14 },
      { color: '#1273f5', x: curX + curW * 0.32 },
      { color: '#0fc26c', x: curX + curW * 0.5 },
      { color: '#8a2be2', x: curX + curW * 0.68 },
      { color: '#f5a607', x: curX + curW * 0.86 },
    ];

    rivers.forEach((r, idx) => {
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';

      // Upper woven river segment
      ctx.beginPath();
      ctx.moveTo(r.x, 8);
      ctx.bezierCurveTo(
        r.x + (idx % 2 === 0 ? -10 : 10),
        h * 0.22,
        r.x + (idx < 2 ? -18 : idx > 2 ? 18 : 0),
        h * 0.34,
        r.x + (idx < 2 ? -24 : idx > 2 ? 24 : 0),
        h * 0.42
      );
      ctx.stroke();

      // Lower frayed segment
      ctx.beginPath();
      ctx.moveTo(r.x + (idx < 2 ? -20 : idx > 2 ? 20 : 0), h * 0.62);
      ctx.bezierCurveTo(
        r.x + (idx % 2 === 0 ? 10 : -10),
        h * 0.78,
        r.x,
        h * 0.9,
        r.x,
        h - 6
      );
      ctx.stroke();
      ctx.restore();
    });

    // Frayed center tear & drifting luminous spark threads
    const riftGrad = ctx.createRadialGradient(w / 2, h * 0.5, 4, w / 2, h * 0.5, 76);
    riftGrad.addColorStop(0, 'rgba(255, 245, 214, 0.92)');
    riftGrad.addColorStop(0.28, 'rgba(199, 133, 255, 0.65)');
    riftGrad.addColorStop(0.65, 'rgba(18, 12, 34, 0.45)');
    riftGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = riftGrad;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.5, 76, 0, Math.PI * 2);
    ctx.fill();

    // Floating luminous embers / broken threads drifting outward
    const emberColors = ['#ffd966', '#ff6b82', '#6cb8ff', '#68f5ad', '#c785ff'];
    for (let i = 0; i < 24; i++) {
      const ang = (Math.PI * 2 * i) / 24 + (i % 3) * 0.14;
      const dist = 28 + (i % 5) * 18;
      const ex = w / 2 + Math.cos(ang) * dist * 1.4;
      const ey = h * 0.5 + Math.sin(ang) * dist * 0.75;
      ctx.fillStyle = emberColors[i % emberColors.length];
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.2 + (i % 3) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Gold horizontal loom bar across the top
    ctx.fillStyle = '#c9932e';
    ctx.fillRect(curX - 14, 4, curW + 28, 10);
    ctx.strokeStyle = '#1d1209';
    ctx.lineWidth = 2;
    ctx.strokeRect(curX - 14, 4, curW + 28, 10);

    canvasTex.refresh();
  }

  private createFallbackElementTexture(el: ElementType, key: string): void {
    const meta = ELEMENT_META[el];
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    const cx = 64;
    const cy = 64;

    g.fillStyle(meta.colorNum, 1);
    g.lineStyle(6, 0x140d0a, 1);

    if (el === 'fire') {
      g.fillTriangle(cx, 14, 106, 98, 22, 98);
      g.strokeTriangle(cx, 14, 106, 98, 22, 98);
    } else if (el === 'water') {
      g.fillCircle(cx, 74, 34);
      g.strokeCircle(cx, 74, 34);
      g.fillTriangle(cx, 16, 36, 64, 92, 64);
    } else if (el === 'earth') {
      g.fillRoundedRect(24, 24, 80, 80, 26);
      g.strokeRoundedRect(24, 24, 80, 80, 26);
    } else if (el === 'spirit') {
      g.fillCircle(cx, cy, 40);
      g.strokeCircle(cx, cy, 40);
      g.fillStyle(0x0b1f1a, 1);
      g.fillCircle(cx + 18, cy - 8, 26);
    } else {
      g.fillCircle(cx, cy, 38);
      g.strokeCircle(cx, cy, 38);
    }

    g.fillStyle(meta.glowNum, 0.7);
    g.fillCircle(cx - 10, cy - 12, 12);
    g.generateTexture(key, 128, 128);
    g.destroy();
  }

  private generateEffectTextures(): void {
    if (!this.textures.exists('fx-orb')) {
      const canvasTex = this.textures.createCanvas('fx-orb', 48, 48);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        const grad = ctx.createRadialGradient(24, 24, 2, 24, 24, 23);
        grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
        grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.85)');
        grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.25)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 48, 48);
        canvasTex.refresh();
      }
    }

    if (!this.textures.exists('fx-spark')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0xffffff, 1);
      g.beginPath();
      g.moveTo(16, 0);
      g.lineTo(20, 12);
      g.lineTo(32, 16);
      g.lineTo(20, 20);
      g.lineTo(16, 32);
      g.lineTo(12, 20);
      g.lineTo(0, 16);
      g.lineTo(12, 12);
      g.closePath();
      g.fillPath();
      g.generateTexture('fx-spark', 32, 32);
      g.destroy();
    }

    if (!this.textures.exists('fx-droplet')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0x6cb8ff, 1);
      g.lineStyle(2, 0x0b3a78, 1);
      g.beginPath();
      g.moveTo(14, 2);
      g.lineTo(24, 18);
      g.arc(14, 18, 10, 0, Math.PI, false);
      g.closePath();
      g.fillPath();
      g.strokePath();
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(11, 17, 3);
      g.generateTexture('fx-droplet', 28, 32);
      g.destroy();
    }

    if (!this.textures.exists('fx-ring')) {
      const canvasTex = this.textures.createCanvas('fx-ring', 96, 96);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        const grad = ctx.createRadialGradient(48, 48, 28, 48, 48, 47);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.2)');
        grad.addColorStop(0.78, 'rgba(255, 255, 255, 0.95)');
        grad.addColorStop(0.92, 'rgba(255, 255, 255, 0.5)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 96, 96);
        canvasTex.refresh();
      }
    }
  }
}
