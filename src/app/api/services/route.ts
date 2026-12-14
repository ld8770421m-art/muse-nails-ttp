/**
 * Services API
 *  GET   /api/services  — list active services for the booking UI (public)
 *  POST  /api/services  — create a service (admin only)
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

/** Convert a display name into a url-safe slug. */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Generate a unique slug, appending "-2", "-3" etc. if needed. */
async function ensureUniqueSlug(base: string): Promise<string> {
  const root = base || "service";
  let candidate = root;
  let suffix = 1;
  // Loop until we find a slug that isn't taken.
  while (true) {
    const existing = await db.service.findUnique({
      where: { slug: candidate },
    });
    if (!existing) return candidate;
    suffix += 1;
    candidate = `${root}-${suffix}`;
  }
}

const createSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  description: z.string().trim().min(1, "Description is required."),
  priceCents: z.number().int().positive("Price must be greater than zero."),
  durationMin: z.number().int().positive("Duration must be greater than zero."),
  displayOrder: z.number().int().optional().default(0),
  active: z.boolean().optional().default(true),
});

export async function GET() {
  const services = await db.service.findMany({
    where: { active: true },
    orderBy: { displayOrder: "asc" },
  });
  return NextResponse.json({
    ok: true,
    services: services.map((s) => ({
      slug: s.slug,
      name: s.name,
      description: s.description,
      priceCents: s.priceCents,
      durationMin: s.durationMin,
    })),
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Missing or invalid fields.",
        fields: parsed.error.flatten().fieldErrors,
      },
      { status: 422 }
    );
  }

  const data = parsed.data;
  const slug = await ensureUniqueSlug(slugify(data.name));

  const service = await db.service.create({
    data: {
      slug,
      name: data.name,
      description: data.description,
      priceCents: data.priceCents,
      durationMin: data.durationMin,
      displayOrder: data.displayOrder,
      active: data.active,
    },
  });

  return NextResponse.json({ ok: true, service }, { status: 201 });
}
