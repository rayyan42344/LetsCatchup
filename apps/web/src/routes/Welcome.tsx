import { Link } from "react-router";
import { Icon } from "../components/Icon";

export default function Welcome() {
  return (
    <div className="safe-top safe-bottom mx-auto flex min-h-full max-w-[480px] flex-col px-6 pb-8 pt-3">
      <div className="flex h-11 items-center gap-2.5">
        <img src="/brand/lockup-light.svg" alt="LetsCatchup" className="block h-7 w-auto" />
      </div>

      <div className="relative flex flex-1 items-center justify-center py-8" aria-hidden>
        <div className="absolute h-40 w-64 -translate-x-4 -translate-y-8 -rotate-6 rounded-[18px] bg-fill" />
        <div className="relative w-[290px] rounded-[18px] border border-line bg-white p-5 shadow-[0_12px_32px_rgba(0,0,0,.10)]">
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-full bg-fill font-bold">HH</span>
            <div>
              <div className="font-semibold">Hill Honey Co.</div>
              <div className="text-[13px] text-muted">Raw honey · Sunday Farmers Market</div>
            </div>
          </div>
          <div className="mt-3 flex gap-1.5">
            <span className="badge-met">
              <Icon name="people" size={14} />
              Met in person
            </span>
            <span className="badge-verified">Verified</span>
          </div>
          <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-wash p-2.5">
            <span className="size-11 shrink-0 rounded-lg bg-fill" />
            <div className="text-[13px]">
              <div className="font-semibold">Your moment, 14 Dec</div>
              <div className="text-muted">Wildflower 500 g, 10% off</div>
            </div>
          </div>
        </div>
      </div>

      <h1 className="text-[30px] font-bold leading-9 tracking-tight">Every card keeps the moment you met</h1>
      <p className="mb-5 mt-3 text-base text-muted">
        Swap cards with shops, stalls and people, remember who they were, and grow your network.
      </p>
      <Link to="/signin" className="btn-primary w-full">
        Continue with email
      </Link>
      <p className="mt-4 text-center text-xs text-muted">No password needed. We email you a 6-digit code.</p>
    </div>
  );
}
