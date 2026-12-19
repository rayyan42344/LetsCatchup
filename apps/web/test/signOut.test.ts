import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { signOutNow } from "../src/lib/session";

const signedIn = { user: { id: "u1", email: "personal@trial.com", demo: true }, profiles: [{ id: "p1" }] };

function client() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(["me"], signedIn);
  qc.setQueryData(["posts", "p1"], { posts: [1, 2] });
  return qc;
}

afterEach(() => vi.unstubAllGlobals());

describe("signOutNow", () => {
  it("ends the session on the server, shows nobody signed in and goes back to the start", async () => {
    const fetch = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const qc = client();
    const go = vi.fn();
    await signOutNow(qc, go);
    expect(fetch).toHaveBeenCalledWith("/api/auth/logout", expect.objectContaining({ method: "POST" }));
    expect(qc.getQueryData(["me"])).toEqual({ user: null, profiles: [] });
    expect(qc.getQueryData(["posts", "p1"])).toBeUndefined();
    expect(go).toHaveBeenCalledWith("/");
  });

  it("stops an account check that was already on its way, so it can't sign the person back in", async () => {
    let answer!: (r: Response) => void;
    const fetch = vi.fn((url: string) =>
      url === "/api/auth/me"
        ? new Promise<Response>((r) => (answer = r))
        : Promise.resolve(new Response('{"ok":true}', { status: 200 })),
    );
    vi.stubGlobal("fetch", fetch);
    const qc = client();
    const stale = qc.fetchQuery({
      queryKey: ["me"],
      queryFn: async () => (await (await fetch("/api/auth/me")).json()) as unknown,
      staleTime: 0,
    }).catch(() => null);
    await signOutNow(qc, () => {});
    answer(new Response(JSON.stringify(signedIn), { status: 200 }));
    await stale;
    expect(qc.getQueryData(["me"])).toEqual({ user: null, profiles: [] });
  });

  it("keeps the person signed in and reports the error when the server can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":"Server busy"}', { status: 503 })));
    const qc = client();
    const go = vi.fn();
    await expect(signOutNow(qc, go)).rejects.toThrow("Server busy");
    expect(qc.getQueryData(["me"])).toEqual(signedIn);
    expect(go).not.toHaveBeenCalled();
  });
});
