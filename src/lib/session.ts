import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import type { UserRole } from "@/lib/constants";

export async function getSession() {
  return getServerSession(authOptions);
}

export async function requireUser() {
  const session = await getSession();
  if (!session?.user) redirect("/auth/signin");
  return session.user;
}

export async function requireRole(role: UserRole | UserRole[]) {
  const session = await getSession();
  const roles = Array.isArray(role) ? role : [role];
  if (!session?.user || !roles.includes(session.user.role)) {
    redirect("/auth/signin");
  }
  return session.user;
}
