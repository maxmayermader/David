"use client";
// A marble slab dialog built on <dialog> (focus trap and Esc for free).
import { useEffect, useRef, type ReactNode } from "react";

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className={`slab m-auto w-[min(100vw-2rem,${wide ? "56rem" : "36rem"})] text-ink max-h-[90vh] overflow-y-auto p-6 backdrop:bg-black/40`}
      style={{ width: `min(calc(100vw - 2rem), ${wide ? "56rem" : "36rem"})` }}
    >
      {open && (
        <>
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 className="font-serif text-3xl font-semibold">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="text-muted hover:text-ink rounded-md px-2 text-2xl leading-none"
              aria-label="Close"
            >
              ×
            </button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}
