import type { Post } from "@lcu/shared/core";
import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { mediaUrl } from "../lib/api";
import { Icon } from "./Icon";
import { PostCard } from "./PostCard";

const AUDIENCE_ICON = { private: "lock", followers: "people", met: "people", everyone: "globe" } as const;
const AUDIENCE_LABEL = { private: "Only you", followers: "Followers", met: "People you met", everyone: "Everyone" } as const;

/**
 * Posts as a 3-column grid of square tiles, like a photo profile. Tapping one opens them all
 * full size from that post on; the open post is kept in the address, so Back closes it.
 */
export function PostGrid({ posts, showAudience, param = "post", wide }: { posts: Post[]; showAudience?: boolean; param?: string; /** Five columns on a laptop, for a full-width page. */ wide?: boolean }) {
  const [params, setParams] = useSearchParams();
  const open = params.get(param);
  const index = open ? posts.findIndex((p) => p.id === open) : -1;
  return (
    <>
      <ul className={`grid grid-cols-3 gap-0.5 lg:gap-1 ${wide ? "lg:grid-cols-5" : ""}`} aria-label="Posts">
        {posts.map((p) => {
          const photo = p.photoKey ?? p.item?.photoKey;
          return (
            <li key={p.id}>
              <button
                className="relative block aspect-square w-full overflow-hidden bg-fill text-left active:opacity-80"
                aria-label={`Open post${p.text ? `: ${p.text.slice(0, 60)}` : ""}`}
                onClick={() => setParams((prev) => { const n = new URLSearchParams(prev); n.set(param, p.id); return n; })}
              >
                {photo ? (
                  <img src={mediaUrl(photo)} alt="" className="size-full object-cover" loading="lazy" />
                ) : (
                  <span className="flex size-full items-center justify-center p-2.5 text-center text-[13px] font-semibold leading-snug text-ink">
                    <span className="line-clamp-5 break-words">{p.text ?? p.item?.name ?? ""}</span>
                  </span>
                )}
                {showAudience && p.mine && (
                  <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-black/55 text-white">
                    <Icon name={AUDIENCE_ICON[p.audience] ?? "globe"} size={14} label={AUDIENCE_LABEL[p.audience] ?? p.audience} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {index >= 0 && <PostViewer posts={posts} start={index} />}
    </>
  );
}

/** Every post of the grid at full size, opened at the tapped one; scroll on for the rest. */
function PostViewer({ posts, start }: { posts: Post[]; start: number }) {
  const nav = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>(`[data-i="${start}"]`);
    if (el && box.current) box.current.scrollTop = el.offsetTop - 56;
    // The page underneath keeps its place while the viewer is open.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label="Posts" className="fixed inset-0 z-40 lg:bg-black/60 lg:px-6 lg:py-6" onClick={(e) => e.target === e.currentTarget && nav(-1)}>
    <div ref={box} className="relative mx-auto h-full max-w-[480px] overflow-y-auto overscroll-contain bg-white pb-[calc(16px+env(safe-area-inset-bottom))] lg:max-w-[560px] lg:rounded-2xl">
      <header className="safe-top sticky top-0 z-10 border-b-[0.5px] border-line bg-white">
        <div className="flex h-14 items-center gap-1 px-2">
          <button className="icon-btn" aria-label="Back" onClick={() => nav(-1)}>
            <Icon name="left" />
          </button>
          <h1 className="flex-1 text-[17px] font-bold">Posts</h1>
        </div>
      </header>
      {posts.map((p, i) => (
        <div key={p.id} data-i={i}>
          <PostCard post={p} />
        </div>
      ))}
    </div>
    </div>
  );
}
