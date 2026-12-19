import { z } from "zod";
import {
  CARD_COLORS,
  CARD_LAYOUTS,
  DELIVERY_MODES,
  MOMENT_VISIBILITY,
  ORDER_MODES,
  PARTNER_KINDS,
  POST_AUDIENCES,
  PROFILE_KINDS,
  REACTION_EMOJIS,
  REPORT_TARGETS,
  SHAREABLE_FIELDS,
  VISIBILITY,
} from "./core";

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

export const profileUpdateSchema = profileInputSchema
  .partial()
  .omit({ kind: true })
  .extend({
    /** An uploaded photo key, or null to remove it. */
    logoKey: z.string().max(200).nullable().optional(),
    coverKey: z.string().max(200).nullable().optional(),
    /** Business only: an uploaded image of their own card design, or null to go back to the built-in card. */
    cardImageKey: z.string().max(200).nullable().optional(),
  });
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
  title: optionalText(80),
  whatsapp: optionalText(30),
  website: optionalText(200),
  instagram: optionalText(60),
  address: optionalText(200),
  other: optionalText(300),
  place: optionalText(120),
  clientId: z.string().max(64).optional(),
});

export const MOMENT_KINDS = ["note", "photo", "price", "selfie", "voice", "video"] as const;

export const momentSchema = z.object({
  connectionId: z.string().min(1).max(64),
  text: optionalText(1000),
  product: optionalText(120),
  price: z.number().nonnegative().max(1e9).optional(),
  currency: z.string().trim().length(3).toUpperCase().optional(),
  photoKey: optionalText(200),
  selfieKey: optionalText(200),
  audioKey: optionalText(200),
  videoKey: optionalText(200),
  visibility: z.enum(MOMENT_VISIBILITY).default("private"),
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

export const feelingSchema = z.object({ value: z.number().int().min(0).max(100) });

export const reactionSchema = z.object({ emoji: z.enum(REACTION_EMOJIS) });

export const postSchema = z
  .object({
    text: optionalText(1000),
    photoKey: optionalText(200),
    catalogItemId: optionalText(64),
    /** Left out: private for a personal profile, everyone for a business. */
    audience: z.enum(POST_AUDIENCES).optional(),
    /** Username of the one shop, business or person the post is about. */
    tag: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^@?[a-z0-9._]{1,30}$/, "That isn't a username")
      .transform((u) => u.replace(/^@/, ""))
      .optional(),
  })
  .refine((p) => p.text || p.photoKey || p.catalogItemId, "Add some text, a photo or a menu item");

const toUsername = z.string().trim().toLowerCase().min(1).max(30);

export const orderRequestSchema = z.object({
  kind: z.literal("order"),
  to: toUsername,
  catalogItemId: optionalText(64),
  postId: optionalText(64),
  item: optionalText(120),
  mode: z.enum(ORDER_MODES).default("same"),
  quantity: z.number().int().min(1).max(999).default(1),
  delivery: z.enum(DELIVERY_MODES).default("collect"),
  giftWrap: z.boolean().default(false),
  note: optionalText(1000),
  clientId: z.string().max(64).optional(),
});

export const partnerRequestSchema = z.object({
  kind: z.literal("partner"),
  to: toUsername,
  partnerKind: z.enum(PARTNER_KINDS),
  note: z.string().trim().min(1, "Add a note so they know what you have in mind").max(1000),
  clientId: z.string().max(64).optional(),
});

export const newRequestSchema = z.discriminatedUnion("kind", [orderRequestSchema, partnerRequestSchema]);
export type NewRequestInput = z.input<typeof newRequestSchema>;

export const requestStatusSchema = z.object({ status: z.enum(["accepted", "declined", "done", "cancelled"]) });

export const requestMessageSchema = z
  .object({
    text: optionalText(2000),
    deliveryFee: z.number().nonnegative().max(1e6).optional(),
    currency: z.string().trim().length(3).toUpperCase().optional(),
    paymentLink: z
      .url({ protocol: /^https$/, error: "Use an https link" })
      .max(500)
      .optional(),
  })
  .refine((m) => m.text || m.deliveryFee !== undefined || m.paymentLink, "Write a message");

export const chatStartSchema = z.object({ to: usernameSchema });
export const chatMessageSchema = z.object({ text: z.string().trim().min(1, "Write a message").max(2000) });

export const reportSchema = z.object({
  targetType: z.enum(REPORT_TARGETS),
  targetId: z.string().trim().min(1).max(64),
  reason: z.string().trim().min(1, "Say what is wrong").max(500),
});

/* ---------- Shapes the API returns ---------- */

