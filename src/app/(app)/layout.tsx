import Link from "next/link";
import { getPreferences } from "@/lib/preferences";
import { requireSession } from "@/lib/security/session";
import { logout, logoutEverywhere } from "../(auth)/actions";
import { AppearanceControls } from "./appearance-controls";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireSession();
  const prefs = await getPreferences();

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-6">
      <header className="flex items-center justify-between py-6">
        <Link href="/" className="text-sm font-semibold tracking-[0.2em] uppercase">
          Atlas<span className="text-accent">.</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link href="/sync" className="rounded-lg px-2.5 py-1.5 text-xs text-fg-muted hover:bg-surface-strong hover:text-fg">
            Synchronisation
          </Link>
          <AppearanceControls {...prefs} />
          <form action={logout}>
            <button className="rounded-lg px-2.5 py-1.5 text-xs text-fg-muted hover:bg-surface-strong hover:text-fg">Verrouiller</button>
          </form>
          <form action={logoutEverywhere}>
            <button className="rounded-lg px-2.5 py-1.5 text-xs text-fg-muted hover:bg-surface-strong hover:text-fg">Déconnecter partout</button>
          </form>
        </div>
      </header>
      <main className="flex-1 pb-16">{children}</main>
      <footer className="border-t border-border py-4 text-xs text-fg-subtle">
        Outil de suivi, ne remplace pas un expert-comptable ou un conseiller fiscal.
      </footer>
    </div>
  );
}
