-- ============================================================
-- Muse Nails TTP — Database Seed
-- Paste this into: Supabase Dashboard → SQL Editor → New query
-- Then click "Run"
-- ============================================================

-- 8 salon services (slugs match the website's service cards)
INSERT INTO "Service" ("id", "slug", "name", "description", "priceCents", "durationMin", "active", "displayOrder", "createdAt", "updatedAt") VALUES
  (gen_random_uuid()::text, 'classic-manicure', 'Classic Manicure', 'Shape, cuticle care, hand massage and polish — the everyday essential.', 3500, 45, true, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'gel-manicure', 'Gel Manicure', 'Long-lasting gel colour with a high-gloss finish that lasts up to three weeks.', 5000, 60, true, 20, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'luxury-pedicure', 'Luxury Pedicure', 'Soak, exfoliation, callus care, massage and polish — a quiet hour for your feet.', 6000, 75, true, 30, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'acrylic-full-set', 'Acrylic Full Set', 'Strong, sculpted acrylic nails tailored to your shape and length.', 7000, 90, true, 40, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'gel-extensions', 'Gel Extensions', 'Lightweight gel extensions for a natural feel and a glossy finish.', 8000, 90, true, 50, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'nail-art', 'Nail Art (per nail)', 'Hand-painted detail — from minimalist lines to full character work.', 500, 15, true, 60, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'soak-off-tidy', 'Soak Off & Tidy', 'Gentle removal of existing product plus a tidy and refresh.', 2000, 30, true, 70, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'muse-signature-set', 'Muse Signature Set', 'A full bespoke set with custom art — designed in consultation with you.', 12000, 120, true, 80, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Operating hours: Tue–Sat 9:30–18:00, Sun 10:00–16:00, Mon closed
INSERT INTO "OperatingHours" ("id", "dayOfWeek", "openTime", "closeTime", "isActive", "updatedAt") VALUES
  (gen_random_uuid()::text, 0, '10:00', '16:00', true,  CURRENT_TIMESTAMP),  -- Sunday
  (gen_random_uuid()::text, 1, '00:00', '00:00', false, CURRENT_TIMESTAMP),  -- Monday (closed)
  (gen_random_uuid()::text, 2, '09:30', '18:00', true,  CURRENT_TIMESTAMP),  -- Tuesday
  (gen_random_uuid()::text, 3, '09:30', '18:00', true,  CURRENT_TIMESTAMP),  -- Wednesday
  (gen_random_uuid()::text, 4, '09:30', '18:00', true,  CURRENT_TIMESTAMP),  -- Thursday
  (gen_random_uuid()::text, 5, '09:30', '18:00', true,  CURRENT_TIMESTAMP),  -- Friday
  (gen_random_uuid()::text, 6, '09:30', '18:00', true,  CURRENT_TIMESTAMP);  -- Saturday

-- Admin user (password: DoNotLetYourFireGoOut — bcrypt hashed)
INSERT INTO "AdminUser" ("id", "email", "passwordHash", "name", "createdAt", "updatedAt") VALUES
  (gen_random_uuid()::text,
   'musenailsttp@gmail.com',
   '$2a$10$lsMWwsck6NA2K0/AW2clfeqtDmlyzPKW2NugcX1KVbeND.UpNP56e',
   'Muse Nails Owner',
   CURRENT_TIMESTAMP,
   CURRENT_TIMESTAMP);

-- Verify everything inserted
SELECT 'Services' AS what, COUNT(*) AS rows FROM "Service"
UNION ALL
SELECT 'OperatingHours', COUNT(*) FROM "OperatingHours"
UNION ALL
SELECT 'AdminUsers', COUNT(*) FROM "AdminUser";
