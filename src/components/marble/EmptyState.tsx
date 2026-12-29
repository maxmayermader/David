import type { ReactNode } from "react";
import { UncarvedBlock } from "./UncarvedBlock";

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="slab flex flex-col items-center gap-5 px-8 py-14 text-center">
      <UncarvedBlock className="w-48" />
      <h2 className="font-serif text-3xl font-semibold">{title}</h2>
      <div className="text-muted max-w-md">{children}</div>
      {action}
    </div>
  );
}
