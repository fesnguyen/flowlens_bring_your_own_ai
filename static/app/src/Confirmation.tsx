import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

type Request = { title: string; message: string; confirmLabel?: string };
const Context = createContext<(request: Request) => Promise<boolean>>(async () => false);
export const useConfirmation = () => useContext(Context);

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request>();
  const pending = useRef<(answer: boolean) => void>();
  const dialog = useRef<HTMLDialogElement>(null);
  const ask = useCallback((next: Request) => {
    if (pending.current) return Promise.resolve(false);
    return new Promise<boolean>(resolve => {
      pending.current = resolve;
      setRequest(next);
    });
  }, []);
  const finish = useCallback((answer: boolean) => {
    const resolve = pending.current;
    pending.current = undefined;
    dialog.current?.close();
    setRequest(undefined);
    resolve?.(answer);
  }, []);
  useEffect(() => {
    if (!request) return;
    dialog.current?.showModal();
  }, [request]);
  useEffect(() => () => { pending.current?.(false); pending.current = undefined; }, []);
  return <Context.Provider value={ask}>
    {children}
    {request && <dialog ref={dialog} className="warning-dialog" role="alertdialog"
      aria-labelledby="warning-title" aria-describedby="warning-message" onCancel={event => { event.preventDefault(); finish(false); }}>
      <div className="warning-heading"><AlertTriangle size={20} aria-hidden="true"/><h2 id="warning-title">{request.title}</h2></div>
      <p id="warning-message">{request.message}</p>
      <div className="warning-actions">
        <button type="button" className="button" autoFocus onClick={() => finish(false)}>Cancel</button>
        <button type="button" className="button button-danger" onClick={() => finish(true)}>{request.confirmLabel ?? 'Confirm'}</button>
      </div>
    </dialog>}
  </Context.Provider>;
}
export const discardWarning = { title: 'Discard unsaved changes?', message: 'Your edits to this card will be lost.', confirmLabel: 'Discard' };
