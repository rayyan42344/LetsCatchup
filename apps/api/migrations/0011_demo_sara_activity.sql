-- The personal demo account was renamed from Layla H. to Sara H. on the live site. Activity lines keep the name
-- they were written with, so older ones on the business demo still said "Layla H.". Only rows by that demo
-- profile change, and only once it is called Sara H. (a fresh database seeded as Layla is left as it is).
UPDATE activity
SET text = 'Sara H.' || substr(text, 9)
WHERE actor_profile_id = 'demo-prof-trial-personal'
  AND text LIKE 'Layla H.%'
  AND (SELECT name FROM profiles WHERE id = 'demo-prof-trial-personal') = 'Sara H.';
