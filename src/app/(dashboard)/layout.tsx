import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardShell from "@/components/dashboard/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Get username and check if user already has a custom domain (keeps access visible during hold)
  const [{ data: profile }, { data: existingDomain }] = await Promise.all([
    supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .single(),
    supabase
      .from("custom_domains")
      .select("id")
      .eq("profile_id", user.id)
      .maybeSingle(),
  ]);

  if (!profile) redirect("/register");

  return (
    <DashboardShell username={profile.username} hasCustomDomain={Boolean(existingDomain)}>
      {children}
    </DashboardShell>
  );
}
