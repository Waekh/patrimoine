"use client";

import { startRegistration } from "@simplewebauthn/browser";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ErrorMessage, PrimaryButton } from "@/components/auth-shell";
import { finishEnrollment, startEnrollment } from "../actions";

export function EnrollPanel({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const enroll = () =>
    startTransition(async () => {
      setError(undefined);
      const options = await startEnrollment(token);
      if (!options.ok) return setError(options.error);
      try {
        const result = await finishEnrollment(token, await startRegistration({ optionsJSON: options.data }));
        if (!result.ok) return setError(result.error);
        router.replace("/");
      } catch {
        setError("Enregistrement annulé.");
      }
    });

  return (
    <>
      <PrimaryButton onClick={enroll} disabled={pending} autoFocus>
        {pending ? "Enregistrement…" : "Créer ma passkey"}
      </PrimaryButton>
      <ErrorMessage>{error}</ErrorMessage>
    </>
  );
}
