import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Icon } from "../components/Icon";
import { ErrorNote, Switch } from "../components/ui";
import { codeFromScan } from "../lib/format";
import { useConnect } from "../lib/useConnect";

/** Opened from "Save in app" on a public card, or from a QR read by the phone's own camera. */
export default function Save() {
  const [params] = useSearchParams();
  const code = codeFromScan(params.get("code") ?? "") ?? "";
  // A rotating token proves the card was in front of you; a plain username came from a link.
  const inPerson = code.startsWith("p.");
  const [shareBack, setShareBack] = useState(true);
  const connect = useConnect();

  if (!code)
    return (
      <div className="p-6">
        <ErrorNote error="That link has no card in it." />
        <Link to="/home" className="btn btn-secondary mt-4 w-full">
          Go home
        </Link>
      </div>
    );

  return (
    <div className="safe-top flex min-h-dvh flex-col px-5 pb-6 pt-10">
      <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-fill">
        <Icon name="bookmark" size={30} />
      </span>
      <h1 className="mt-4 text-center text-xl font-bold">Save this card?</h1>
      <p className="mt-1 text-center text-sm text-muted">{inPerson ? "Scanned in person" : `@${code}`}</p>
      <div className="mt-8 flex items-center gap-3 rounded-2xl border border-line p-4">
        <span className="flex-1 text-sm">
          <b className="block text-sm">Send my card back</b>
          <span className="text-muted">They get your card too</span>
        </span>
        <Switch on={shareBack} onChange={setShareBack} label="Send my card back" />
      </div>
      <div className="mt-3">
        <ErrorNote error={connect.error} />
      </div>
      <div className="mt-auto flex flex-col gap-2 pt-8">
        <button className="btn btn-primary" disabled={connect.isPending} onClick={() => connect.mutate({ code, via: inPerson ? "qr" : "link", shareBack })}>
          {connect.isPending ? "Saving…" : "Save to wallet"}
        </button>
        <Link to="/home" className="btn">
          Not now
        </Link>
      </div>
    </div>
  );
}
