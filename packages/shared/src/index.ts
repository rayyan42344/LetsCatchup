import { z } from "zod";
import { CARD_COLORS, CARD_LAYOUTS, PROFILE_KINDS, SHAREABLE_FIELDS, VISIBILITY } from "./core";

export * from "./core";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "At least 3 characters")
  .max(30, "At most 30 characters")
  .regex(/^[a-z0-9._]+$/, "Use letters, numbers, dots and underscores")
  .refine((v) => !/^[._]|[._]$/.test(v), "Cannot start or end with a dot or underscore");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const visibilityMapSchema = z.record(z.enum(SHAREABLE_FIELDS), z.enum(VISIBILITY));
export const profileInputSchema = z.object({
  kind: z.enum(PROFILE_KINDS),
  username: usernameSchema,
  name: z.string().trim().min(1, "Add a name").max(80),
  category: optionalText(60),
  bio: optionalText(300),
  phone: optionalText(30),
  whatsapp: optionalText(30),
  email: z.union([z.email().max(120), z.literal("")]).optional().transform((v) => (v ? v : undefined)),
  website: optionalText(200),
  instagram: optionalText(60),
  address: optionalText(200),
  hours: optionalText(120),
  eventName: optionalText(80),
  stall: optionalText(30),
  cardColor: z.enum(CARD_COLORS).optional(),
  cardLayout: z.enum(CARD_LAYOUTS).optional(),
  visibility: visibilityMapSchema.optional(),
  autoAccept: z.boolean().optional(),
});
export type ProfileInput = z.input<typeof profileInputSchema>;

export const profileUpdateSchema = profileInputSchema.partial().omit({ kind: true });
export type ProfileUpdate = z.input<typeof profileUpdateSchema>;

export const requestCodeSchema = z.object({ email: z.email().trim().toLowerCase().max(120) });
export const verifyCodeSchema = z.object({
  email: z.email().trim().toLowerCase().max(120),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const SCAN_VIA = ["qr", "nfc", "search", "link", "paper"] as const;

export const connectSchema = z.object({
  /** A username, or a rotating personal QR token. */
  code: z.string().trim().min(3).max(200),
  via: z.enum(SCAN_VIA).default("qr"),
  shareBack: z.boolean().default(true),
  place: optionalText(120),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  metAt: z.number().int().positive().optional(),
  clientId: z.string().max(64).optional(),
});
export type ConnectInput = z.input<typeof connectSchema>;

export const paperContactSchema = z.object({
  name: z.string().trim().min(1).max(80),
  business: optionalText(80),
  phone: optionalText(30),
  email: optionalText(120),
  place: optionalText(120),
  clientId: z.string().max(64).optional(),
});

export const MOMENT_KINDS = ["note", "photo", "price"] as const;

export const momentSchema = z.object({
  connectionId: z.string().min(1).max(64),
  text: optionalText(1000),
  product: optionalText(120),
  price: z.number().nonnegative().max(1e9).optional(),
  currency: z.string().trim().length(3).toUpperCase().optional(),
  photoKey: optionalText(200),
  chips: z.array(z.string().max(30)).max(8).default([]),
  place: optionalText(120),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  remindAt: z.number().int().positive().optional(),
  clientId: z.string().max(64).optional(),
});
export type MomentInput = z.input<typeof momentSchema>;

export const catalogItemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  price: z.number().nonnegative().max(1e9).optional(),
  currency: z.string().trim().length(3).toUpperCase().optional(),
  photoKey: optionalText(200),
});

/* ---------- Shapes the API returns ---------- */

