/** The dark and light theme. The state is `data-theme` on the root element. */

import { requireElement, storePreference } from "./dom.ts";

/** Colour of the browser's own frame around the page, by theme. */
const FRAME_COLOURS = { dark: "#061417", light: "#f3f8f8" } as const;

/**
 * Tells whether the light theme is on.
 *
 * @returns True if it is.
 */
function isLightTheme(): boolean {
  return document.documentElement.dataset.theme === "light";
}

/** Makes the theme button in the navigation work. */
export function initThemeToggle(): void {
  const button = requireElement(document, "[data-theme-toggle]");
  const frameColour = requireElement<HTMLMetaElement>(
    document,
    "meta[name=theme-color]",
  );
  button.addEventListener("click", () => {
    const theme = isLightTheme() ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    frameColour.content = FRAME_COLOURS[theme];
    storePreference("theme", theme);
  });
}
