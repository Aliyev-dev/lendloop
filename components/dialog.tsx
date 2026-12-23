"use client";

import { useEffect, useId, useRef } from "react";

/** Native modal dialog: Escape, focus trapping and backdrop come built in. */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="rounded-card bg-surface text-ink shadow-dialog backdrop:bg-ink/40 m-auto w-[calc(100%-2rem)] max-w-md p-6 sm:p-8"
    >
      <h2
        id={titleId}
        className="mb-6 text-xl font-semibold tracking-tight break-words"
      >
        {title}
      </h2>
      {children}
    </dialog>
  );
}
