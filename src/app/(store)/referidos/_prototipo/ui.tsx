import type { NetworkStatus } from "@/lib/giveaway/rules";

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-border bg-surface p-4 md:p-5 ${className}`}
    >
      {children}
    </section>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-1.5 text-[12px] font-bold tracking-wider text-primary uppercase">
      {children}
    </p>
  );
}

const statusStyles: Record<NetworkStatus, { label: string; cls: string }> = {
  validated: { label: "Validado", cls: "bg-success-soft text-success-dark" },
  pending: { label: "Pendiente", cls: "bg-warning-soft text-warning" },
  rejected: { label: "Rechazado", cls: "bg-danger-soft text-sale" },
};

export function StatusPill({ status }: { status: NetworkStatus }) {
  const s = statusStyles[status];
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${s.cls}`}>
      {s.label}
    </span>
  );
}

export function Stat({
  label,
  value,
  hint,
  highlight,
}: {
  label: string;
  value: string | number;
  hint?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-3 ${
        highlight ? "border-primary bg-primary-softer" : "border-border bg-surface"
      }`}
    >
      <p className="text-[11.5px] font-semibold text-muted">{label}</p>
      <p
        className={`text-[24px] leading-tight font-bold tabular-nums ${
          highlight ? "text-primary" : "text-foreground"
        }`}
      >
        {value}
      </p>
      {hint && <p className="text-[11px] text-muted-soft">{hint}</p>}
    </div>
  );
}

export function PrimaryButton({
  children,
  href,
  onClick,
  external,
  disabled,
  type = "button",
  className = "",
}: {
  children: React.ReactNode;
  href?: string;
  onClick?: () => void;
  external?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  const cls = `inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[15px] font-bold !text-white transition hover:bg-primary-dark hover:no-underline disabled:opacity-60 ${className}`;
  if (href) {
    return (
      <a
        href={href}
        className={cls}
        onClick={onClick}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <button type={type} className={cls} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  href,
  onClick,
  external,
  className = "",
}: {
  children: React.ReactNode;
  href?: string;
  onClick?: () => void;
  external?: boolean;
  className?: string;
}) {
  const cls = `inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-[14px] font-semibold text-foreground transition hover:bg-accent-soft hover:no-underline ${className}`;
  if (href) {
    return (
      <a
        href={href}
        className={cls}
        onClick={onClick}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={cls} onClick={onClick}>
      {children}
    </button>
  );
}

export function Spinner() {
  return (
    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
  );
}

export function InstagramIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
    </svg>
  );
}

export function TikTokIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M14.2 3c.35 2.35 1.75 4 4.05 4.35v2.45a6.7 6.7 0 0 1-4.05-1.25v6.55a5.55 5.55 0 1 1-5.55-5.55c.2 0 .4.02.6.05v2.6a2.95 2.95 0 1 0 2.05 2.8V3h2.9z" />
    </svg>
  );
}
