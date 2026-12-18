"""Builds the demo content migration and its removal script.

Run: python3 scripts/demo/build_seed.py
Writes apps/api/migrations/0005_demo_content.sql and scripts/demo/remove.sql.
Every demo profile and post has is_demo = 1. Photos are free Unsplash images listed in scripts/demo/PHOTOS.md.
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
NOW = 1_797_336_000_000  # 15 Dec 2026, 12:00 UTC
DAY = 86_400_000
REV = "rayyan"  # Rev's own account; only gets two posts and a few rows that point at demo businesses.


def at(days_ago: float) -> int:
    return int(NOW - days_ago * DAY)


def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


U = lambda pid: f"unsplash/{pid}"
PH = {
    "spice_shelf": U("photo-1653752859618-4e9f3084c0f4"),
    "spice_baskets": U("photo-1681686587176-d0e1a37edd47"),
    "green_ceramics": U("photo-1761210719325-283557e92487"),
    "market_tents": U("photo-1770129157442-5f080cacf11c"),
    "arabic_coffee": U("photo-1658416439082-02fdbf7fb61c"),
    "festive_stall": U("photo-1765400122871-cfa40ca51ee6"),
    "dunes": U("photo-1553796661-17b7fa359f49"),
    "scarves": U("photo-1744161116428-5ba8e96c8ee2"),
    "skewers": U("photo-1461530927168-44328109da52"),
    "shawls": U("photo-1756752945253-d82a638c2d51"),
    "camel": U("photo-1764729814801-b6eb041a7085"),
    "henna": U("reserve/Ceszw9OoQD6rwMhfDl9R_render0006.jpg"),
    "dates_pot": U("photo-1587409059079-e1f9f840caa0"),
    "camera_gear": U("photo-1619644213422-44a8c6f01d4a"),
    "lantern": U("photo-1760727466793-5415cfcd8994"),
    "tea_glasses": U("photo-1555758933-42f41c02c82f"),
    "tea_pour": U("photo-1753719056010-314f9d2b190d"),
    "perfume": U("photo-1758225502621-9102d2856dc8"),
    "camera": U("photo-1651011522037-6da79fb47eed"),
}

# username: kind, name, category, bio, event, stall, hours, colour, cover, days since joining
PROFILES = {
    "dunebrew": ("business", "Dunebrew Coffee Cart", "Food", "Arabic coffee, karak and saffron milk, poured from a cart. Weekends at the winter markets.", "Winter District", "C4", "Fri–Sun, 4pm–11pm", "spice", "arabic_coffee", 30),
    "sidrastreetkitchen": ("business", "Sidra Street Kitchen", "Food", "Charcoal grill, fresh bread and lamb skewers. Family recipes, cooked to order.", "Liwa Festival", "F12", "Daily, 5pm till late", "ink", "skewers", 28),
    "loomandlantern": ("business", "Loom & Lantern", "Crafts", "Hand-cut lanterns, glazed bowls and small things for the home.", "Madinat Jumeirah Festive Market", "B7", "Daily, 4pm–11pm", "forest", "lantern", 26),
    "noorthreads": ("business", "Noor Threads", "Fashion", "Light scarves and patterned shawls, sewn in small batches.", "Dubai Shopping Festival", None, None, "rose", "shawls", 24),
    "hennabymaya": ("business", "Henna by Maya", "Beauty", "Simple and bridal henna. Walk-ins welcome at the market.", "Madinat Jumeirah Festive Market", "B2", "Daily, 5pm–10pm", "rose", "henna", 22),
    "ghaftreepantry": ("business", "Ghaf Tree Pantry", "Food", "Dates, spices and loomi from small farms. Ask for a taste before you buy.", "Liwa Festival", "F3", "Daily, 3pm–11pm", "paper", "spice_baskets", 27),
    "framesbyomar": ("business", "Frames by Omar", "Services", "Freelance photographer. Product shoots for small sellers and market stalls.", None, None, "By appointment", "ocean", "camera_gear", 20),
    "sara.k": ("personal", "Sara K.", None, "Weekend market regular. Always looking for good coffee.", None, None, None, "ocean", None, 18),
    "adil.m": ("personal", "Adil M.", None, "Eats first, asks questions later.", None, None, None, "ocean", None, 15),
}

FOLLOWS = {
    "sara.k": ["dunebrew", "loomandlantern", "ghaftreepantry", "noorthreads", REV],
    "adil.m": ["sidrastreetkitchen", "dunebrew", "framesbyomar", "sara.k", REV],
    "framesbyomar": ["sidrastreetkitchen", "noorthreads", REV],
    "dunebrew": ["ghaftreepantry", "loomandlantern"],
    "loomandlantern": ["noorthreads", "hennabymaya", REV],
    "noorthreads": ["hennabymaya", "loomandlantern"],
    "hennabymaya": ["noorthreads"],
    "ghaftreepantry": ["sidrastreetkitchen", "dunebrew"],
    "sidrastreetkitchen": ["ghaftreepantry", REV],
}

# How each visitor felt about a business, on the app's 0–100 slider. Under 60 counts as not good.
FEELINGS = {
    "dunebrew": {"sara.k": 92, "adil.m": 58, REV: 96, "ghaftreepantry": 84},
    "sidrastreetkitchen": {"adil.m": 95, "framesbyomar": 88, "sara.k": 74, "ghaftreepantry": 90},
    "loomandlantern": {REV: 90, "sara.k": 97, "noorthreads": 84, "hennabymaya": 82},
    "noorthreads": {"sara.k": 86, "hennabymaya": 93, "loomandlantern": 55, "framesbyomar": 80},
    "hennabymaya": {"noorthreads": 98, "sara.k": 90, "loomandlantern": 78},
    "ghaftreepantry": {"sara.k": 94, "adil.m": 82, "sidrastreetkitchen": 88},
    "framesbyomar": {"adil.m": 92, "sidrastreetkitchen": 85, "noorthreads": 95},
}

# Finished orders: who, from whom, what, days ago. These give tagged posts the Ordered badge.
ORDERS = [
    ("adil.m", "sidrastreetkitchen", "Mixed grill plate", 6),
    (REV, "dunebrew", "Saffron karak x2", 3),
    ("sara.k", "ghaftreepantry", "1kg Khalas dates", 5),
    ("hennabymaya", "loomandlantern", "Small brass lantern", 8),
    ("noorthreads", "framesbyomar", "Product shoot, 20 photos", 11),
]

# author, caption, photo, tagged business, days ago
POSTS = [
    ("dunebrew", "Fresh beans for the weekend. We're at Winter District from Friday, stall C4.", "arabic_coffee", None, 9),
    ("dunebrew", "First pour of the night.", "tea_pour", None, 2.5),
    ("sidrastreetkitchen", "Grill is on. Lamb and chicken skewers till late at Liwa.", "skewers", None, 7),
    ("sidrastreetkitchen", "Sunset over the dunes from behind our stall. Not a bad office.", "dunes", None, 4),
    ("loomandlantern", "New lanterns in. Each one is cut and painted by hand, so no two match.", "lantern", None, 10),
    ("loomandlantern", "Small bowls and cups, glazed green this time.", "green_ceramics", None, 3),
    ("noorthreads", "Patterned shawls for the cooler evenings. Come and feel the fabric.", "shawls", None, 8),
    ("hennabymaya", "Simple and bridal designs at the festive market, stall B2. Walk-ins welcome.", "henna", None, 6),
    ("ghaftreepantry", "Dates in a clay pot, the way my grandmother served them.", "dates_pot", None, 12),
    ("ghaftreepantry", "Saffron, sumac, loomi and our own spice mix. Ask for a taste.", "spice_baskets", None, 5.5),
    ("framesbyomar", "My kit for market days. One body, two lenses, too many batteries.", "camera_gear", None, 13),
    ("framesbyomar", "Met this one on a morning shoot outside Dubai. It did not want to move for the photo.", "camel", None, 6.5),
    ("framesbyomar", "Booking product shoots for small sellers this month. Message me from my page.", "camera", None, 1.5),
    ("sara.k", "Saturday morning market run. Came home with more than the list.", "market_tents", None, 9.5),
    ("sara.k", "Picked up Khalas dates and a bag of loomi. The owner let me taste three kinds before I chose.", "spice_shelf", "ghaftreepantry", 5),
    ("sara.k", "Bought a sand-coloured scarf from Noor Threads. Neat stitching, fair price.", "scarves", "noorthreads", 4.5),
    ("sara.k", "Got a simple henna design at the festive market. Took fifteen minutes and lasted over a week.", None, "hennabymaya", 7.5),
    ("adil.m", "Mixed grill after the camel races. Smoky, generous, and they remembered no onions the second time. Worth the queue.", None, "sidrastreetkitchen", 6),
    ("adil.m", "Their Arabic coffee is lighter than I like. The karak is the better order.", None, "dunebrew", 4),
    ("adil.m", "Trying to pick a gift. Every bottle smells better than the last.", "perfume", None, 2),
    ("hennabymaya", "Grabbed a lantern from the stall next door between clients. Hanging in my corner now.", None, "loomandlantern", 8),
    ("noorthreads", "Omar shot our new range in one afternoon. Photos came back the next day, already cropped.", None, "framesbyomar", 10.5),
    (REV, "Saffron karak from a cart at Winter District. Sweet, but not too sweet.", "tea_glasses", "dunebrew", 3),
    (REV, "Walked the festive market at Madinat Jumeirah tonight. Picked up a small brass lantern.", "festive_stall", "loomandlantern", 1),
]

pid = lambda u: f"demo-prof-{u.replace('.', '-')}"


def prof_ref(u: str) -> str:
    """A profile id: a literal for demo accounts, a lookup for Rev's own account."""
    return q(pid(u)) if u != REV else f"(SELECT id FROM profiles WHERE username = {q(REV)})"


out = [
    "-- Demo content for the hackathon submission. Remove it with scripts/demo/remove.sql (see scripts/demo/README.md).",
    "-- Every demo profile and post is marked is_demo = 1. Photos are free Unsplash images, listed in scripts/demo/PHOTOS.md.",
    "ALTER TABLE profiles ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;",
    "ALTER TABLE posts ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;",
    "",
]
for u, (kind, name, cat, bio, ev, stall, hours, colour, cover, joined) in PROFILES.items():
    out.append(
        "INSERT INTO profiles (id, user_id, kind, username, name, category, bio, hours, event_name, stall, card_color, cover_key, auto_accept, is_demo, created_at) VALUES "
        f"({q(pid(u))}, NULL, {q(kind)}, {q(u)}, {q(name)}, {q(cat)}, {q(bio)}, {q(hours)}, {q(ev)}, {q(stall)}, {q(colour)}, {q(PH[cover] if cover else None)}, {1 if kind != 'personal' else 0}, 1, {at(joined)});"
    )
out.append("")


def insert_where_rev(sql_cols: str, select_vals: str, users: list[str], table: str) -> str:
    # Rows that touch Rev's account are only added when that account exists, so a fresh database still migrates.
    if REV in users:
        return f"INSERT INTO {table} ({sql_cols}) SELECT {select_vals} WHERE EXISTS (SELECT 1 FROM profiles WHERE username = {q(REV)});"
    return f"INSERT INTO {table} ({sql_cols}) VALUES ({select_vals});"


n = 0
for follower, targets in FOLLOWS.items():
    for t in targets:
        n += 1
        out.append(insert_where_rev("follower_profile_id, followed_profile_id, created_at", f"{prof_ref(follower)}, {prof_ref(t)}, {at(14 - n * 0.3)}", [follower, t], "follows"))
out.append("")

# Everyone who rated a business met it in person: a QR connection, so the visit counts and their posts get the Met badge.
met = set()
for biz, raters in FEELINGS.items():
    for r in raters:
        met.add((r, biz))
for who, biz, _, _ in ORDERS:
    met.add((who, biz))
for i, (who, biz) in enumerate(sorted(met)):
    place = PROFILES[biz][4]
    out.append(
        insert_where_rev(
            "id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at",
            f"{q(f'demo-conn-{i}')}, {prof_ref(who)}, {prof_ref(biz)}, 'accepted', 'qr', {at(12 - (i % 10))}, {q(place)}, {at(12 - (i % 10))}",
            [who, biz],
            "connections",
        )
    )
out.append("")
for biz, raters in FEELINGS.items():
    for r, v in raters.items():
        out.append(insert_where_rev("rater_profile_id, business_profile_id, value, updated_at", f"{prof_ref(r)}, {prof_ref(biz)}, {v}, {at(3)}", [r, biz], "feelings"))
out.append("")
for i, (who, biz, item, days) in enumerate(ORDERS):
    out.append(
        insert_where_rev(
            "id, kind, from_profile_id, to_profile_id, status, item, quantity, created_at, updated_at",
            f"{q(f'demo-order-{i}')}, 'order', {prof_ref(who)}, {prof_ref(biz)}, 'done', {q(item)}, 1, {at(days + 0.2)}, {at(days)}",
            [who, biz],
            "requests",
        )
    )
out.append("")
for i, (author, text, photo, tag, days) in enumerate(POSTS):
    out.append(
        insert_where_rev(
            "id, author_profile_id, text, photo_key, audience, tagged_profile_id, is_demo, created_at",
            f"{q(f'demo-post-{i:02d}')}, {prof_ref(author)}, {q(text)}, {q(PH[photo] if photo else None)}, 'everyone', {prof_ref(tag) if tag else 'NULL'}, 1, {at(days)}",
            [author] + ([tag] if tag else []),
            "posts",
        )
    )
out.append("")
(ROOT / "apps/api/migrations/0005_demo_content.sql").write_text("\n".join(out) + "\n")

remove = """-- Removes every piece of demo content added by migration 0005_demo_content.sql.
-- Real accounts and their own posts stay. Rev's two demo posts go too, because they are marked is_demo.
DELETE FROM posts WHERE is_demo = 1;
DELETE FROM posts WHERE author_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
UPDATE posts SET tagged_profile_id = NULL WHERE tagged_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM request_messages WHERE request_id IN (SELECT id FROM requests WHERE from_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR to_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1));
DELETE FROM requests WHERE from_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR to_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM moments WHERE owner_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR subject_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1)
  OR connection_id IN (SELECT id FROM connections WHERE owner_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR contact_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1));
DELETE FROM connections WHERE owner_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR contact_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM feelings WHERE rater_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR business_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM reactions WHERE profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR target_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM follows WHERE follower_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR followed_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM activity WHERE profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR actor_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM blocks WHERE blocker_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR blocked_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM catalog_items WHERE profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM profiles WHERE is_demo = 1;
-- The two shared demo accounts (migration 0008). Their sessions, uploads and any profile a visitor added go with them.
DELETE FROM users WHERE email IN ('personal@trial.com', 'business@trial.com');
"""
(ROOT / "scripts/demo/remove.sql").write_text(remove)
print("wrote", len(out), "lines")

# Menus for the demo businesses, added in a second migration after 0005 had shipped.
MENUS = {
    "dunebrew": [("Arabic coffee, cup", 8), ("Saffron karak", 10), ("Saffron milk", 14), ("Dates and coffee for two", 25)],
    "sidrastreetkitchen": [("Lamb skewers, three", 35), ("Chicken skewers, three", 28), ("Mixed grill plate", 55), ("Fresh bread", 5)],
    "loomandlantern": [("Small brass lantern", 120), ("Painted glass lantern", 240), ("Glazed bowl", 45), ("Cups, set of two", 70)],
    "noorthreads": [("Light cotton scarf", 85), ("Patterned shawl", 160), ("Silk-blend scarf", 140)],
    "hennabymaya": [("Simple hand design", 40), ("Both hands", 75), ("Bridal, from", 350)],
    "ghaftreepantry": [("Khalas dates, 1kg", 45), ("Medjool dates, 500g", 55), ("Loomi, 100g", 12), ("House spice mix, 150g", 18)],
    "framesbyomar": [("Product shoot, 10 photos", 400), ("Product shoot, 20 photos", 700), ("Stall photo set", 300)],
}
menu = ["-- Menus for the demo businesses. scripts/demo/remove.sql removes them with the demo accounts."]
for biz, items in MENUS.items():
    for i, (name, price) in enumerate(items):
        menu.append(
            "INSERT INTO catalog_items (id, profile_id, name, price, currency, position, created_at) "
            f"VALUES ({q(f'demo-item-{biz.replace(chr(46), chr(45))}-{i}')}, {q(pid(biz))}, {q(name)}, {price}, 'AED', {i}, {at(20)});"
        )
(ROOT / "apps/api/migrations/0006_demo_menus.sql").write_text("\n".join(menu) + "\n")
