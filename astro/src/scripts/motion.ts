/**
 * One pause button for everything that moves by itself. The state is
 * `data-motion` on the root element, "playing" or "paused".
 */

import { storePreference } from "./dom.ts";

/**
 * Tells whether motion is paused.
 *
 * @returns True if it is.
 */
export function isMotionPaused(): boolean {
  return document.documentElement.dataset.motion === "paused";
}

/** Makes the pause buttons (footer, and the home page's start) work. */
export function initMotionToggle(): void {
  const buttons = document.querySelectorAll("[data-motion-toggle]");
  const name = () =>
    buttons.forEach((button) => {
      button.textContent = isMotionPaused()
        ? "Play animation"
        : "Pause animation";
    });
  name();
  buttons.forEach((button) =>
    button.addEventListener("click", () => {
      const motion = isMotionPaused() ? "playing" : "paused";
      document.documentElement.dataset.motion = motion;
      name();
      storePreference("motion", motion);
    }),
  );
}
