'use client';
import { useEffect, useRef, type ReactNode } from 'react';
export default function ArchiveDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="chart-birth-dialog archive-dialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <header className="chart-dialog-heading">
        <h2 className="text-xl font-bold">{title}</h2>
        <button type="button" onClick={onClose}>
          关闭
        </button>
      </header>
      {children}
    </dialog>
  );
}
