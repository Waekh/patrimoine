import type { ReactNode } from "react";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="glass w-full max-w-sm p-8">
        <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">Atlas</p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        <p className="mt-2 text-sm text-fg-muted text-pretty">{subtitle}</p>
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}

export function PrimaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-accent-fg transition-[transform,box-shadow,opacity] duration-200 ease-out-expo hover:shadow-[0_0_0_4px_var(--glow)] active:scale-[0.98] disabled:opacity-50"
    />
  );
}

export function ErrorMessage({ children }: { children?: string }) {
  return (
    <p role="alert" aria-live="polite" className="mt-4 min-h-5 text-sm text-loss">
      {children}
    </p>
  );
}
