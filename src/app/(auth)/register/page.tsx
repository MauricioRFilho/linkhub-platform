import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { areSignupsOpen } from "@/lib/account/signups";
import RegisterForm from "./RegisterForm";

export default async function RegisterPage() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error("Não foi possível verificar o estado do perfil.");
  }

  if (profile) redirect("/dashboard");

  if (!areSignupsOpen()) {
    redirect("/login?error=signups_closed");
  }

  const rawName =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    (typeof user.user_metadata?.name === "string" && user.user_metadata.name) ||
    "";

  return (
    <RegisterForm
      initialDisplayName={rawName}
      userEmail={user.email ?? ""}
    />
  );
}
