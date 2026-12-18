import { useCallback, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * A sideways row (chips, cards, pictures). Fingers swipe it as before. A mouse can't scroll sideways
 * with its wheel, so with a mouse or trackpad pointer it also shows round arrow buttons at either
 * end while there is more to see that way. Phones never show the arrows.
 */
export function ScrollRow({
  as: Tag = "div",
  className = "",
  children,
  ...rest
}: { as?: "div" | "ul"; className?: string; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement | null>(null);
  const [can, setCan] = useState({ back: false, fwd: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const x = Math.abs(el.scrollLeft);
    const max = el.scrollWidth - el.clientWidth;
    setCan((prev) => {
      const next = { back: x > 2, fwd: max - x > 2 };
      return prev.back === next.back && prev.fwd === next.fwd ? prev : next;
    });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    // New items (pictures loading, results arriving) change the width too.
    const mo = typeof MutationObserver !== "undefined" ? new MutationObserver(measure) : null;
    mo?.observe(el, { childList: true, subtree: true });
    return () => {
      el.removeEventListener("scroll", measure);
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [measure]);

  const step = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    el.scrollBy({ left: (rtl ? -dir : dir) * Math.max(160, el.clientWidth * 0.8), behavior: "smooth" });
  };

  const arrow = "absolute top-1/2 z-10 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full border-[0.5px] border-line bg-white text-ink shadow-md hover:bg-wash";
  return (
    <div className="relative">
      <Tag ref={ref as never} className={className} {...rest}>
        {children}
      </Tag>
      {can.back && (
        <button type="button" tabIndex={-1} aria-hidden className={`${arrow} start-1 mouse:flex`} onClick={() => step(-1)}>
          <Icon name="left" size={20} className="rtl:rotate-180" />
        </button>
      )}
      {can.fwd && (
        <button type="button" tabIndex={-1} aria-hidden className={`${arrow} end-1 mouse:flex`} onClick={() => step(1)}>
          <Icon name="right" size={20} className="rtl:rotate-180" />
        </button>
      )}
    </div>
  );
}
