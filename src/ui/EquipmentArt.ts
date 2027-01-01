import Phaser from 'phaser';

/**
 * Draws painted cozy-fantasy equipment icons using Phaser Graphics to match
 * the game's PNG asset aesthetic:
 *   - Thick dark-forest outline (#0B1F1A)
 *   - Layered warm/cool shaded fills
 *   - Burnished-gold knotwork/rim accents (#F5A607 / #FFE082)
 *   - Jewel-tone highlights (#E62247, #1273F5, #0FC26C, #8A2BE2)
 */
export function drawEquipmentIcon(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  itemId: string,
  size = 44
): void {
  const s = size / 44; // normalized radius/scale factor
  const outline = 0x0b1f1a;
  const gold = 0xf5a607;
  const goldHi = 0xffe082;

  switch (itemId) {
    // -------------------------------------------------------------------------
    // CLOAKS (realistic curved shoulders, draped hood & flowing scalloped hem)
    // -------------------------------------------------------------------------
    case 'moss-hemmed-mantle': {
      // Flowing outer cape silhouette with curved shoulder slope & gentle hem arc
      g.fillStyle(0x164230, 1);
      g.lineStyle(3 * s, outline, 1);
      g.beginPath();
      g.moveTo(cx - 10 * s, cy - 13 * s);
      g.lineTo(cx - 16 * s, cy - 5 * s);
      g.lineTo(cx - 19 * s, cy + 12 * s);
      g.lineTo(cx - 11 * s, cy + 17 * s);
      g.lineTo(cx, cy + 14.5 * s);
      g.lineTo(cx + 11 * s, cy + 17 * s);
      g.lineTo(cx + 19 * s, cy + 12 * s);
      g.lineTo(cx + 16 * s, cy - 5 * s);
      g.lineTo(cx + 10 * s, cy - 13 * s);
      g.closePath();
      g.fillPath();
      g.strokePath();

      // Draped central fold highlight
      g.fillStyle(0x216347, 0.92);
      g.beginPath();
      g.moveTo(cx - 6 * s, cy - 9 * s);
      g.lineTo(cx - 10 * s, cy + 14 * s);
      g.lineTo(cx, cy + 12 * s);
      g.lineTo(cx + 10 * s, cy + 14 * s);
      g.lineTo(cx + 6 * s, cy - 9 * s);
      g.closePath();
      g.fillPath();

      // Vertical crease shading lines for draped cloth weight
      g.lineStyle(1.6 * s, 0x0c291d, 0.7);
      g.lineBetween(cx - 5 * s, cy - 4 * s, cx - 8 * s, cy + 13 * s);
      g.lineBetween(cx + 5 * s, cy - 4 * s, cx + 8 * s, cy + 13 * s);

      // Curved living-moss lower trim following the scalloped hem
      g.lineStyle(3.6 * s, 0x0fc26c, 1);
      g.beginPath();
      g.moveTo(cx - 17 * s, cy + 11.5 * s);
      g.lineTo(cx - 10.5 * s, cy + 15.8 * s);
      g.lineTo(cx, cy + 13.2 * s);
      g.lineTo(cx + 10.5 * s, cy + 15.8 * s);
      g.lineTo(cx + 17 * s, cy + 11.5 * s);
      g.strokePath();

      // Sculpted rounded hood cowl + gold mantle clasp
      g.fillStyle(0x1f5940, 1);
      g.lineStyle(2.6 * s, outline, 1);
      g.fillEllipse(cx, cy - 11.5 * s, 21 * s, 12 * s);
      g.strokeEllipse(cx, cy - 11.5 * s, 21 * s, 12 * s);
      g.fillStyle(0x0b2218, 0.9);
      g.fillEllipse(cx, cy - 10.5 * s, 11 * s, 6.5 * s);

      g.fillStyle(gold, 1);
      g.fillCircle(cx, cy - 6.5 * s, 4 * s);
      g.fillStyle(goldHi, 1);
      g.fillCircle(cx - 1 * s, cy - 7.5 * s, 1.8 * s);
      break;
    }
    case 'dawn-thread-shawl': {
      // Sweeping layered curved mantle with soft rounded shoulders & pointed drape
      g.fillStyle(0x824c0a, 1);
      g.lineStyle(3 * s, outline, 1);
      g.beginPath();
      g.moveTo(cx - 11 * s, cy - 13 * s);
      g.lineTo(cx - 18 * s, cy - 5 * s);
      g.lineTo(cx - 19.5 * s, cy + 8 * s);
      g.lineTo(cx - 11 * s, cy + 14.5 * s);
      g.lineTo(cx, cy + 18 * s);
      g.lineTo(cx + 11 * s, cy + 14.5 * s);
      g.lineTo(cx + 19.5 * s, cy + 8 * s);
      g.lineTo(cx + 18 * s, cy - 5 * s);
      g.lineTo(cx + 11 * s, cy - 13 * s);
      g.closePath();
      g.fillPath();
      g.strokePath();

      // Warm sunlit layered shawl drape
      g.fillStyle(0xd99018, 0.95);
      g.beginPath();
      g.moveTo(cx - 11 * s, cy - 11 * s);
      g.lineTo(cx - 16 * s, cy + 2 * s);
      g.lineTo(cx, cy + 11 * s);
      g.lineTo(cx + 16 * s, cy + 2 * s);
      g.lineTo(cx + 11 * s, cy - 11 * s);
      g.closePath();
      g.fillPath();

      // Curved golden thread trim
      g.lineStyle(2.8 * s, goldHi, 0.96);
      g.beginPath();
      g.moveTo(cx - 16 * s, cy + 2 * s);
      g.lineTo(cx, cy + 11 * s);
      g.lineTo(cx + 16 * s, cy + 2 * s);
      g.strokePath();
      g.beginPath();
      g.moveTo(cx - 17.5 * s, cy + 8 * s);
      g.lineTo(cx, cy + 16.5 * s);
      g.lineTo(cx + 17.5 * s, cy + 8 * s);
      g.strokePath();

      // Rounded collar & glowing brooch
      g.fillStyle(0x9e6110, 1);
      g.lineStyle(2.4 * s, outline, 1);
      g.fillEllipse(cx, cy - 11 * s, 20 * s, 9 * s);
      g.strokeEllipse(cx, cy - 11 * s, 20 * s, 9 * s);
      g.fillStyle(goldHi, 1);
      g.fillCircle(cx, cy - 6.5 * s, 4 * s);
      break;
    }

    // -------------------------------------------------------------------------
    // CHARMS
    // -------------------------------------------------------------------------
    case 'dewdrop-pendant': {
      g.lineStyle(2.6 * s, gold, 1);
      g.beginPath();
      g.arc(cx, cy - 6 * s, 11 * s, Math.PI * 1.12, Math.PI * 1.88, false);
      g.strokePath();
      g.lineBetween(cx - 10 * s, cy - 9 * s, cx, cy - 1 * s);
      g.lineBetween(cx + 10 * s, cy - 9 * s, cx, cy - 1 * s);

      // Cobalt teardrop crystal
      g.fillStyle(0x1273f5, 1);
      g.lineStyle(3 * s, outline, 1);
      g.beginPath();
      g.moveTo(cx, cy - 4 * s);
      g.lineTo(cx + 10 * s, cy + 8 * s);
      g.lineTo(cx, cy + 18 * s);
      g.lineTo(cx - 10 * s, cy + 8 * s);
      g.closePath();
      g.fillPath();
      g.strokePath();

      g.fillStyle(0x6ce5ff, 0.9);
      g.fillTriangle(cx - 1 * s, cy - 1 * s, cx - 6 * s, cy + 8 * s, cx, cy + 12 * s);
      g.fillStyle(goldHi, 1);
      g.fillCircle(cx, cy - 2 * s, 2.8 * s);
      break;
    }
    case 'amber-glint-talisman': {
      g.lineStyle(2.4 * s, goldHi, 0.95);
      g.lineBetween(cx - 10 * s, cy - 16 * s, cx, cy - 6 * s);
      g.lineBetween(cx + 10 * s, cy - 16 * s, cx, cy - 6 * s);

      g.fillStyle(0xc46d02, 1);
      g.lineStyle(3 * s, outline, 1);
      g.fillCircle(cx, cy + 5 * s, 12 * s);
      g.strokeCircle(cx, cy + 5 * s, 12 * s);

      g.fillStyle(0xf5a607, 1);
      g.fillCircle(cx, cy + 5 * s, 8.5 * s);
      g.fillStyle(goldHi, 0.95);
      g.fillCircle(cx - 2 * s, cy + 2 * s, 4 * s);
      g.lineStyle(1.8 * s, goldHi, 0.95);
      g.strokeCircle(cx, cy + 5 * s, 12 * s);
      break;
    }

    // -------------------------------------------------------------------------
    // ARMOR (realistic curved pauldrons, tapered waist & flared skirt hem)
    // -------------------------------------------------------------------------
    case 'weavers-linen-tunic': {
      // Sculpted tunic with rounded shoulders, tapered waist & gently flared hem
      g.fillStyle(0x1f5941, 1);
      g.lineStyle(3 * s, outline, 1);
      g.beginPath();
      g.moveTo(cx - 8 * s, cy - 15 * s);
      g.lineTo(cx - 15 * s, cy - 11 * s);
      g.lineTo(cx - 19 * s, cy - 3 * s);
      g.lineTo(cx - 15 * s, cy + 3 * s);
      g.lineTo(cx - 10 * s, cy + 1 * s);
      g.lineTo(cx - 9 * s, cy + 5 * s);
      g.lineTo(cx - 12 * s, cy + 15 * s);
      g.lineTo(cx, cy + 17 * s);
      g.lineTo(cx + 12 * s, cy + 15 * s);
      g.lineTo(cx + 9 * s, cy + 5 * s);
      g.lineTo(cx + 10 * s, cy + 1 * s);
      g.lineTo(cx + 15 * s, cy + 3 * s);
      g.lineTo(cx + 19 * s, cy - 3 * s);
      g.lineTo(cx + 15 * s, cy - 11 * s);
      g.lineTo(cx + 8 * s, cy - 15 * s);
      g.lineTo(cx + 4 * s, cy - 11 * s);
      g.lineTo(cx, cy - 9.5 * s);
      g.lineTo(cx - 4 * s, cy - 11 * s);
      g.closePath();
      g.fillPath();
      g.strokePath();

      // Cream linen curved chest vest & skirt slit
      g.fillStyle(0xe8d9b8, 0.9);
      g.beginPath();
      g.moveTo(cx - 4 * s, cy - 10 * s);
      g.lineTo(cx + 4 * s, cy - 10 * s);
      g.lineTo(cx + 6.5 * s, cy + 14.5 * s);
      g.lineTo(cx, cy + 16 * s);
      g.lineTo(cx - 6.5 * s, cy + 14.5 * s);
      g.closePath();
      g.fillPath();

      // Curved shoulder trims & cinched golden belt
      g.lineStyle(2.2 * s, goldHi, 0.92);
      g.lineBetween(cx - 15 * s, cy - 11 * s, cx - 10 * s, cy - 1 * s);
      g.lineBetween(cx + 15 * s, cy - 11 * s, cx + 10 * s, cy - 1 * s);

      g.fillStyle(gold, 1);
      g.fillRoundedRect(cx - 9.5 * s, cy + 3 * s, 19 * s, 4.5 * s, 2.2 * s);
      g.lineStyle(1.4 * s, outline, 0.9);
      g.strokeRoundedRect(cx - 9.5 * s, cy + 3 * s, 19 * s, 4.5 * s, 2.2 * s);
      g.fillStyle(0x0fc26c, 1);
      g.fillCircle(cx, cy + 5.2 * s, 2.8 * s);
      break;
    }
    case 'briar-stitched-jerkin': {
      // Contoured bark-leather cuirass with rounded shoulder pauldrons & waist flare
      g.fillStyle(0x47281a, 1);
      g.lineStyle(3 * s, outline, 1);
      g.beginPath();
      g.moveTo(cx - 8 * s, cy - 15 * s);
      g.lineTo(cx - 17 * s, cy - 10 * s);
      g.lineTo(cx - 18.5 * s, cy - 2 * s);
      g.lineTo(cx - 12 * s, cy + 0 * s);
      g.lineTo(cx - 9 * s, cy + 5 * s);
      g.lineTo(cx - 12.5 * s, cy + 15 * s);
      g.lineTo(cx, cy + 17.5 * s);
      g.lineTo(cx + 12.5 * s, cy + 15 * s);
      g.lineTo(cx + 9 * s, cy + 5 * s);
      g.lineTo(cx + 12 * s, cy + 0 * s);
      g.lineTo(cx + 18.5 * s, cy - 2 * s);
      g.lineTo(cx + 17 * s, cy - 10 * s);
      g.lineTo(cx + 8 * s, cy - 15 * s);
      g.lineTo(cx, cy - 10.5 * s);
      g.closePath();
      g.fillPath();
      g.strokePath();

      // Lighter curved chestplate highlight
      g.fillStyle(0x693d27, 0.85);
      g.fillEllipse(cx, cy - 2.5 * s, 16 * s, 13 * s);

      // Curved braided royal-purple briar stitches across torso
      g.lineStyle(2.6 * s, 0x9b30ff, 1);
      g.lineBetween(cx - 7.5 * s, cy - 8 * s, cx + 7.5 * s, cy + 11 * s);
      g.lineBetween(cx + 7.5 * s, cy - 8 * s, cx - 7.5 * s, cy + 11 * s);
      g.fillStyle(0xd99cff, 1);
      g.fillCircle(cx, cy + 1.5 * s, 3.8 * s);
      g.fillStyle(goldHi, 0.92);
      g.fillRoundedRect(cx - 9.5 * s, cy + 4 * s, 19 * s, 3.2 * s, 1.5 * s);
      break;
    }

    // -------------------------------------------------------------------------
    // OFFHAND
    // -------------------------------------------------------------------------
    case 'loomhaven-spool': {
      g.fillStyle(0x7c4f24, 1);
      g.lineStyle(2.6 * s, outline, 1);
      g.fillRoundedRect(cx - 13 * s, cy - 14 * s, 26 * s, 6 * s, 3 * s);
      g.strokeRoundedRect(cx - 13 * s, cy - 14 * s, 26 * s, 6 * s, 3 * s);
      g.fillRoundedRect(cx - 13 * s, cy + 8 * s, 26 * s, 6 * s, 3 * s);
      g.strokeRoundedRect(cx - 13 * s, cy + 8 * s, 26 * s, 6 * s, 3 * s);

      // Shimmering cobalt-silver wound thread
      g.fillStyle(0x1273f5, 1);
      g.fillRect(cx - 9 * s, cy - 8 * s, 18 * s, 16 * s);
      g.lineStyle(2 * s, 0x99e6ff, 0.95);
      for (let i = -5; i <= 5; i += 4) {
        g.lineBetween(cx - 9 * s, cy + i * s, cx + 9 * s, cy + (i - 2) * s);
      }
      g.lineStyle(2.2 * s, outline, 1);
      g.strokeRect(cx - 9 * s, cy - 8 * s, 18 * s, 16 * s);
      break;
    }
    case 'sun-glass-prism': {
      g.fillStyle(0xf5a607, 1);
      g.lineStyle(3 * s, outline, 1);
      g.beginPath();
      g.moveTo(cx, cy - 17 * s);
      g.lineTo(cx + 14 * s, cy);
      g.lineTo(cx, cy + 17 * s);
      g.lineTo(cx - 14 * s, cy);
      g.closePath();
      g.fillPath();
      g.strokePath();

      g.fillStyle(0xffe082, 0.95);
      g.fillTriangle(cx, cy - 14 * s, cx - 10 * s, cy, cx, cy + 14 * s);
      g.fillStyle(0xffffff, 0.85);
      g.fillTriangle(cx, cy - 10 * s, cx - 5 * s, cy - 1 * s, cx + 1 * s, cy - 1 * s);
      g.lineStyle(1.8 * s, goldHi, 0.95);
      g.strokeCircle(cx, cy, 4.5 * s);
      break;
    }

    // -------------------------------------------------------------------------
    // GLOVES
    // -------------------------------------------------------------------------
    case 'thread-keeper-mitts': {
      const drawMitt = (ox: number) => {
        g.fillStyle(0x1f5941, 1);
        g.lineStyle(2.6 * s, outline, 1);
        g.fillRoundedRect(ox - 6.5 * s, cy - 12 * s, 13 * s, 21 * s, 5 * s);
        g.strokeRoundedRect(ox - 6.5 * s, cy - 12 * s, 13 * s, 21 * s, 5 * s);
        g.fillStyle(0x0fc26c, 1);
        g.fillRoundedRect(ox - 7.5 * s, cy + 6 * s, 15 * s, 7 * s, 3 * s);
        g.strokeRoundedRect(ox - 7.5 * s, cy + 6 * s, 15 * s, 7 * s, 3 * s);
        g.lineStyle(1.5 * s, goldHi, 0.9);
        g.lineBetween(ox - 5 * s, cy + 6 * s, ox + 5 * s, cy + 6 * s);
      };
      drawMitt(cx - 9 * s);
      drawMitt(cx + 9 * s);
      break;
    }
    case 'sun-woven-wraps': {
      const drawWrap = (ox: number) => {
        g.fillStyle(0xa8243a, 1);
        g.lineStyle(2.6 * s, outline, 1);
        g.fillRoundedRect(ox - 6.5 * s, cy - 12 * s, 13 * s, 21 * s, 5 * s);
        g.strokeRoundedRect(ox - 6.5 * s, cy - 12 * s, 13 * s, 21 * s, 5 * s);
        g.fillStyle(gold, 1);
        g.fillRoundedRect(ox - 7.5 * s, cy + 5 * s, 15 * s, 8 * s, 3 * s);
        g.strokeRoundedRect(ox - 7.5 * s, cy + 5 * s, 15 * s, 8 * s, 3 * s);
        g.lineStyle(1.5 * s, goldHi, 0.95);
        g.lineBetween(ox - 5 * s, cy - 3 * s, ox + 5 * s, cy - 3 * s);
      };
      drawWrap(cx - 9 * s);
      drawWrap(cx + 9 * s);
      break;
    }

    // -------------------------------------------------------------------------
    // BOOTS
    // -------------------------------------------------------------------------
    case 'dew-walker-boots': {
      const drawBoot = (ox: number, flip: number) => {
        g.fillStyle(0x4f3220, 1);
        g.lineStyle(2.6 * s, outline, 1);
        g.fillRoundedRect(ox - 5 * s, cy - 14 * s, 10 * s, 22 * s, 3 * s);
        g.strokeRoundedRect(ox - 5 * s, cy - 14 * s, 10 * s, 22 * s, 3 * s);
        g.fillRoundedRect(ox - 5 * s + (flip < 0 ? -5 * s : 0), cy + 4 * s, 15 * s, 9 * s, 4 * s);
        g.strokeRoundedRect(ox - 5 * s + (flip < 0 ? -5 * s : 0), cy + 4 * s, 15 * s, 9 * s, 4 * s);
        g.lineStyle(3 * s, 0x0fc26c, 1);
        g.lineBetween(ox - 4 * s, cy - 12 * s, ox + 4 * s, cy - 12 * s);
      };
      drawBoot(cx - 9 * s, -1);
      drawBoot(cx + 9 * s, 1);
      break;
    }
    case 'cloud-bough-striders': {
      const drawStrider = (ox: number, flip: number) => {
        g.fillStyle(0x7c4f24, 1);
        g.lineStyle(2.6 * s, outline, 1);
        g.fillRoundedRect(ox - 5 * s, cy - 14 * s, 10 * s, 22 * s, 3 * s);
        g.strokeRoundedRect(ox - 5 * s, cy - 14 * s, 10 * s, 22 * s, 3 * s);
        g.fillRoundedRect(ox - 5 * s + (flip < 0 ? -5 * s : 0), cy + 4 * s, 15 * s, 9 * s, 4 * s);
        g.strokeRoundedRect(ox - 5 * s + (flip < 0 ? -5 * s : 0), cy + 4 * s, 15 * s, 9 * s, 4 * s);
        g.lineStyle(3 * s, goldHi, 1);
        g.lineBetween(ox - 4 * s, cy - 12 * s, ox + 4 * s, cy - 12 * s);
        g.lineBetween(ox - 3 * s, cy - 4 * s, ox + 3 * s, cy - 4 * s);
      };
      drawStrider(cx - 9 * s, -1);
      drawStrider(cx + 9 * s, 1);
      break;
    }

    // -------------------------------------------------------------------------
    // RINGS
    // -------------------------------------------------------------------------
    case 'knotwork-copper-band': {
      g.lineStyle(8 * s, outline, 1);
      g.strokeCircle(cx, cy + 2 * s, 11 * s);
      g.lineStyle(5 * s, 0xd4844a, 1);
      g.strokeCircle(cx, cy + 2 * s, 11 * s);
      g.lineStyle(1.6 * s, goldHi, 0.85);
      g.strokeCircle(cx, cy + 2 * s, 11 * s);
      // Small woven crown knot
      g.fillStyle(gold, 1);
      g.fillCircle(cx, cy - 10 * s, 4.5 * s);
      g.lineStyle(1.8 * s, outline, 1);
      g.strokeCircle(cx, cy - 10 * s, 4.5 * s);
      break;
    }
    case 'solstice-signet': {
      g.lineStyle(8 * s, outline, 1);
      g.strokeCircle(cx, cy + 3 * s, 11 * s);
      g.lineStyle(5 * s, gold, 1);
      g.strokeCircle(cx, cy + 3 * s, 11 * s);
      // Radiant amber sunburst gem
      g.fillStyle(0xf5a607, 1);
      g.lineStyle(2.6 * s, outline, 1);
      g.fillCircle(cx, cy - 9 * s, 6.5 * s);
      g.strokeCircle(cx, cy - 9 * s, 6.5 * s);
      g.fillStyle(0xffffff, 0.92);
      g.fillCircle(cx - 1.5 * s, cy - 10.5 * s, 2.5 * s);
      break;
    }

    default: {
      g.fillStyle(gold, 0.9);
      g.lineStyle(2.5 * s, outline, 1);
      g.fillCircle(cx, cy, 11 * s);
      g.strokeCircle(cx, cy, 11 * s);
      break;
    }
  }
}
