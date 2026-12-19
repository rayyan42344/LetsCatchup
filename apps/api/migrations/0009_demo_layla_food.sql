-- Layla H. (personal@trial.com) is now about unique food spots and places to visit, not coffee (Rev, 19 Dec).
-- Brings a database that already ran 0008 up to what 0008 now seeds (scripts/demo/build_trial.py). Touches only
-- the ready-made rows, by id; whatever visitors added on the shared account stays. Safe to run twice.
UPDATE profiles SET bio = 'New in Dubai. Hunting for unique food spots and places most visitors miss.' WHERE id = 'demo-prof-trial-personal';

UPDATE posts SET text = 'Lamb skewers off the charcoal and bread straight from the oven at Sidra Street Kitchen. A family grill at Liwa Festival, and the best thing I ate this week.', photo_key = 'unsplash/photo-1461530927168-44328109da52', tagged_profile_id = 'demo-prof-sidrastreetkitchen' WHERE id = 'demo-trial-post-2';
UPDATE posts SET text = 'Found a lantern workshop tucked inside the Madinat Jumeirah festive market. The whole stall glows after sunset.' WHERE id = 'demo-trial-post-3';
INSERT OR IGNORE INTO posts (id, author_profile_id, text, photo_key, catalog_item_id, audience, tagged_profile_id, is_demo, created_at) SELECT 'demo-trial-post-5', 'demo-prof-trial-personal', 'Sunrise in the dunes on a small-group trip with Desert Lens Tours. Worth the 4am alarm.', 'unsplash/photo-1553796661-17b7fa359f49', NULL, 'everyone', NULL, 1, 1797474240000 WHERE EXISTS (SELECT 1 FROM profiles WHERE id = 'demo-prof-trial-personal');

-- Her first saved person is the grill, not the coffee cart.
UPDATE OR IGNORE connections SET contact_profile_id = 'demo-prof-sidrastreetkitchen', place = 'Liwa Festival' WHERE id = 'demo-trial-conn-0' AND contact_profile_id = 'demo-prof-dunebrew';
UPDATE moments SET text = 'Lamb straight off the charcoal. Ask for the garlic sauce on the side.', product = 'Mixed grill plate', price = 45, place = 'Liwa Festival' WHERE id = 'demo-trial-moment-0';
DELETE FROM follows WHERE follower_profile_id = 'demo-prof-trial-personal' AND followed_profile_id = 'demo-prof-dunebrew';
INSERT OR IGNORE INTO follows (follower_profile_id, followed_profile_id, created_at) SELECT 'demo-prof-trial-personal', 'demo-prof-sidrastreetkitchen', 1797249600000 WHERE EXISTS (SELECT 1 FROM profiles WHERE id = 'demo-prof-trial-personal') AND EXISTS (SELECT 1 FROM profiles WHERE id = 'demo-prof-sidrastreetkitchen');
DELETE FROM feelings WHERE rater_profile_id = 'demo-prof-trial-personal' AND business_profile_id = 'demo-prof-dunebrew';
INSERT OR IGNORE INTO feelings (rater_profile_id, business_profile_id, value, updated_at) SELECT 'demo-prof-trial-personal', 'demo-prof-sidrastreetkitchen', 92, 1797258240000 WHERE EXISTS (SELECT 1 FROM profiles WHERE id = 'demo-prof-trial-personal') AND EXISTS (SELECT 1 FROM profiles WHERE id = 'demo-prof-sidrastreetkitchen');
