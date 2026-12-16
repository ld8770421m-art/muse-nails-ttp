import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { PasswordForm } from "@/components/admin/password-form";

export const metadata = {
  title: "Change password",
};

export default async function AdminPasswordPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/admin/login");
  }

  return (
    <div className="mx-auto max-w-xl">
      <PasswordForm email={session.user?.email ?? ""} />
    </div>
  );
}
