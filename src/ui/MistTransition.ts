import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

const MIST_PENDING_KEY = '__wildweave_mist_pending__';

interface MistCloudSpec {
  startX: number;
  y: number;
  scaleX: number;
  scaleY: number;
  tint: number;
  restAlpha: number;
}

function getCloudSpecs(): readonly MistCloudSpec[] {
  return [
    { startX: -240, y: 90, scaleX: 15.0, scaleY: 7.6, tint: 0x0f3229, restAlpha: 1.0 },
    { startX: GAME_WIDTH + 240, y: 210, scaleX: 15.5, scaleY: 8.0, tint: 0x133c32, restAlpha: 0.99 },
    { startX: -260, y: 360, scaleX: 16.0, scaleY: 8.6, tint: 0x0c2922, restAlpha: 1.0 },
    { startX: GAME_WIDTH + 260, y: 500, scaleX: 16.0, scaleY: 8.6, tint: 0x164438, restAlpha: 0.99 },
    { startX: -240, y: 660, scaleX: 15.5, scaleY: 8.2, tint: 0x10362c, restAlpha: 1.0 },
    { startX: GAME_WIDTH + 240, y: 820, scaleX: 15.5, scaleY: 8.4, tint: 0x0b241d, restAlpha: 1.0 },
    { startX: -210, y: 940, scaleX: 14.5, scaleY: 7.6, tint: 0x0d2b23, restAlpha: 0.99 },
    { startX: -180, y: 320, scaleX: 14.5, scaleY: 9.2, tint: 0x1c5345, restAlpha: 0.92 },
    { startX: GAME_WIDTH + 180, y: 560, scaleX: 14.5, scaleY: 9.6, tint: 0x1f5c4c, restAlpha: 0.92 },
    { startX: GAME_WIDTH / 2, y: -220, scaleX: 15.0, scaleY: 9.5, tint: 0x12382e, restAlpha: 0.96 },
  ];
}

export function isMistTransitionPending(): boolean {
  return Boolean((window as unknown as Record<string, unknown>)[MIST_PENDING_KEY]);
}

function setMistFlag(val: boolean): void {
  (window as unknown as Record<string, unknown>)[MIST_PENDING_KEY] = val;
}

/**
 * Plays a seamless twilight-teal/emerald misty-fog wipe that drifts inward to completely veil
 * the outgoing scene (alpha 1.0), switches cleanly into `targetSceneKey`, and holds the full
 * mist veil until the incoming scene parts it smoothly outward via `revealMistOnEnter`.
 */
export function runMistTransition(
  scene: Phaser.Scene,
  targetSceneKey: string,
  data?: object
): void {
  if (scene.data.get('__mistRunning__')) return;
  scene.data.set('__mistRunning__', true);

  const depthBase = 900;
  const root = scene.add.container(0, 0).setDepth(depthBase);

  const veil = scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH + 40, GAME_HEIGHT + 40, 0x09201a, 0)
    .setInteractive();
  root.add(veil);

  const orbKey = scene.textures.exists('fx-orb') ? 'fx-orb' : undefined;

  // Reach full opaque veil (1.0) right before scene.start so zero outgoing frame flashes
  scene.tweens.add({
    targets: veil,
    alpha: 1.0,
    duration: 500,
    ease: 'Sine.easeInOut',
  });

  if (orbKey) {
    getCloudSpecs().forEach((spec, idx) => {
      const cloud = scene.add
        .image(spec.startX, spec.y, orbKey)
        .setScale(spec.scaleX, spec.scaleY)
        .setTint(spec.tint)
        .setAlpha(0.28);
      root.add(cloud);

      const targetX = GAME_WIDTH / 2 + (idx === 9 ? 0 : idx % 2 === 0 ? -24 : 24);
      const targetY = idx === 9 ? GAME_HEIGHT * 0.48 : spec.y;
      scene.tweens.add({
        targets: cloud,
        x: targetX,
        y: targetY,
        alpha: spec.restAlpha,
        duration: 520 + (idx % 3) * 45,
        ease: 'Cubic.easeInOut',
      });
    });
  }

  scene.time.delayedCall(620, () => {
    setMistFlag(true);
    scene.data.set('__mistRunning__', false);
    scene.scene.start(targetSceneKey, data);
  });
}

/**
 * Call near the end of a destination scene's `create()` method. When arriving from
 * `runMistTransition`, cancels any competing camera fadeIn, renders the full opaque mist
 * veil instantly, holds briefly for the scene to settle, then parts the clouds smoothly outward.
 */
export function revealMistOnEnter(scene: Phaser.Scene): void {
  if (!isMistTransitionPending()) return;
  setMistFlag(false);

  // Eliminate competing camera fade-in/out gaps under the mist
  scene.cameras.main.resetFX();

  const root = scene.add.container(0, 0).setDepth(900);
  const veil = scene.add.rectangle(
    GAME_WIDTH / 2,
    GAME_HEIGHT / 2,
    GAME_WIDTH + 40,
    GAME_HEIGHT + 40,
    0x09201a,
    1.0
  );
  root.add(veil);

  const orbKey = scene.textures.exists('fx-orb') ? 'fx-orb' : undefined;

  scene.tweens.add({
    targets: veil,
    alpha: 0,
    duration: 680,
    delay: 80,
    ease: 'Sine.easeOut',
  });

  if (orbKey) {
    getCloudSpecs().forEach((spec, idx) => {
      const startX = GAME_WIDTH / 2 + (idx === 9 ? 0 : idx % 2 === 0 ? -24 : 24);
      const startY = idx === 9 ? GAME_HEIGHT * 0.48 : spec.y;
      const cloud = scene.add
        .image(startX, startY, orbKey)
        .setScale(spec.scaleX, spec.scaleY)
        .setTint(spec.tint)
        .setAlpha(spec.restAlpha);
      root.add(cloud);

      scene.tweens.add({
        targets: cloud,
        x: spec.startX,
        y: spec.y,
        alpha: 0,
        duration: 740 + (idx % 3) * 55,
        delay: 50,
        ease: 'Cubic.easeOut',
      });
    });
  }

  scene.time.delayedCall(920, () => {
    root.destroy(true);
  });
}
