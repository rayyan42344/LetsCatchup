const PROFILE_KEY = "lcu.activeProfile";

export const activeProfile = {
  get: () => {
    try {
      return localStorage.getItem(PROFILE_KEY);
    } catch {
      return null;
    }
  },
  set: (id: string | null) => {
    try {
      if (id) localStorage.setItem(PROFILE_KEY, id);
      else localStorage.removeItem(PROFILE_KEY);
    } catch {
      /* storage can be unavailable in private modes */
    }
  },
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** True when the request never reached the server (offline or flaky signal). */
export const isNetworkError = (e: unknown) => e instanceof TypeError || (e instanceof ApiError && e.status === 0);

export async function api<T>(path: string, init: { method?: string; body?: unknown; raw?: BodyInit; contentType?: string } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const profile = activeProfile.get();
  if (profile) headers["X-Profile-Id"] = profile;
  let body: BodyInit | undefined;
  if (init.raw !== undefined) {
    body = init.raw;
    if (init.contentType) headers["Content-Type"] = init.contentType;
  } else if (init.body !== undefined) {
    body = JSON.stringify(init.body);
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`/api${path}`, { method: init.method ?? (body ? "POST" : "GET"), headers, body, credentials: "same-origin" });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

/** Where a stored photo loads from. Demo photos ("unsplash/…") load straight from Unsplash's image server. */
export const mediaUrl = (key?: string) =>
  !key ? undefined : key.startsWith("unsplash/") ? `https://images.unsplash.com/${key.slice(9)}?auto=format&fit=crop&w=900&q=75` : `/api/media/${key}`;
