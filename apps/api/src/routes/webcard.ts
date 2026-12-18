import { initials, type PublicProfile } from "@lcu/shared";
import { Hono } from "hono";
import type { AppEnv } from "../env";
import { getProfileByUsername, profileStats, toPublic } from "../lib/profiles";
import { APP_ICON_SVG } from "../brand";

const esc = (s: string | undefined | null) =>
  (s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

const CARD: Record<string, { bg: string; fg: string; logoBg: string; logoFg: string }> = {
  spice: { bg: "#8A4600", fg: "#FFFFFF", logoBg: "#FFEFD9", logoFg: "#8A4600" },
  ink: { bg: "#0A0A0A", fg: "#FFFFFF", logoBg: "#FFFFFF", logoFg: "#0A0A0A" },
  ocean: { bg: "#1A56C4", fg: "#FFFFFF", logoBg: "#FFFFFF", logoFg: "#1A56C4" },
  forest: { bg: "#1F5C3A", fg: "#FFFFFF", logoBg: "#E6F2EA", logoFg: "#1F5C3A" },
  rose: { bg: "#9C2C55", fg: "#FFFFFF", logoBg: "#FBE6EE", logoFg: "#9C2C55" },
  paper: { bg: "#F4F1EA", fg: "#0A0A0A", logoBg: "#0A0A0A", logoFg: "#FFFFFF" },
};

const digits = (s: string) => s.replace(/[^\d+]/g, "");

function vcard(p: PublicProfile) {
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${p.name}`, `ORG:${p.kind === "personal" ? "" : p.name}`];
  if (p.category) lines.push(`TITLE:${p.category}`);
  if (p.contact.phone) lines.push(`TEL;TYPE=CELL:${digits(p.contact.phone)}`);
  if (p.contact.whatsapp && p.contact.whatsapp !== p.contact.phone) lines.push(`TEL;TYPE=WHATSAPP:${digits(p.contact.whatsapp)}`);
  if (p.contact.email) lines.push(`EMAIL:${p.contact.email}`);
  if (p.contact.website) lines.push(`URL:${p.contact.website}`);
  if (p.contact.address) lines.push(`ADR:;;${p.contact.address.replace(/[;\n]/g, " ")};;;;`);
  lines.push(`NOTE:Saved from LetsCatchup @${p.username}`, "END:VCARD");
  return lines.map((l) => l.replace(/\r?\n/g, " ")).join("\r\n");
}

function page(origin: string, p: PublicProfile, saveCode: string, fromQr: boolean, menu: { name: string; price?: number; currency?: string }[]) {
  const c = CARD[p.cardColor] ?? CARD.ocean!;
  const url = `${origin}/u/${p.username}`;
  const wa = p.contact.whatsapp ? `https://wa.me/${digits(p.contact.whatsapp).replace(/^\+/, "")}` : null;
  const tel = p.contact.phone ? `tel:${digits(p.contact.phone)}` : null;
  const where = [p.stall, p.eventName].filter(Boolean).join(" · ");
  const desc = [p.category, where].filter(Boolean).join(" · ") || `${p.name} on LetsCatchup`;
  const money = (n?: number, cur?: string) =>
    n === undefined ? "" : new Intl.NumberFormat("en", { style: "currency", currency: cur ?? "AED", maximumFractionDigits: 2 }).format(n);
  // A business's own card design, if it uploaded one (only plain uploaded photos, served from this site).
  const ownCard = p.kind !== "personal" && p.cardImageKey?.startsWith("p/") ? p.cardImageKey : undefined;
  const hidden = p.hiddenFields.length
    ? `<p class="note">More contact details are shared once ${esc(p.name)} accepts you in the app.</p>`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(p.name)} · LetsCatchup</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(p.name)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}"><meta property="og:type" content="profile">
<meta name="theme-color" content="#FFFFFF">
<style>
*{box-sizing:border-box}body{margin:0;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;color:#0A0A0A;background:#fff}
main{max-width:440px;margin:0 auto;padding:16px 20px 40px;display:flex;flex-direction:column;gap:14px}
.app{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid #DBDBDB;border-radius:12px;font-size:14px}
.app b{display:block}.mark{width:32px;height:32px;border-radius:8px;overflow:hidden;flex:none}.mark svg{display:block;width:100%;height:100%}
.card{border-radius:18px;padding:20px;background:${c.bg};color:${c.fg};display:flex;flex-direction:column;gap:14px}
.logo{width:56px;height:56px;border-radius:14px;background:${c.logoBg};color:${c.logoFg};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:20px;flex:none}
.row{display:flex;gap:12px;align-items:center}h1{margin:0;font-size:20px;line-height:1.25}.sub{opacity:.9;font-size:14px}
.btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;border-radius:10px;font-weight:600;text-decoration:none;font-size:15px;padding:0 16px}
.pri{background:#1F66E5;color:#fff}.sec{background:#EFEFEF;color:#0A0A0A}.btns{display:flex;gap:8px}.btns .btn{flex:1}
h2{font-size:16px;margin:8px 0 4px}.item{display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid #EFEFEF}
.note{font-size:14px;color:#737373;margin:0}.foot{font-size:12px;color:#737373;text-align:center}
.bio{margin:0;font-size:15px}
.cardimg{display:block;width:100%;height:auto;border-radius:18px;background:#EFEFEF;box-shadow:0 10px 24px rgba(0,0,0,.14)}.muted{color:#737373;opacity:1}
</style></head><body><main>
<div class="app"><span class="mark" aria-hidden="true">${APP_ICON_SVG}</span><span style="flex:1">Save this card with your own photo and notes in <b>LetsCatchup</b></span><a class="btn pri" style="min-height:36px;font-size:13px" href="${esc(`/save?code=${encodeURIComponent(saveCode)}&u=${encodeURIComponent(p.username)}${fromQr ? "&via=qr" : ""}`)}">Save in app</a></div>
${
  ownCard
    ? `<img class="cardimg" src="/api/media/${esc(ownCard)}" alt="${esc(p.name)} business card">
<div><h1>${esc(p.name)}</h1>${p.category ? `<div class="sub muted">${esc(p.category)}</div>` : ""}</div>`
    : `<section class="card" aria-label="Business card">
<div class="row"><span class="logo" aria-hidden="true">${esc(initials(p.name))}</span><div><h1>${esc(p.name)}</h1>${p.category ? `<div class="sub">${esc(p.category)}</div>` : ""}</div></div>
${where || p.hours ? `<div class="sub">${esc(where)}${where && p.hours ? "<br>" : ""}${esc(p.hours)}</div>` : ""}
</section>`
}
${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ""}
<a class="btn pri" href="/u/${esc(p.username)}/contact.vcf">Save contact</a>
<div class="btns">${wa ? `<a class="btn sec" href="${esc(wa)}" rel="noopener">WhatsApp</a>` : ""}${tel ? `<a class="btn sec" href="${esc(tel)}">Call</a>` : ""}${p.contact.instagram ? `<a class="btn sec" href="https://instagram.com/${esc(p.contact.instagram.replace(/^@/, ""))}" rel="noopener">Instagram</a>` : ""}</div>
${hidden}
${menu.length ? `<h2>Menu</h2>${menu.map((m) => `<div class="item"><span>${esc(m.name)}</span><b>${esc(money(m.price, m.currency))}</b></div>`).join("")}` : ""}
<p class="foot">Shared with LetsCatchup · @${esc(p.username)}</p>
</main></body></html>`;
}

export const webcard = new Hono<AppEnv>()
  .get("/:username/contact.vcf", async (c) => {
    const row = await getProfileByUsername(c.env, c.req.param("username"));
    if (!row) return c.notFound();
    const p = toPublic(row, "none");
    return c.body(vcard(p), 200, {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="${p.username}.vcf"`,
    });
  })
  .get("/:username", async (c) => {
    const row = await getProfileByUsername(c.env, c.req.param("username"));
    if (!row) return c.html("<!doctype html><title>Not found</title><p style='font-family:system-ui;padding:24px'>This card does not exist.</p>", 404);
    const p = toPublic(row, "none", await profileStats(c.env, row.id));
    const { results } = await c.env.DB.prepare("SELECT name, price, currency FROM catalog_items WHERE profile_id = ? ORDER BY position LIMIT 30")
      .bind(row.id)
      .all<{ name: string; price: number | null; currency: string | null }>();
    const token = c.req.query("t");
    const saveCode = token && token.startsWith("p.") ? token : p.username;
    // Printed business QR codes carry ?via=qr, so a scan of one counts as being there.
    const fromQr = c.req.query("via") === "qr" && row.kind !== "personal";
    return c.html(
      page(new URL(c.req.url).origin, p, saveCode, fromQr, results.map((r) => ({ name: r.name, price: r.price ?? undefined, currency: r.currency ?? undefined }))),
      200,
      { "Cache-Control": "public, max-age=60", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" },
    );
  });
