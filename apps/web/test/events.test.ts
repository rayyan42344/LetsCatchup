import { describe, expect, it } from "vitest";
import { eventDay, eventShortDates, eventStatus, pickEvents } from "../src/lib/events";

describe("event helpers", () => {
  it("takes the date block from the start date", () => {
    expect(eventDay({ start: "2026-12-08", end: "2026-12-11" })).toEqual({ day: "8", month: "Dec" });
  });
  it("falls back to the dates text, and to nothing", () => {
    expect(eventDay({ dates: "December 2026" })).toEqual({ day: undefined, month: "Dec" });
    expect(eventDay({ dates: "12 to 27 December 2026" })).toEqual({ day: "12", month: "Dec" });
    expect(eventDay({})).toEqual({});
    expect(eventDay({ start: "soon" })).toEqual({});
  });
  it("shortens date ranges", () => {
    expect(eventShortDates({ start: "2026-12-12", end: "2026-12-27" })).toBe("12 to 27 Dec");
    expect(eventShortDates({ start: "2026-12-04", end: "2027-01-17" })).toBe("4 Dec to 17 Jan");
    expect(eventShortDates({ start: "2026-12-08", end: "2026-12-08" })).toBe("8 Dec");
    expect(eventShortDates({ start: "2026-12-08" })).toBe("8 Dec");
    expect(eventShortDates({ dates: "December 2026" })).toBe("December 2026");
    expect(eventShortDates({})).toBe("");
  });
  it("gives a status only when it is known", () => {
    expect(eventStatus({ live: true, start: "2026-12-01" })).toBe("live");
    expect(eventStatus({ ended: true })).toBe("ended");
    expect(eventStatus({ start: "2027-01-01" })).toBe("soon");
    expect(eventStatus({ dates: "December 2026" })).toBeUndefined();
  });
  it("shows a few current events first and keeps ended ones for See all", () => {
    const list = [{ name: "a", live: true }, { name: "b" }, { name: "c" }, { name: "d" }, { name: "e" }, { name: "f", ended: true }];
    expect(pickEvents(list, false).map((e) => e.name)).toEqual(["a", "b", "c", "d"]);
    expect(pickEvents(list, true)).toHaveLength(6);
    expect(pickEvents([{ name: "x", ended: true }], false).map((e) => e.name)).toEqual(["x"]);
  });
});
