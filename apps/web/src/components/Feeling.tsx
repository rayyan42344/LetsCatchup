import { useEffect, useState } from "react";

const FACES = ["😞", "🙁", "😐", "🙂", "😄"];
export const faceFor = (v: number) => FACES[Math.min(4, Math.floor(v / 20.001))]!;

/** Sad-to-happy slider. Saves when the finger lifts, so dragging doesn't send a request per pixel. */
export function FeelingSlider({ value, onSave, saving, name }: { value: number | null; onSave: (v: number) => void; saving?: boolean; name: string }) {
  const [v, setV] = useState(value ?? 50);
  useEffect(() => {
    if (value !== null) setV(value);
  }, [value]);
  const commit = () => v !== value && onSave(v);
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-moment-tint p-4">
      <div className="flex items-center justify-between">
        <label htmlFor="feeling" className="text-sm font-semibold text-moment-ink">
          How did your visit to {name} feel?
        </label>
        <span className="text-2xl" aria-hidden>
          {faceFor(v)}
        </span>
      </div>
      <input
        id="feeling"
        type="range"
        min={0}
        max={100}
        step={1}
        value={v}
        onChange={(e) => setV(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onTouchEnd={commit}
        aria-valuetext={`${v} out of 100, ${v >= 60 ? "felt good" : v >= 40 ? "okay" : "not great"}`}
        className="h-11 w-full accent-[var(--color-moment)]"
      />
      <div className="flex justify-between text-xs text-moment-ink">
        <span>Sad</span>
        <span>{saving ? "Saving…" : value === null ? "Slide to rate, only the total is shown" : "Saved, you can change it any time"}</span>
        <span>Happy</span>
      </div>
    </div>
  );
}
