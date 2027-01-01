import Phaser from 'phaser';

/**
 * Shared Wildweave typography constants backed by Google Fonts loaded in `index.html`.
 */
export const FONT_TITLE = '"Cinzel", Georgia, serif';
export const FONT_DECORATIVE = '"Cinzel Decorative", "Cinzel", Georgia, serif';
export const FONT_SUBTITLE = '"Cormorant Garamond", Georgia, serif';
export const FONT_BODY = '"EB Garamond", Georgia, serif';

/**
 * Mobile readability floors for 9:16 portrait (540x960 logical / 390x844 phone view).
 * Avoid dropping below 15px for subtext/badges or 18px for body/lore copy.
 */
export const READABLE_FONT = {
  modalTitle: '26px',
  sectionHeader: '21px',
  itemTitle: '21px',
  body: '18.5px',
  subtext: '15.5px',
  badge: '14.5px',
  button: '19px',
} as const;

/**
 * Applies a crisp vertical burnished-gold canvas gradient fill and deep-forest stroke
 * to a Phaser Text object. Safe to call after text creation or resizing.
 */
export function applyGoldGradient(
  textObj: Phaser.GameObjects.Text,
  top = '#FFE082',
  bottom = '#D98A00',
  strokeColor = '#0B1F1A',
  strokeThickness?: number
): Phaser.GameObjects.Text {
  const height = Math.max(16, textObj.height || parseInt(String(textObj.style.fontSize), 10) || 24);
  const grad = textObj.context.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, top);
  grad.addColorStop(0.55, '#F5B942');
  grad.addColorStop(1, bottom);
  textObj.setFill(grad);
  textObj.setStroke(strokeColor, strokeThickness ?? (textObj.style.strokeThickness || 4));
  return textObj;
}
