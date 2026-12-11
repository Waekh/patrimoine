"use client";

import { startAuthentication } from "@simplewebauthn/browser";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ErrorMessage, PrimaryButton } from "@/components/auth-shell";
import { finishLogin, loginWithCode, startLogin } from "../actions";

export function LoginPanel() {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [showCode, setShowCode] = useState(false);

  const withPasskey = () =>
    startTransition(async () => {
      setError(undefined);
      const options = await startLogin();
      if (!options.ok) return setError(options.error);
      try {
        const result = await finishLogin(await startAuthentication({ optionsJSON: options.data }));
        if (!result.ok) return setError(result.error);
        router.replace("/");
      } catch {
        setError("Connexion annulée.");
      }
    });

  const withCode = (form: FormData) =>
    startTransition(async () => {
      setError(undefined);
      const result = await loginWithCode({ code: String(form.get("code") ?? "") });
      if (!result.ok) return setError(result.error);
      router.replace("/");
    });

  return (
    <>
      <PrimaryButton onClick={withPasskey} disabled={pending} autoFocus>
        {pending ? "Vérification…" : "Se connecter avec une passkey"}
      </PrimaryButton>

      {showCode ? (
        <form action={withCode} className="mt-6 space-y-3">
          <label htmlFor="code" className="block text-sm text-fg-muted">
            Code de l&apos;application d&apos;authentification ou code de récupération
          </label>
          <input
            id="code"
            name="code"
            autoComplete="one-time-code"
            required
            className="amount w-full rounded-xl border border-border-strong bg-transparent px-4 py-3 text-base outline-none focus:border-accent"
          />
          <button type="submit" disabled={pending} className="w-full rounded-xl border border-border-strong px-4 py-3 text-sm font-medium hover:bg-surface-strong disabled:opacity-50">
            Valider le code
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setShowCode(true)} className="mt-4 w-full text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline">
          Utiliser un code de secours
        </button>
      )}

      <ErrorMessage>{error}</ErrorMessage>
    </>
  );
}
