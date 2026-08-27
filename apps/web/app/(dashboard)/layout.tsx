import AppShell from "@/components/layout/app-shell";
import { getAppContext } from "@/lib/app-context";
import { isWascoAdmin } from "@/lib/saas/admin";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await getAppContext();
  return (
    <AppShell
      user={{
        firstName: context.firstName,
        lastName: context.lastName,
        email: context.email,
        role: context.role,
        companyName: context.companyName,
        wascoAdmin: isWascoAdmin(context.email),
      }}
    >
      {children}
    </AppShell>
  );
}
