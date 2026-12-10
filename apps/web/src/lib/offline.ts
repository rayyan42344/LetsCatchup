import type { ConnectInput, MomentInput } from "@lcu/shared";
import Dexie, { type Table } from "dexie";
import { api, isNetworkError } from "./api";

/**
 * Scans and moments made without signal wait here and are sent when the phone is back online.
 * Each carries a clientId, so the server ignores a retry it already stored.
 */
interface Outbox {
  id?: number;
  profileId: string;
  kind: "connect" | "moment";
  payload: ConnectInput | (MomentInput & { localConnectionKey?: string });
  /** For a connect: a key that queued moments use until the real connection id is known. */
  localKey?: string;
  createdAt: number;
}

class OfflineDb extends Dexie {
  outbox!: Table<Outbox, number>;
  constructor() {
    super("letscatchup");
    this.version(1).stores({ outbox: "++id, profileId, kind, localKey" });
  }
}

export const db = new OfflineDb();

export const newClientId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export async function queueConnect(profileId: string, payload: ConnectInput) {
  const localKey = `local:${payload.clientId ?? newClientId()}`;
  await db.outbox.add({ profileId, kind: "connect", payload, localKey, createdAt: Date.now() });
  return localKey;
}

export async function queueMoment(profileId: string, payload: MomentInput) {
  await db.outbox.add({ profileId, kind: "moment", payload, createdAt: Date.now() });
}

export const pendingCount = () => db.outbox.count();

let syncing = false;

/** Sends queued items in order. Returns how many were sent. */
export async function syncOutbox(activeProfileId: string | null): Promise<number> {
  if (syncing || !navigator.onLine || !activeProfileId) return 0;
  syncing = true;
  let sent = 0;
  try {
    const items = await db.outbox.where("profileId").equals(activeProfileId).sortBy("createdAt");
    const resolved = new Map<string, string>();
    for (const item of items) {
      try {
        if (item.kind === "connect") {
          const r = await api<{ entry: { id: string } }>("/connections", { body: item.payload });
          if (item.localKey) resolved.set(item.localKey, r.entry.id);
        } else {
          const p = { ...(item.payload as MomentInput) };
          if (p.connectionId.startsWith("local:")) {
            const real = resolved.get(p.connectionId);
            if (!real) continue; // its scan has not synced yet
            p.connectionId = real;
          }
          await api("/moments", { body: p });
        }
        await db.outbox.delete(item.id!);
        sent++;
      } catch (e) {
        if (isNetworkError(e)) break; // still offline: try again later
        await db.outbox.delete(item.id!); // the server refused it; do not retry forever
        console.warn("Dropped a queued item the server refused", e);
      }
    }
  } finally {
    syncing = false;
  }
  return sent;
}
