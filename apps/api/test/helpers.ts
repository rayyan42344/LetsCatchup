import { expect } from "vitest";

export const BASE = process.env.API_URL;
export const uniq = () => Math.random().toString(36).slice(2, 8);

export class Client {
  cookie = "";
  profileId = "";
  username = "";
  async call<T = any>(method: string, path: string, body?: unknown, extra: Record<string, string> = {}) {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (this.cookie) headers.Cookie = this.cookie;
    if (this.profileId) headers["X-Profile-Id"] = this.profileId;
    Object.assign(headers, extra);
    const res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0]!;
    const text = await res.text();
    let json: T;
    try {
      json = JSON.parse(text);
    } catch {
      json = text as T;
    }
    return { status: res.status, json, headers: res.headers };
  }
  async upload(type: string, bytes: number | Uint8Array) {
    const data = typeof bytes === "number" ? new Uint8Array(bytes).fill(7) : bytes;
    const res = await fetch(BASE + "/api/media", { method: "POST", headers: { "Content-Type": type, Cookie: this.cookie }, body: data });
    const json: any = await res.json().catch(() => null);
    return { status: res.status, key: json?.key as string | undefined, json };
  }
  async signIn(email: string) {
    const r = await this.call("POST", "/api/auth/request-code", { email });
    expect(r.status).toBe(200);
    const v = await this.call("POST", "/api/auth/verify", { email, code: r.json.devCode });
    expect(v.status).toBe(200);
  }
  async createProfile(input: Record<string, unknown>) {
    const r = await this.call("POST", "/api/profiles", input);
    expect(r.status).toBe(201);
    this.profileId = r.json.profile.id;
    this.username = r.json.profile.username;
    return r.json.profile;
  }
  /** Signs in a fresh account and makes one profile. */
  static async make(kind: "personal" | "business" | "home", name: string, extra: Record<string, unknown> = {}) {
    const c = new Client();
    const u = uniq();
    await c.signIn(`${kind}-${u}@example.com`);
    await c.createProfile({ kind, username: `${kind.slice(0, 3)}_${u}`, name, ...extra });
    return c;
  }
}
