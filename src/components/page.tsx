import type { ReactNode } from "react";

type Props = Readonly<{
  title: string;
  intro?: ReactNode;
  /** Buttons for the main actions of the page */
  actions?: ReactNode;
  children?: ReactNode;
}>;

/** The standard page inside an organization: a title, an optional explanation and actions, then content. */
export function Page({ title, intro, actions, children }: Props) {
  return (
    <div className="grid gap-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid max-w-prose gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {intro && <p className="text-muted-foreground">{intro}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  );
}
