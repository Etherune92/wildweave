import Phaser from 'phaser';
import { THEME } from '../config';

export type WildweaveButtonVariant = 'primary' | 'wood' | 'disabled';

/**
 * Shared Wildweave button styling helper inspired directly by the carved dark-walnut
 * & burnished-gold "TAPESTRY OF VEYRA" ribbon and Deep Enchanted Forest jewel palette.
 *
 * Variants:
 *  - 'primary' : Deep forest emerald jewel core + carved burnished-gold bezel + diamond flourishes
 *  - 'wood'    : Carved dark-walnut wood fill + double-etched burnished-gold trim + diamond studs
 *  - 'disabled': Muted desaturated slate-stone fill + subtle dark edge
 */
export function drawWildweaveButton(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  w: number,
  h: number,
  variant: WildweaveButtonVariant,
  radius = 15
): void {
  const hw = w / 2;
  const hh = h / 2;
  const x = cx - hw;
  const y = cy - hh;

  g.clear();

  if (variant === 'disabled') {
    g.fillStyle(0x1f2523, 0.88);
    g.fillRoundedRect(x, y, w, h, radius);
    g.lineStyle(1.8, 0x4c5652, 0.85);
    g.strokeRoundedRect(x, y, w, h, radius);
    return;
  }

  // Soft warm shadow grounding the carved plaque
  g.fillStyle(0x060b09, 0.55);
  g.fillRoundedRect(x + 1, y + 4, w, h, radius);

  if (variant === 'primary') {
    // Carved dark-walnut outer rim
    g.fillStyle(THEME.woodDark, 1);
    g.fillRoundedRect(x, y, w, h, radius);

    // Rich jewel-emerald interior gradient (#1a7349 -> #0c3b25)
    g.fillGradientStyle(0x1f8252, 0x1f8252, 0x0c3d26, 0x0c3d26, 1);
    g.fillRoundedRect(x + 3, y + 3, w - 6, h - 6, Math.max(4, radius - 3));

    // Warm golden-emerald upper inner sheen
    g.fillStyle(0x88f0b8, 0.16);
    g.fillRoundedRect(x + 9, y + 6, w - 18, Math.max(8, h * 0.34), Math.max(4, radius - 6));

    // Burnished antique-gold outer frame & fine inner filigree line
    g.lineStyle(3.2, THEME.goldBright, 1);
    g.strokeRoundedRect(x, y, w, h, radius);
    g.lineStyle(1.2, 0xffedb0, 0.65);
    g.strokeRoundedRect(x + 5, y + 5, w - 10, h - 10, Math.max(4, radius - 4));
  } else {
    // Carved dark-walnut wood gradient matching the "TAPESTRY OF VEYRA" ribbon
    g.fillGradientStyle(0x472a18, 0x472a18, 0x20120a, 0x20120a, 0.98);
    g.fillRoundedRect(x, y, w, h, radius);

    // Subtle warm wood highlight strip near top
    g.fillStyle(0xf4c753, 0.1);
    g.fillRoundedRect(x + 8, y + 4, w - 16, Math.max(6, h * 0.32), Math.max(4, radius - 5));

    // Burnished-gold outer stroke & delicate inner carved line
    g.lineStyle(2.4, THEME.goldMid, 1);
    g.strokeRoundedRect(x, y, w, h, radius);
    g.lineStyle(1, THEME.goldBright, 0.42);
    g.strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, Math.max(3, radius - 3));
  }

  // Signature Wildweave burnished-gold diamond studs flanking left & right edges (for medium+ buttons)
  if (w >= 140 && h >= 42) {
    const r = h >= 64 ? 5 : 3.8;
    const inset = h >= 64 ? 16 : 13;
    const drawDiamond = (dx: number, dy: number) => {
      g.fillStyle(THEME.goldBright, 0.95);
      g.fillTriangle(dx, dy - r, dx + r, dy, dx, dy + r);
      g.fillTriangle(dx, dy - r, dx - r, dy, dx, dy + r);
      g.fillStyle(0xfff4c9, 0.9);
      g.fillCircle(dx, dy, r * 0.28);
    };
    drawDiamond(x + inset, cy);
    drawDiamond(x + w - inset, cy);
  }
}
