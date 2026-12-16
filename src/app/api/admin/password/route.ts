/**
 * Admin password change API
 *  POST /api/admin/password — change the logged-in admin's password
 *
 * Requires: current session, correct current password.
 * The new password must be at least 8 characters.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password."),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters.")
    .max(128, "New password is too long."),
});

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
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

  const parsed = passwordSchema.safeParse(body);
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
  const { currentPassword, newPassword } = parsed.data;

  // Fetch the admin user from the session's email.
  const user = await db.adminUser.findUnique({
    where: { email: session.user.email.toLowerCase() },
  });
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Admin account not found." },
      { status: 404 }
    );
  }

  // Verify the current password — prevents a hijacked session from
  // silently swapping the password.
  const currentOk = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!currentOk) {
    return NextResponse.json(
      { ok: false, error: "Your current password is incorrect." },
      { status: 401 }
    );
  }

  // Hash and save the new password.
  const newHash = bcrypt.hashSync(newPassword, 10);
  await db.adminUser.update({
    where: { id: user.id },
    data: { passwordHash: newHash },
  });

  console.log(`[admin] Password changed for ${user.email}.`);

  return NextResponse.json({ ok: true });
}
