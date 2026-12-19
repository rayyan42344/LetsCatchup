import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * An effect written as `useEffect(() => el.scrollIntoView(...))` returns whatever scrollIntoView returns.
 * Newer browsers return a Promise, React then calls it as the cleanup, and the screen crashes after the
 * next message is sent ("l is not a function"). Effects that scroll must use braces.
 */
describe("effects never return what scrollIntoView returns", () => {
  const dir = join(__dirname, "../src/routes");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
    it(file, () => {
      const src = readFileSync(join(dir, file), "utf8");
      expect(src).not.toMatch(/useEffect\(\(\)\s*=>\s*[^{(\s][^\n]*scrollIntoView/);
    });
  }
});
