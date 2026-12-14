import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { CalendarView } from "@/components/admin/calendar-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Calendar",
};

export default async function AdminCalendarPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/admin/login");
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf">
            Scheduling
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-leather sm:text-4xl">
            Calendar
          </h1>
          <p className="mt-1 text-sm text-leather-soft">
            Drag a booking to a new time to reschedule it.
          </p>
        </div>
      </header>

      <div className="mt-8">
        <CalendarView />
      </div>
    </div>
  );
}
