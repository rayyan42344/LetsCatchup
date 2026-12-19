"""Builds the two shared demo accounts that sign in with no code: personal@trial.com and business@trial.com.

Run: python3 scripts/demo/build_trial.py
Writes apps/api/migrations/0008_demo_accounts.sql. Their profiles and posts are marked is_demo = 1 like the rest
of the sample content, so scripts/demo/remove.sql takes them away too. The sign-in side is apps/api/src/lib/demo.ts.
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
NOW = 1_797_595_200_000  # 18 Dec 2026, 12:00 UTC
DAY = 86_400_000
U = lambda path: f"unsplash/{path}"
PH = {
    "tea_glasses": U("photo-1555758933-42f41c02c82f"),
    "tea_pour": U("photo-1753719056010-314f9d2b190d"),
    "dates_pot": U("photo-1587409059079-e1f9f840caa0"),
    "lantern": U("photo-1760727466793-5415cfcd8994"),
    "skewers": U("photo-1461530927168-44328109da52"),
    "dunes": U("photo-1553796661-17b7fa359f49"),
}

PERSONAL = {"user": "demo-user-personal", "email": "personal@trial.com", "id": "demo-prof-trial-personal"}
BUSINESS = {"user": "demo-user-business", "email": "business@trial.com", "id": "demo-prof-trial-business"}


def at(days_ago: float) -> int:
    return int(NOW - days_ago * DAY)


def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def row(table: str, values: dict) -> str:
    cols = ", ".join(values)
    vals = ", ".join(v[1:] if isinstance(v, str) and v.startswith("=") else q(v) for v in values.values())
    return f"INSERT INTO {table} ({cols}) VALUES ({vals});"


def user_of(acc: dict) -> str:
    """The account's user id, looked up by email so the profile follows whichever row holds the address."""
    return f"=(SELECT id FROM users WHERE email = {q(acc['email'])})"


P, B = PERSONAL["id"], BUSINESS["id"]
SIDRA = "demo-prof-sidrastreetkitchen"
# Layla is about unique food spots and places to visit (Rev, 19 Dec). 0009_demo_layla_food.sql brings an
# already seeded database up to this; keep the two in step.
LAYLA_POSTS = [
    "Lamb skewers off the charcoal and bread straight from the oven at Sidra Street Kitchen. A family grill at Liwa Festival, and the best thing I ate this week.",
    "Found a lantern workshop tucked inside the Madinat Jumeirah festive market. The whole stall glows after sunset.",
    "Sunrise in the dunes on a small-group trip with Desert Lens Tours. Worth the 4am alarm.",
]
LAYLA_MOMENT = "Lamb straight off the charcoal. Ask for the garlic sauce on the side."
LAYLA_BIO = "New in Dubai. Hunting for unique food spots and places most visitors miss."
out = [
    "-- Two shared demo accounts that sign in with no code, for testers and event visitors.",
    "-- personal@trial.com opens Layla H. (a personal profile); business@trial.com opens Majlis Tea House.",
    "-- Built by scripts/demo/build_trial.py. Profiles and posts are is_demo = 1, so scripts/demo/remove.sql takes them away.",
    "-- Switch the sign-in off with DEMO_LOGIN=off (see DEPLOY.md).",
    "",
]
for acc in (PERSONAL, BUSINESS):
    out.append(f"INSERT OR IGNORE INTO users (id, email, created_at) VALUES ({q(acc['user'])}, {q(acc['email'])}, {at(5)});")

out.append(row("profiles", {
    "id": P, "user_id": user_of(PERSONAL), "kind": "personal", "username": "layla.h", "name": "Layla H.",
    "bio": LAYLA_BIO,
    "card_color": "rose", "auto_accept": 0, "is_demo": 1, "created_at": at(5),
}))
out.append(row("profiles", {
    "id": B, "user_id": user_of(BUSINESS), "kind": "business", "username": "majlisteahouse", "name": "Majlis Tea House",
    "category": "Food",
    "bio": "Karak, Arabic coffee and warm luqaimat, made to order. At the winter markets most evenings, or order ahead.",
    "hours": "Daily, 4pm–midnight", "address": "Al Seef, Bur Dubai", "event_name": "Winter District", "stall": "B2",
    "card_color": "forest", "cover_key": PH["tea_glasses"], "auto_accept": 1, "is_demo": 1, "created_at": at(5),
}))
out.append("")

menu = [
    ("Karak chai", 5),
    ("Saffron karak", 8),
    ("Arabic coffee, dallah for four", 25),
    ("Luqaimat with date syrup", 15),
    ("Mint tea, pot", 18),
    ("Dates box, 250 g", 30),
]
for i, (name, price) in enumerate(menu):
    out.append(row("catalog_items", {"id": f"demo-trial-item-{i}", "profile_id": B, "name": name, "price": price, "currency": "AED", "position": i, "created_at": at(5)}))
out.append("")

# Who each account follows, and who follows them.
for a, b, d in [
    (P, SIDRA, 4), (P, "demo-prof-loomandlantern", 3.5), (P, B, 3), (P, "demo-prof-sara-k", 2.5),
    ("demo-prof-sara-k", P, 2.4), ("demo-prof-sara-k", B, 2), ("demo-prof-adil-m", B, 1.8), (B, "demo-prof-ghaftreepantry", 4.5),
    ("demo-prof-dunebrew", B, 3.2),
]:
    out.append(row("follows", {"follower_profile_id": a, "followed_profile_id": b, "created_at": at(d)}))
out.append("")

# Saved people: met in person at real markets, plus one paper card.
conns = [
    ("demo-trial-conn-0", P, SIDRA, "Liwa Festival", 4),
    ("demo-trial-conn-1", P, "demo-prof-loomandlantern", "Madinat Jumeirah Festive Market", 3.5),
    ("demo-trial-conn-2", P, B, "Winter District", 3),
    ("demo-trial-conn-3", P, "demo-prof-sara-k", "Winter District", 2.5),
    ("demo-trial-conn-4", B, P, "Winter District", 3),
    ("demo-trial-conn-5", B, "demo-prof-sara-k", "Winter District", 2),
    ("demo-trial-conn-6", B, "demo-prof-adil-m", "Winter District", 1.8),
    ("demo-trial-conn-7", B, "demo-prof-ghaftreepantry", "Dubai Shopping Festival", 4.5),
    ("demo-trial-conn-8", "demo-prof-sara-k", B, "Winter District", 2),
    ("demo-trial-conn-9", "demo-prof-adil-m", B, "Winter District", 1.8),
]
for cid, owner, contact, place, d in conns:
    out.append(row("connections", {"id": cid, "owner_profile_id": owner, "contact_profile_id": contact, "status": "accepted", "via": "qr", "met_at": at(d), "place": place, "created_at": at(d)}))
paper = {"name": "Omar R.", "business": "Desert Lens Tours", "title": "Tour guide", "other": "Sunrise dune trips, small groups"}
out.append(row("connections", {"id": "demo-trial-conn-paper", "owner_profile_id": P, "status": "accepted", "via": "paper", "met_at": at(1.5), "place": "Dubai Shopping Festival", "paper": json.dumps(paper), "created_at": at(1.5)}))
out.append("")

# A note on a meeting, so Saved people shows what moments look like.
out.append(row("moments", {"id": "demo-trial-moment-0", "connection_id": "demo-trial-conn-0", "owner_profile_id": P, "text": LAYLA_MOMENT, "product": "Mixed grill plate", "price": 45, "currency": "AED", "chips": "[]", "place": "Liwa Festival", "created_at": at(4)}))
out.append(row("moments", {"id": "demo-trial-moment-1", "connection_id": "demo-trial-conn-1", "owner_profile_id": P, "text": "The blue lantern by the door. Coming back for it.", "chips": "[]", "place": "Madinat Jumeirah Festive Market", "created_at": at(3.5)}))
out.append("")

# Ratings and a finished order, so the business shows reviews and the personal post can show "Ordered".
for rater, v, d in [(P, 95, 2.8), ("demo-prof-sara-k", 90, 1.9), ("demo-prof-adil-m", 86, 1.7)]:
    out.append(row("feelings", {"rater_profile_id": rater, "business_profile_id": B, "value": v, "updated_at": at(d)}))
out.append(row("feelings", {"rater_profile_id": P, "business_profile_id": SIDRA, "value": 92, "updated_at": at(3.9)}))
out.append(row("requests", {"id": "demo-trial-order-0", "kind": "order", "from_profile_id": P, "to_profile_id": B, "status": "done", "item": "Luqaimat with date syrup", "catalog_item_id": "demo-trial-item-3", "quantity": 2, "created_at": at(3.1), "updated_at": at(3)}))
out.append(row("requests", {"id": "demo-trial-order-1", "kind": "order", "from_profile_id": "demo-prof-adil-m", "to_profile_id": B, "status": "pending", "item": "Dates box, 250 g", "catalog_item_id": "demo-trial-item-5", "quantity": 1, "note": "Can I pick it up at the market on Friday?", "created_at": at(0.3), "updated_at": at(0.3)}))
out.append("")

posts = [
    ("demo-trial-post-0", B, "Karak is on from 4pm at Winter District, stall B2. Fresh luqaimat every half hour.", PH["tea_glasses"], "everyone", None, None, 2.2),
    ("demo-trial-post-1", B, "New this week: a box of Khalas dates to take home.", PH["dates_pot"], "everyone", None, "demo-trial-item-5", 1.2),
    ("demo-trial-post-2", P, LAYLA_POSTS[0], PH["skewers"], "everyone", SIDRA, None, 2.9),
    ("demo-trial-post-3", P, LAYLA_POSTS[1], PH["lantern"], "followers", "demo-prof-loomandlantern", None, 3.4),
    ("demo-trial-post-5", P, LAYLA_POSTS[2], PH["dunes"], "everyone", None, None, 1.4),
    ("demo-trial-post-4", "demo-prof-sara-k", "Met the Majlis Tea House team tonight. The saffron karak is the one.", None, "everyone", B, None, 1.9),
]
for pid, author, text, photo, aud, tag, item, d in posts:
    out.append(row("posts", {"id": pid, "author_profile_id": author, "text": text, "photo_key": photo, "catalog_item_id": item, "audience": aud, "tagged_profile_id": tag, "is_demo": 1, "created_at": at(d)}))
out.append("")

(ROOT / "apps/api/migrations/0008_demo_accounts.sql").write_text("\n".join(out))
print("wrote", len(out), "lines")
