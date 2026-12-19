import { useLayoutEffect, useRef } from "react";

/**
 * The message box under a chat or an order thread.
 * One line sits centred in a 44px box, level with the Send button (24px line + 9.5px padding top and
 * bottom + the 0.5px border = 44px). It grows with the text up to 128px, then scrolls.
 */
export function ComposeBox({
  id,
  value,
  onChange,
  placeholder,
  disabled,
  maxLength = 2000,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  maxLength?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    // scrollHeight leaves out the border, so add it back; max-height caps it
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      id={id}
      rows={1}
      className="field h-11 max-h-32 min-h-11 flex-1 resize-none py-[9.5px] leading-6"
      maxLength={maxLength}
      placeholder={placeholder}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
