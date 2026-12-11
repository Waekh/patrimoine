import { AuthShell } from "@/components/auth-shell";
import { EnrollPanel } from "./enroll-panel";

export default async function EnrollPage({ searchParams }: PageProps<"/enroll">) {
  const { token } = await searchParams;
  if (typeof token !== "string") {
    return (
      <AuthShell title="Lien manquant" subtitle="Génère un lien d'enrôlement depuis ce PC avec `npm run atlas:enroll`.">
        {null}
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Enregistre ta passkey" subtitle="Windows Hello, ton téléphone ou une clé de sécurité : c'est elle qui ouvrira Atlas, sans mot de passe.">
      <EnrollPanel token={token} />
    </AuthShell>
  );
}
