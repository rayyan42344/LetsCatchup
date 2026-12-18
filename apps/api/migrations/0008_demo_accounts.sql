-- Two shared demo accounts that sign in with no code, for testers and event visitors.
-- personal@trial.com opens Layla H. (a personal profile); business@trial.com opens Majlis Tea House.
-- Built by scripts/demo/build_trial.py. Profiles and posts are is_demo = 1, so scripts/demo/remove.sql takes them away.
-- Switch the sign-in off with DEMO_LOGIN=off (see DEPLOY.md).

INSERT OR IGNORE INTO users (id, email, created_at) VALUES ('demo-user-personal', 'personal@trial.com', 1797163200000);
INSERT OR IGNORE INTO users (id, email, created_at) VALUES ('demo-user-business', 'business@trial.com', 1797163200000);
INSERT INTO profiles (id, user_id, kind, username, name, bio, card_color, auto_accept, is_demo, created_at) VALUES ('demo-prof-trial-personal', (SELECT id FROM users WHERE email = 'personal@trial.com'), 'personal', 'layla.h', 'Layla H.', 'New in Dubai. Collecting good coffee spots and the people behind them.', 'rose', 0, 1, 1797163200000);
INSERT INTO profiles (id, user_id, kind, username, name, category, bio, hours, address, event_name, stall, card_color, cover_key, auto_accept, is_demo, created_at) VALUES ('demo-prof-trial-business', (SELECT id FROM users WHERE email = 'business@trial.com'), 'business', 'majlisteahouse', 'Majlis Tea House', 'Food', 'Karak, Arabic coffee and warm luqaimat, made to order. At the winter markets most evenings, or order ahead.', 'Daily, 4pm–midnight', 'Al Seef, Bur Dubai', 'Winter District', 'B2', 'forest', 'unsplash/photo-1555758933-42f41c02c82f', 1, 1, 1797163200000);

INSERT INTO catalog_items (id, profile_id, name, price, currency, position, created_at) VALUES ('demo-trial-item-0', 'demo-prof-trial-business', 'Karak chai', 5, 'AED', 0, 1797163200000);
INSERT INTO catalog_items (id, profile_id, name, price, currency, position, created_at) VALUES ('demo-trial-item-1', 'demo-prof-trial-business', 'Saffron karak', 8, 'AED', 1, 1797163200000);
INSERT INTO catalog_items (id, profile_id, name, price, currency, position, created_at) VALUES ('demo-trial-item-2', 'demo-prof-trial-business', 'Arabic coffee, dallah for four', 25, 'AED', 2, 1797163200000);
INSERT INTO catalog_items (id, profile_id, name, price, currency, position, created_at) VALUES ('demo-trial-item-3', 'demo-prof-trial-business', 'Luqaimat with date syrup', 15, 'AED', 3, 1797163200000);
INSERT INTO catalog_items (id, profile_id, name, price, currency, position, created_at) VALUES ('demo-trial-item-4', 'demo-prof-trial-business', 'Mint tea, pot', 18, 'AED', 4, 1797163200000);
INSERT INTO catalog_items (id, profile_id, name, price, currency, position, created_at) VALUES ('demo-trial-item-5', 'demo-prof-trial-business', 'Dates box, 250 g', 30, 'AED', 5, 1797163200000);

INSERT INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES ('demo-prof-trial-personal', 'demo-prof-dunebrew', 1797249600000);
INSERT INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES ('demo-prof-trial-personal', 'demo-prof-loomandlantern', 1797292800000);
INSERT INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES ('demo-prof-trial-personal', 'demo-prof-trial-business', 1797336000000);
INSERT INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES ('demo-prof-trial-personal', 'demo-prof-sara-k', 1797379200000);
INSERT INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES ('demo-prof-sara-k', 'demo-prof-trial-personal', 1797387840000);
INSERT INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES ('demo-prof-sara-k', 'demo-prof-trial-business', 1797422400000);
INSERT INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES ('demo-prof-adil-m', 'demo-prof-trial-business', 1797439680000);
INSERT INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES ('demo-prof-trial-business', 'demo-prof-ghaftreepantry', 1797206400000);
INSERT INTO follows (follower_profile_id, followed_profile_id, created_at) VALUES ('demo-prof-dunebrew', 'demo-prof-trial-business', 1797318720000);

INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at) VALUES ('demo-trial-conn-0', 'demo-prof-trial-personal', 'demo-prof-dunebrew', 'accepted', 'qr', 1797249600000, 'Winter District', 1797249600000);
INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at) VALUES ('demo-trial-conn-1', 'demo-prof-trial-personal', 'demo-prof-loomandlantern', 'accepted', 'qr', 1797292800000, 'Madinat Jumeirah Festive Market', 1797292800000);
INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at) VALUES ('demo-trial-conn-2', 'demo-prof-trial-personal', 'demo-prof-trial-business', 'accepted', 'qr', 1797336000000, 'Winter District', 1797336000000);
INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at) VALUES ('demo-trial-conn-3', 'demo-prof-trial-personal', 'demo-prof-sara-k', 'accepted', 'qr', 1797379200000, 'Winter District', 1797379200000);
INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at) VALUES ('demo-trial-conn-4', 'demo-prof-trial-business', 'demo-prof-trial-personal', 'accepted', 'qr', 1797336000000, 'Winter District', 1797336000000);
INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at) VALUES ('demo-trial-conn-5', 'demo-prof-trial-business', 'demo-prof-sara-k', 'accepted', 'qr', 1797422400000, 'Winter District', 1797422400000);
INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at) VALUES ('demo-trial-conn-6', 'demo-prof-trial-business', 'demo-prof-adil-m', 'accepted', 'qr', 1797439680000, 'Winter District', 1797439680000);
INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at) VALUES ('demo-trial-conn-7', 'demo-prof-trial-business', 'demo-prof-ghaftreepantry', 'accepted', 'qr', 1797206400000, 'Dubai Shopping Festival', 1797206400000);
INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at) VALUES ('demo-trial-conn-8', 'demo-prof-sara-k', 'demo-prof-trial-business', 'accepted', 'qr', 1797422400000, 'Winter District', 1797422400000);
INSERT INTO connections (id, owner_profile_id, contact_profile_id, status, via, met_at, place, created_at) VALUES ('demo-trial-conn-9', 'demo-prof-adil-m', 'demo-prof-trial-business', 'accepted', 'qr', 1797439680000, 'Winter District', 1797439680000);
INSERT INTO connections (id, owner_profile_id, status, via, met_at, place, paper, created_at) VALUES ('demo-trial-conn-paper', 'demo-prof-trial-personal', 'accepted', 'paper', 1797465600000, 'Dubai Shopping Festival', '{"name": "Omar R.", "business": "Desert Lens Tours", "title": "Tour guide", "other": "Sunrise dune trips, small groups"}', 1797465600000);

INSERT INTO moments (id, connection_id, owner_profile_id, text, product, price, currency, chips, place, created_at) VALUES ('demo-trial-moment-0', 'demo-trial-conn-0', 'demo-prof-trial-personal', 'Best saffron karak at the market. Ask for less sugar.', 'Saffron karak', 10, 'AED', '[]', 'Winter District', 1797249600000);
INSERT INTO moments (id, connection_id, owner_profile_id, text, chips, place, created_at) VALUES ('demo-trial-moment-1', 'demo-trial-conn-1', 'demo-prof-trial-personal', 'The blue lantern by the door. Coming back for it.', '[]', 'Madinat Jumeirah Festive Market', 1797292800000);

INSERT INTO feelings (rater_profile_id, business_profile_id, value, updated_at) VALUES ('demo-prof-trial-personal', 'demo-prof-trial-business', 95, 1797353280000);
INSERT INTO feelings (rater_profile_id, business_profile_id, value, updated_at) VALUES ('demo-prof-sara-k', 'demo-prof-trial-business', 90, 1797431040000);
INSERT INTO feelings (rater_profile_id, business_profile_id, value, updated_at) VALUES ('demo-prof-adil-m', 'demo-prof-trial-business', 86, 1797448320000);
INSERT INTO feelings (rater_profile_id, business_profile_id, value, updated_at) VALUES ('demo-prof-trial-personal', 'demo-prof-dunebrew', 92, 1797258240000);
INSERT INTO requests (id, kind, from_profile_id, to_profile_id, status, item, catalog_item_id, quantity, created_at, updated_at) VALUES ('demo-trial-order-0', 'order', 'demo-prof-trial-personal', 'demo-prof-trial-business', 'done', 'Luqaimat with date syrup', 'demo-trial-item-3', 2, 1797327360000, 1797336000000);
INSERT INTO requests (id, kind, from_profile_id, to_profile_id, status, item, catalog_item_id, quantity, note, created_at, updated_at) VALUES ('demo-trial-order-1', 'order', 'demo-prof-adil-m', 'demo-prof-trial-business', 'pending', 'Dates box, 250 g', 'demo-trial-item-5', 1, 'Can I pick it up at the market on Friday?', 1797569280000, 1797569280000);

INSERT INTO posts (id, author_profile_id, text, photo_key, catalog_item_id, audience, tagged_profile_id, is_demo, created_at) VALUES ('demo-trial-post-0', 'demo-prof-trial-business', 'Karak is on from 4pm at Winter District, stall B2. Fresh luqaimat every half hour.', 'unsplash/photo-1555758933-42f41c02c82f', NULL, 'everyone', NULL, 1, 1797405120000);
INSERT INTO posts (id, author_profile_id, text, photo_key, catalog_item_id, audience, tagged_profile_id, is_demo, created_at) VALUES ('demo-trial-post-1', 'demo-prof-trial-business', 'New this week: a box of Khalas dates to take home.', 'unsplash/photo-1587409059079-e1f9f840caa0', 'demo-trial-item-5', 'everyone', NULL, 1, 1797491520000);
INSERT INTO posts (id, author_profile_id, text, photo_key, catalog_item_id, audience, tagged_profile_id, is_demo, created_at) VALUES ('demo-trial-post-2', 'demo-prof-trial-personal', 'Luqaimat and karak after a long day. Worth the queue.', 'unsplash/photo-1753719056010-314f9d2b190d', NULL, 'everyone', 'demo-prof-trial-business', 1, 1797344640000);
INSERT INTO posts (id, author_profile_id, text, photo_key, catalog_item_id, audience, tagged_profile_id, is_demo, created_at) VALUES ('demo-trial-post-3', 'demo-prof-trial-personal', 'Still thinking about the lanterns at the festive market.', 'unsplash/photo-1760727466793-5415cfcd8994', NULL, 'followers', 'demo-prof-loomandlantern', 1, 1797301440000);
INSERT INTO posts (id, author_profile_id, text, photo_key, catalog_item_id, audience, tagged_profile_id, is_demo, created_at) VALUES ('demo-trial-post-4', 'demo-prof-sara-k', 'Met the Majlis Tea House team tonight. The saffron karak is the one.', NULL, NULL, 'everyone', 'demo-prof-trial-business', 1, 1797431040000);
