import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/** Hash a password with bcrypt (must match src/lib/auth.ts). */
function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

const SERVICES = [
  {
    slug: "classic-manicure",
    name: "Classic Manicure",
    description:
      "Shape, cuticle care, hand massage and polish — the everyday essential.",
    priceCents: 3500,
    durationMin: 45,
    displayOrder: 10,
  },
  {
    slug: "gel-manicure",
    name: "Gel Manicure",
    description:
      "Long-lasting gel colour with a high-gloss finish that lasts up to three weeks.",
    priceCents: 5000,
    durationMin: 60,
    displayOrder: 20,
  },
  {
    slug: "luxury-pedicure",
    name: "Luxury Pedicure",
    description:
      "Soak, exfoliation, callus care, massage and polish — a quiet hour for your feet.",
    priceCents: 6000,
    durationMin: 75,
    displayOrder: 30,
  },
  {
    slug: "acrylic-full-set",
    name: "Acrylic Full Set",
    description: "Strong, sculpted acrylic nails tailored to your shape and length.",
    priceCents: 7000,
    durationMin: 90,
    displayOrder: 40,
  },
  {
    slug: "gel-extensions",
    name: "Gel Extensions",
    description: "Lightweight gel extensions for a natural feel and a glossy finish.",
    priceCents: 8000,
    durationMin: 90,
    displayOrder: 50,
  },
  {
    slug: "nail-art",
    name: "Nail Art (per nail)",
    description: "Hand-painted detail — from minimalist lines to full character work.",
    priceCents: 500,
    durationMin: 15,
    displayOrder: 60,
  },
  {
    slug: "soak-off-tidy",
    name: "Soak Off & Tidy",
    description: "Gentle removal of existing product plus a tidy and refresh.",
    priceCents: 2000,
    durationMin: 30,
    displayOrder: 70,
  },
  {
    slug: "muse-signature-set",
    name: "Muse Signature Set",
    description:
      "A full bespoke set with custom art — designed in consultation with you.",
    priceCents: 12000,
    durationMin: 120,
    displayOrder: 80,
  },
] as const;

// Mon–Wed & Fri 9:00–17:30, Thu 9:00–21:00 (late night),
// Sat 9:00–17:00, Sun 11:00–17:00.
// dayOfWeek: 0=Sun, 1=Mon, ... 6=Sat
const HOURS = [
  { dayOfWeek: 0, openTime: "11:00", closeTime: "17:00", isActive: true }, // Sun
  { dayOfWeek: 1, openTime: "09:00", closeTime: "17:30", isActive: true }, // Mon
  { dayOfWeek: 2, openTime: "09:00", closeTime: "17:30", isActive: true }, // Tue
  { dayOfWeek: 3, openTime: "09:00", closeTime: "17:30", isActive: true }, // Wed
  { dayOfWeek: 4, openTime: "09:00", closeTime: "21:00", isActive: true }, // Thu (late)
  { dayOfWeek: 5, openTime: "09:00", closeTime: "17:30", isActive: true }, // Fri
  { dayOfWeek: 6, openTime: "09:00", closeTime: "17:00", isActive: true }, // Sat
] as const;

async function main() {
  console.log("Seeding services...");
  for (const s of SERVICES) {
    await prisma.service.upsert({
      where: { slug: s.slug },
      update: {
        name: s.name,
        description: s.description,
        priceCents: s.priceCents,
        durationMin: s.durationMin,
        displayOrder: s.displayOrder,
        active: true,
      },
      create: { ...s },
    });
  }

  console.log("Seeding operating hours...");
  for (const h of HOURS) {
    await prisma.operatingHours.upsert({
      where: { dayOfWeek: h.dayOfWeek },
      update: {
        openTime: h.openTime,
        closeTime: h.closeTime,
        isActive: h.isActive,
      },
      create: { ...h },
    });
  }

  // Default admin user. The password is meant to be changed on first login.
  // Set via ADMIN_EMAIL + ADMIN_INITIAL_PASSWORD env vars when running the seed.
  const adminEmail = process.env.ADMIN_EMAIL || "owner@musenailsttp.com";
  const adminPassword =
    process.env.ADMIN_INITIAL_PASSWORD || "ChangeMeNow!2026";

  console.log(`Seeding admin user (${adminEmail})...`);
  const existing = await prisma.adminUser.findUnique({
    where: { email: adminEmail },
  });
  if (!existing) {
    await prisma.adminUser.create({
      data: {
        email: adminEmail,
        name: "Muse Nails Owner",
        passwordHash: hashPassword(adminPassword),
      },
    });
    console.log(
      `Admin user created. Initial password: ${adminPassword} — CHANGE IT ON FIRST LOGIN.`
    );
  } else {
    console.log("Admin user already exists — skipped.");
  }

  console.log("Seed complete.");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
