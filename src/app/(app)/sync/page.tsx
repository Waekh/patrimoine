import { inspectExcel } from "@/lib/excel/sync";
import { AcceptButton } from "./accept-button";

const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" });

export default async function SyncPage({ searchParams }: PageProps<"/sync">) {
  const status = await inspectExcel();
  const { imported } = await searchParams;

  return (
    <section className="max-w-3xl pt-10">
      <p className="text-sm text-fg-muted">Synchronisation</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Classeur de suivi</h1>

      {imported && status.state === "up-to-date" && (
        <p role="status" className="mt-6 text-sm text-gain">Import validé. Atlas est à jour.</p>
      )}

      <div className="glass mt-8 p-6">
        {status.state === "not-configured" && (
          <p className="text-sm text-fg-muted">
            Ajoute <code className="amount">ATLAS_EXCEL_PATH</code> dans <code className="amount">.env.local</code>, puis redémarre Atlas.
          </p>
        )}
        {status.state === "missing" && (
          <p className="text-sm text-warn">Fichier introuvable. Vérifie que Google Drive pour ordinateur est lancé et que le chemin est juste.</p>
        )}
        {status.state === "error" && (
          <>
            <h2 className="font-medium text-loss">Import refusé : le classeur n&apos;a pas la forme attendue</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-fg-muted">
              {status.problems.map((p) => <li key={p}>{p}</li>)}
            </ul>
            <p className="mt-4 text-sm text-fg-subtle">Rien n&apos;a été importé. Corrige le classeur ou adapte la correspondance (src/lib/excel/mapping.ts).</p>
          </>
        )}
        {status.state === "up-to-date" && (
          <p className="text-sm text-fg-muted">À jour. Dernier import le {dateTime.format(status.importedAt)}.</p>
        )}
        {status.state === "changed" && (
          <>
            <h2 className="font-medium">
              {status.firstImport ? "Premier import" : "Le classeur a changé"}
              <span className="ml-2 text-sm font-normal text-fg-muted">modifié le {dateTime.format(status.mtime)}</span>
            </h2>
            {status.changes.length === 0 ? (
              <p className="mt-3 text-sm text-fg-muted">Le fichier a été réenregistré sans changement de données.</p>
            ) : (
              <div className="mt-4 max-h-[28rem] overflow-auto rounded-xl border border-border">
                <table className="w-full text-sm">
                  <caption className="sr-only">Modifications à importer</caption>
                  <thead className="sticky top-0 bg-surface-strong text-left text-fg-muted">
                    <tr><th className="px-4 py-2 font-medium">Donnée</th><th className="px-4 py-2 font-medium">Avant</th><th className="px-4 py-2 font-medium">Après</th></tr>
                  </thead>
                  <tbody>
                    {status.changes.map((c) => (
                      <tr key={c.key} className="border-t border-border">
                        <td className="px-4 py-2">{c.label}</td>
                        <td className="amount px-4 py-2 text-fg-subtle">{c.before}</td>
                        <td className="amount px-4 py-2">{c.after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-6">
              <AcceptButton hash={status.hash} count={Math.max(status.changes.length, 1)} />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
