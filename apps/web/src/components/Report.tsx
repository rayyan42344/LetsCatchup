import type { ReportTarget } from "@lcu/shared/core";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../lib/api";
import { Sheet } from "./Sheet";
import { ErrorNote, toast } from "./ui";

const REASONS = ["Spam or scam", "Pretending to be someone else", "Offensive or abusive", "Selling something not allowed", "Something else"];

/** Report a profile, post or moment. Goes to the admin list; the other side isn't told who reported. */
export function ReportSheet({ targetType, targetId, name, onClose }: { targetType: ReportTarget; targetId: string; name: string; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const send = useMutation({
    mutationFn: () => api("/reports", { body: { targetType, targetId, reason: [reason, detail.trim()].filter(Boolean).join(": ") } }),
    onSuccess: () => {
      onClose();
      toast("Thanks, we'll take a look");
    },
  });
  const what = targetType === "profile" ? name : `this ${targetType}`;
  return (
    <Sheet title={`Report ${what}`} onClose={onClose}>
      <fieldset className="flex flex-col gap-1">
        <legend className="sr-only">Reason</legend>
        {REASONS.map((r) => (
          <label key={r} className="flex min-h-12 items-center gap-3">
            <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="size-5 accent-[var(--color-brand)]" />
            {r}
          </label>
        ))}
      </fieldset>
      <label className="label mt-2" htmlFor="report-detail">
        Anything else? (optional)
      </label>
      <textarea id="report-detail" className="field h-auto min-h-20 py-2.5 leading-5" maxLength={400} value={detail} onChange={(e) => setDetail(e.target.value)} />
      <ErrorNote error={send.error} />
      <button className="btn-primary mt-3 w-full" disabled={!reason || send.isPending} onClick={() => send.mutate()}>
        {send.isPending ? "Sending…" : "Send report"}
      </button>
    </Sheet>
  );
}
