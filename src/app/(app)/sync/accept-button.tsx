"use client";

import { useActionState } from "react";
import { acceptImport } from "./actions";

export function AcceptButton({ hash, count }: { hash: string; count: number }) {
  const [state, action, pending] = useActionState(acceptImport, {});
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <input type="hidden" name="hash" value={hash} />
      <button
        disabled={pending}
        className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-[transform,box-shadow] duration-200 ease-out-expo hover:shadow-[0_0_0_4px_var(--glow)] active:scale-[0.98] disabled:opacity-50"
      >
        {pending ? "Import…" : `Importer ${count} modification${count > 1 ? "s" : ""}`}
      </button>
      {state.error && <p role="alert" className="text-sm text-loss">{state.error}</p>}
    </form>
  );
}
