import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Compact disclosure anchored to its trigger; escape/outside click dismiss it. */
export function Popover({ label, children, trigger, className = '', disabled = false }: {
  label: string;
  children: (close: () => void) => ReactNode;
  trigger: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return <div ref={root} className={'popover-anchor ' + className}>
    <button ref={button} type="button" className="button button-quiet icon-button" aria-label={label}
      title={label} aria-expanded={open} disabled={disabled} onClick={() => setOpen(value => !value)}>{trigger}</button>
    {open && <div className="popover" aria-label={label}>{children(() => {
      setOpen(false);
      button.current?.focus();
    })}</div>}
  </div>;
}
