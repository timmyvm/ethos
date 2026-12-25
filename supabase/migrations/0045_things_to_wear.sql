-- 0045: the prices of what Demos can wear, and of one record.
--
-- Eight rows in shop_prices (0015), and nothing else: no table, no function, no
-- policy. spend_coins already charges whatever has a price here and refuses what has
-- none, and a purchase is already a row in coin_ledger, so nothing new is kept about
-- anybody. What he has on is kept on the phone (lib/prefs.ts `worn`).
--
-- They are lib/shop.ts's things of kind "wear", item for item and price for price
-- (lib/shop.test.ts holds the two together). A coin is a day somebody spoke, so the
-- first costs five days and the last a month.
--
-- Additive, and safe to run twice. Until it is run the Shop has the four things it
-- has today: it asks for one of these for no coins, is told "unknown item", and does
-- not show them. Once it is run the same question is refused as "wrong price", and
-- they are there, with no new version of the app.

insert into public.shop_prices (reason, price) values
  ('shop:wear_moustache', 5),
  ('shop:wear_glasses', 9),
  ('shop:wear_bowtie', 10),
  ('shop:wear_beanie', 13),
  ('shop:wear_scarf', 16),
  ('shop:wear_phones', 20),
  ('shop:wear_hat', 24),
  ('shop:wear_vinyl', 30)
on conflict (reason) do update set price = excluded.price;
