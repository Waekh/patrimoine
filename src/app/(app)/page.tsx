export default function HomePage() {
  return (
    <section className="pt-10">
      <p className="text-sm text-fg-muted">Patrimoine net</p>
      <p className="amount mt-2 text-6xl font-medium tracking-tight text-fg-subtle">—</p>
      <div className="glass mt-12 max-w-xl p-6">
        <h2 className="font-medium">Aucune donnée pour l&apos;instant</h2>
        <p className="mt-2 text-sm text-fg-muted text-pretty">
          Le socle est en place. La lecture de ton classeur de suivi arrive au lot 4, la vue patrimoniale au lot 5.
        </p>
      </div>
    </section>
  );
}
