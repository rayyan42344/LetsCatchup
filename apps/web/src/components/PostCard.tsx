import type { Post } from "@lcu/shared/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { api, mediaUrl } from "../lib/api";
import { money, timeAgo } from "../lib/format";
import { ProfileAvatar } from "./contact";
import { Icon } from "./Icon";
import { ReportSheet } from "./Report";
import { Sheet, SheetButton } from "./Sheet";
import { toast } from "./ui";

/** One post from a business: who, when, text, photo or menu item, and Order straight from it. */
export function PostCard({ post }: { post: Post }) {
  const qc = useQueryClient();
  const [sheet, setSheet] = useState<null | "more" | "report">(null);
  const remove = useMutation({
    mutationFn: () => api(`/posts/${post.id}`, { method: "DELETE" }),
    onSuccess: () => {
      setSheet(null);
      qc.invalidateQueries({ queryKey: ["posts"] });
      qc.invalidateQueries({ queryKey: ["feed"] });
      toast("Post deleted");
    },
  });
  const photo = post.photoKey ?? post.item?.photoKey;
  const orderTo = `/order/${post.author.username}?post=${encodeURIComponent(post.id)}${post.item ? `&item=${encodeURIComponent(post.item.id)}` : ""}`;
  return (
    <article className="border-b border-line pb-3">
      <div className="flex items-center gap-2.5 px-4 py-2.5">
        <Link to={`/p/${post.author.username}`} className="flex min-w-0 flex-1 items-center gap-2.5">
          <ProfileAvatar profile={post.author} name={post.author.name} size={36} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{post.author.name}</span>
            <span className="block text-xs text-muted">
              {timeAgo(post.createdAt)}
              {post.author.category ? ` · ${post.author.category}` : ""}
            </span>
          </span>
        </Link>
        <button className="icon-btn" aria-label="Post options" onClick={() => setSheet("more")}>
          <Icon name="more" />
        </button>
      </div>
      {photo && <img src={mediaUrl(photo)} alt={post.item?.name ?? ""} className="aspect-square w-full bg-fill object-cover" loading="lazy" />}
      <div className="flex flex-col gap-2 px-4 pt-2.5">
        {post.item && (
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold">{post.item.name}</span>
            {post.item.price !== undefined && <span className="font-bold">{money(post.item.price, post.item.currency)}</span>}
          </div>
        )}
        {post.text && <p className="whitespace-pre-wrap text-[15px]">{post.text}</p>}
        {!post.mine && (
          <Link to={orderTo} className="btn-primary mt-1 h-10 self-start px-5 text-sm">
            <Icon name="receipt" size={18} />
            Order
          </Link>
        )}
      </div>
      {sheet === "more" && (
        <Sheet onClose={() => setSheet(null)}>
          {post.mine ? (
            <SheetButton danger onClick={() => remove.mutate()} disabled={remove.isPending}>
              <Icon name="trash" />
              {remove.isPending ? "Deleting…" : "Delete post"}
            </SheetButton>
          ) : (
            <>
              <SheetButton onClick={() => setSheet(null)}>
                <Link to={`/p/${post.author.username}`} className="flex w-full items-center gap-3.5">
                  <Icon name="store" />
                  Open {post.author.name}
                </Link>
              </SheetButton>
              <SheetButton onClick={() => setSheet("report")}>
                <Icon name="flag" />
                Report post
              </SheetButton>
            </>
          )}
        </Sheet>
      )}
      {sheet === "report" && <ReportSheet targetType="post" targetId={post.id} name={post.author.name} onClose={() => setSheet(null)} />}
    </article>
  );
}
