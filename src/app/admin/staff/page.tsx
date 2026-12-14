import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  StaffManager,
  type StaffRow,
} from "@/components/admin/staff-manager";

export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/admin/login");
  }

  const staff = await db.staff.findMany({
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
  });

  const rows: StaffRow[] = staff.map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    bio: s.bio,
    color: s.color,
    displayOrder: s.displayOrder,
    active: s.active,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf">
            Staff
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-leather sm:text-4xl">
            Nail technicians
          </h1>
          <p className="mt-1 text-sm text-leather-soft">
            The team clients can choose from when booking. Hide a technician
            with the Active toggle to keep their history without deleting
            them.
          </p>
        </div>
      </header>

      <div className="mt-8">
        <StaffManager staff={rows} />
      </div>
    </div>
  );
}
