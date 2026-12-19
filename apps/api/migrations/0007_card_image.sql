-- A business can show its own card design (a photo or image of its printed card) in place of the built-in card.
ALTER TABLE profiles ADD COLUMN card_image_key TEXT;
