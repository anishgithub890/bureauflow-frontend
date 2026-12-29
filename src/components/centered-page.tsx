import type { ReactNode } from "react";

type Props = Readonly<{ title: string; intro?: ReactNode; children?: ReactNode }>;

/** A page with a single task, such as logging in. */
export function CenteredPage({ title, intro, children }: Props) {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-8 px-5 py-12">
      <div className="grid gap-3">
        <p className="font-semibold text-primary">BureauFlow</p>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {intro && <p className="text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </main>
  );
}
