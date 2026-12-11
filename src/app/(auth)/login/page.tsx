import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { getSession } from "@/lib/security/session";
import { LoginPanel } from "./login-panel";

export default async function LoginPage() {
  if (await getSession()) redirect("/");
  return (
    <AuthShell title="Bon retour" subtitle="Accès réservé au titulaire. Utilise la passkey enregistrée sur cet appareil.">
      <LoginPanel />
    </AuthShell>
  );
}
