/**
 * Staff API
 *  GET   /api/staff   — list active staff (public, for the booking widget)
 *  POST  /api/staff   — create a staff member (admin only)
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
  const root = base || "staff";
  let candidate = root;
  let suffix = 1;
  // Loop until we find a slug that isn't taken.
  while (true) {
    const existing = await db.staff.findUnique({
      where: { slug: candidate },
    });
    if (!existing) return candidate;
    suffix += 1;
    candidate = `${root}-${suffix}`;
  }
}

const HEX_RE = /^#[0-9a-f]{6}$/i;

const createSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  bio: z.string().trim().optional(),
  color: z
    .string()
    .regex(HEX_RE, "Colour must be a hex like #4a7c59.")
    .optional()
    .or(z.literal("")),
  displayOrder: z.number().int().optional().default(0),
  active: z.boolean().optional().default(true),
});

export async function GET() {
  const staff = await db.staff.findMany({
    where: { active: true },
    orderBy: { displayOrder: "asc" },
  });
  return NextResponse.json({
    ok: true,
    staff: staff.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      bio: s.bio,
      color: s.color,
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

  const staff = await db.staff.create({
    data: {
      slug,
      name: data.name,
      bio: data.bio || null,
      color: data.color && data.color.length > 0 ? data.color : null,
      displayOrder: data.displayOrder,
      active: data.active,
    },
  });

  return NextResponse.json({ ok: true, staff }, { status: 201 });
}
