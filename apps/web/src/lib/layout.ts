/**
 * How wide a screen may grow on a laptop, set per route with handle: { width }. Phones ignore it.
 * Full class names so Tailwind keeps them.
 */
export const LAPTOP_WIDTH = {
  page: "lg:max-w-[680px]",
  profile: "lg:max-w-[880px]",
  wide: "lg:max-w-[1080px]",
} as const;
export type LaptopWidth = keyof typeof LAPTOP_WIDTH;

/** The deepest route that names a width wins; anything else is a normal page. */
export function pickLaptopWidth(handles: unknown[]): string {
  let w: LaptopWidth = "page";
  for (const h of handles) {
    const want = (h as { width?: unknown } | null | undefined)?.width;
    if (typeof want === "string" && want in LAPTOP_WIDTH) w = want as LaptopWidth;
  }
  return LAPTOP_WIDTH[w];
}

/**
 * Where Back (or saving) on Card design goes: always your profile. Opened from it, step back one page
 * so history stays tidy; opened from anywhere else, go to your profile in place of this page.
 */
export function cardEditorExit(state: unknown): "back" | "/me" {
  return (state as { from?: unknown } | null | undefined)?.from === "me" ? "back" : "/me";
}
