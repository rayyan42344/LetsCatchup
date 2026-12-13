import { describe, expect, it } from "vitest";
import { bannerAllowed, detectPlatform, SNOOZE_MS } from "../src/lib/install";

const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IG_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0";
const CHROME_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const WA_ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 WhatsApp/2.24";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

describe("add to Home Screen suggestion", () => {
  it("tells phones and browsers apart", () => {
    expect(detectPlatform(SAFARI, false)).toBe("ios");
    expect(detectPlatform(IG_IOS, false)).toBe("ios-inapp");
    expect(detectPlatform(CHROME_ANDROID, false)).toBe("android");
    expect(detectPlatform(WA_ANDROID, false)).toBe("android-inapp");
    expect(detectPlatform(IPAD, false, true)).toBe("ios");
    expect(detectPlatform(DESKTOP, false)).toBe("desktop");
    expect(detectPlatform(SAFARI, true)).toBe("installed");
  });
  it("never shows in the installed app or on a computer, and rests two weeks after closing", () => {
    const now = 10 * SNOOZE_MS;
    expect(bannerAllowed("installed", undefined, now)).toBe(false);
    expect(bannerAllowed("desktop", undefined, now)).toBe(false);
    expect(bannerAllowed("ios", undefined, now)).toBe(true);
    expect(bannerAllowed("android", now - 1000, now)).toBe(false);
    expect(bannerAllowed("android", now - SNOOZE_MS - 1, now)).toBe(true);
  });
});
