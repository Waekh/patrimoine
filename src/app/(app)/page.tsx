import Link from "next/link";

export default function HomePage() {
  return (
    <section className="pt-10">
      <p className="text-sm text-fg-muted">Patrimoine net</p>
      <p className="amount mt-2 text-6xl font-medium tracking-tight text-fg-subtle">—</p>
      <div className="glass mt-12 max-w-xl p-6">
        <h2 className="font-medium">Aucune donnée pour l&apos;instant</h2>
        <p className="mt-2 text-sm text-fg-muted text-pretty">
          Importe ton classeur de suivi depuis la page{" "}
          <Link href="/sync" className="text-accent underline-offset-4 hover:underline">Synchronisation</Link>. La vue patrimoniale arrive au lot 5.
        </p>
      </div>
    </section>
  );
}
