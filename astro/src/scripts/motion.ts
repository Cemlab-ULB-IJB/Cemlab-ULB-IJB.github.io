/**
 * Tells whether motion is paused: `data-motion` on the root element, set in the
 * head of Base.astro from the device's reduced-motion setting.
 *
 * @returns True if it is.
 */
export function isMotionPaused(): boolean {
  return document.documentElement.dataset.motion === "paused";
}
