import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AdminSessionProvider } from "@/components/admin/session-provider";
import { AdminTopBar } from "@/components/admin/top-bar";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  return (
    <AdminSessionProvider session={session}>
      <div className="flex min-h-screen flex-col bg-base text-leather">
        <AdminTopBar authenticated={Boolean(session)} />
        <main className="flex-1">{children}</main>
      </div>
    </AdminSessionProvider>
  );
}
