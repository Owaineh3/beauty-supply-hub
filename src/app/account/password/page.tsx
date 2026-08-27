import { requireUser } from "@/lib/session";
import ChangePasswordForm from "@/components/ChangePasswordForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Change password" };

export default async function ChangePasswordPage() {
  const user = await requireUser();
  return (
    <div className="container-page flex max-w-md flex-col py-16">
      <h1 className="section-heading">Change password</h1>
      <p className="mt-2 text-sm text-charcoal-600">Signed in as {user.email}</p>
      <ChangePasswordForm />
    </div>
  );
}
