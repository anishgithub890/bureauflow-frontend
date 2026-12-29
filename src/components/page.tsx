import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type Props = Readonly<{
  title: string;
  intro?: ReactNode;
  /** The page this one belongs to */
  back?: Readonly<{ href: string; label: string }>;
  /** Buttons for the main actions of the page */
  actions?: ReactNode;
  children?: ReactNode;
}>;

/** The standard page inside an organization: a title, an optional explanation and actions, then content. */
export function Page({ title, intro, back, actions, children }: Props) {
  return (
    <div className="grid gap-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid max-w-prose gap-2">
          {back && (
            <Link
              href={back.href}
              className="inline-flex items-center gap-1.5 justify-self-start rounded-sm text-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft aria-hidden className="size-4" />
              {back.label}
            </Link>
          )}
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {intro && <p className="text-muted-foreground">{intro}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

type SectionProps = Readonly<{ title: string; intro?: ReactNode; actions?: ReactNode; children: ReactNode }>;

/** A titled part of a page, with its own actions. */
export function PageSection({ title, intro, actions, children }: SectionProps) {
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid max-w-prose gap-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
