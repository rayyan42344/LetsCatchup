/** Small helpers for showing events compactly: a date block, a short date range and a status. */

export interface EventDates {
  name?: string;
  dates?: string;
  start?: string;
  end?: string;
  live?: boolean;
  ended?: boolean;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_WORD = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;

/** "2026-12-08" → { day: 8, month: 11, year: 2026 }, or null when it isn't such a date. */
function iso(d?: string) {
  const m = d?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const month = Number(m[2]) - 1;
  if (month < 0 || month > 11) return null;
  return { day: Number(m[3]), month, year: Number(m[1]) };
}

/** Day and short month for the date block, from the start date or, failing that, the dates text. */
export function eventDay(e: EventDates): { day?: string; month?: string } {
  const s = iso(e.start);
  if (s) return { day: String(s.day), month: MONTHS[s.month] };
  const word = e.dates?.match(MONTH_WORD);
  if (!word) return {};
  const month = MONTHS.findIndex((m) => m.toLowerCase() === (word[1] ?? "").toLowerCase());
  const day = e.dates!.match(/^\s*(\d{1,2})\b/)?.[1];
  return { day, month: MONTHS[month] };
}

/** "12 to 27 Dec", "4 Dec to 17 Jan" or "8 Dec"; the event's own dates text when there are no start and end. */
export function eventShortDates(e: EventDates): string {
  const s = iso(e.start);
  const en = iso(e.end) ?? s;
  if (!s || !en) return e.dates ?? "";
  if (s.year === en.year && s.month === en.month) {
    return s.day === en.day ? `${s.day} ${MONTHS[s.month]}` : `${s.day} to ${en.day} ${MONTHS[s.month]}`;
  }
  return `${s.day} ${MONTHS[s.month]} to ${en.day} ${MONTHS[en.month]}`;
}

export type EventStatus = "live" | "soon" | "ended";

/** On now, coming up (has a start date that hasn't come) or ended. Nothing when the dates aren't known. */
export function eventStatus(e: EventDates): EventStatus | undefined {
  if (e.live) return "live";
  if (e.ended) return "ended";
  return iso(e.start) ? "soon" : undefined;
}

/** The few events to show before See all: those on now or coming up, ended ones only when nothing else is left. */
export function pickEvents<T extends EventDates>(all: T[], expanded: boolean, n = 4): T[] {
  if (expanded) return all;
  const current = all.filter((e) => !e.ended);
  return (current.length ? current : all).slice(0, n);
}
