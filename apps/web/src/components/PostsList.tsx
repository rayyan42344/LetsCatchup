import type { Post } from "@lcu/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "../lib/api";
import { PostCard } from "./PostCard";
import { Empty, ErrorNote, Spinner } from "./ui";

/** One profile's posts that the viewer may see; the author sees all of theirs, each marked with who sees it. */
export function Posts({ username, self, personal, hideNew }: { username: string; self: boolean; personal?: boolean; hideNew?: boolean }) {
  const q = useQuery({ queryKey: ["posts", username], queryFn: () => api<{ posts: Post[] }>(`/posts/by/${encodeURIComponent(username)}`) });
  if (q.isPending) return <Spinner />;
  if (q.error) return <ErrorNote error={q.error} />;
  if (!q.data.posts.length)
    return (
      <Empty
        icon="note"
        title="No posts yet"
        text={
          personal
            ? self
              ? "Share a shop you visited, someone you met or something you bought. Posts start private, so only you see them until you choose."
              : "Posts they share with you or with everyone show here."
            : self
              ? "Share what's fresh today. Posts reach people you met and your followers."
              : "When they post, it shows here and in your home feed if you follow."
        }
        action={
          self && !hideNew && (
            <Link to="/post/new" className="btn-primary mt-2">
              {personal ? "Share an experience" : "New post"}
            </Link>
          )
        }
      />
    );
  return (
    <div className="-mx-4 flex flex-col">
      {self && !hideNew && (
        <Link to="/post/new" className="btn-primary mx-4 mb-2">
          {personal ? "Share an experience" : "New post"}
        </Link>
      )}
      {q.data.posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
    </div>
  );
}
