import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  ServicesManager,
  type ServiceRow,
} from "@/components/admin/services-manager";

export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/admin/login");
  }

  const services = await db.service.findMany({
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
  });

  const rows: ServiceRow[] = services.map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    description: s.description,
    priceCents: s.priceCents,
    durationMin: s.durationMin,
    displayOrder: s.displayOrder,
    active: s.active,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf">
            Services
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-leather sm:text-4xl">
            Service menu
          </h1>
          <p className="mt-1 text-sm text-leather-soft">
            The treatments offered at the studio, with pricing and durations.
          </p>
        </div>
      </header>

      <div className="mt-8">
        <ServicesManager services={rows} />
      </div>
    </div>
  );
}
