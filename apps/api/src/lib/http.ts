import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { z } from "zod";

export const fail = (status: 400 | 401 | 403 | 404 | 409 | 413 | 415 | 429 | 503, message: string): never => {
  throw new HTTPException(status, { message });
};

/** Parse a JSON body with a zod schema; a bad body becomes a 400 with the first issue. */
export async function body<S extends z.ZodType>(c: Context, schema: S): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return fail(400, "Expected a JSON body");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(400, issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Invalid body");
  }
  return parsed.data;
}

export const now = () => Date.now();
