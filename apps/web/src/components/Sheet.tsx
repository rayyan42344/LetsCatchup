import { useEffect, useId, type ReactNode } from "react";

/** A bottom sheet dialog. Closes on backdrop tap or Escape. */
export function Sheet({ title, onClose, children }: { title?: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby={title ? id : undefined} className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 lg:items-center" onClick={onClose}>
      <div className="safe-bottom max-h-[85dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-white px-4 pb-4 pt-2 lg:max-w-[440px] lg:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line" aria-hidden />
        {title && (
          <h2 id={id} className="pb-2 text-center font-bold">
            {title}
          </h2>
        )}
        {children}
      </div>
    </div>
  );
}

export function SheetButton({ onClick, children, danger, disabled }: { onClick: () => void; children: ReactNode; danger?: boolean; disabled?: boolean }) {
  return (
    <button className={`flex min-h-[52px] w-full items-center gap-3.5 text-left text-base ${danger ? "text-error" : ""}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
