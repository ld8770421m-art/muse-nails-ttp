import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Clock, DollarSign, Tag } from "lucide-react";

export const dynamic = "force-dynamic";

const audFormatter = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
});

function formatAUD(cents: number): string {
  return audFormatter.format(cents / 100);
}

export default async function AdminServicesPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/admin/login");
  }

  const services = await db.service.findMany({
    orderBy: { displayOrder: "asc" },
  });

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

      <div className="mt-6 rounded-2xl border border-leaf/30 bg-leaf/8 px-5 py-4 text-sm leading-relaxed text-leather-soft">
        <p>
          Edit services by updating{" "}
          <code className="rounded bg-base/60 px-1.5 py-0.5 font-mono text-[0.75rem] text-leather">
            prisma/seed.ts
          </code>{" "}
          and re-running{" "}
          <code className="rounded bg-base/60 px-1.5 py-0.5 font-mono text-[0.75rem] text-leather">
            bun run db:seed
          </code>
          . Inline editing will arrive in a future release.
        </p>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-nude-dark/40 bg-nude/20">
              <tr className="[&_th]:px-4 [&_th]:py-3 [&_th]:text-left [&_th]:text-[0.65rem] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-[0.18em] [&_th]:text-leather-soft">
                <th>Service</th>
                <th>Duration</th>
                <th>Price</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nude-dark/25">
              {services.map((s) => (
                <tr
                  key={s.id}
                  className="transition-colors hover:bg-nude/15 [&_td]:px-4 [&_td]:py-4 [&_td]:align-top"
                >
                  <td className="min-w-[16rem]">
                    <div className="flex flex-col gap-1">
                      <span className="flex items-center gap-2 font-medium text-leather">
                        <Tag className="h-3.5 w-3.5 text-leaf" />
                        {s.name}
                      </span>
                      <span className="text-xs text-leather-soft">
                        {s.description}
                      </span>
                      <span className="mt-1 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-leather-soft/60">
                        slug · {s.slug}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 text-leather">
                      <Clock className="h-3.5 w-3.5 text-leather-soft" />
                      {s.durationMin} min
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 font-serif text-lg font-semibold text-leaf-dark">
                      <DollarSign className="h-3.5 w-3.5 text-leaf" />
                      {formatAUD(s.priceCents).replace("$", "")}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    <span
                      className={
                        s.active
                          ? "inline-flex items-center rounded-full border border-leaf/40 bg-leaf-light/25 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-leaf-dark"
                          : "inline-flex items-center rounded-full border border-nude-dark/40 bg-nude/40 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-leather-soft"
                      }
                    >
                      {s.active ? "Active" : "Hidden"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
