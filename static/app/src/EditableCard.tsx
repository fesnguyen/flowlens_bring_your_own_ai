import { createContext, useContext, useRef, useState, useEffect, useId, type ReactNode } from 'react';
import { Bold, Code, Italic, List, Pencil, Save, SquareCode, Trash2, X } from 'lucide-react';
import type { CardChanges, CardSave, TextEdit } from '../../../shared/card_edit';
import type { SavedInvestigation } from '../../../shared/workspace';
import type { WorkspaceResult } from '../../../src/definitions';
import { CopyStatement } from './Statement';
import { discardWarning, useConfirmation } from './Confirmation';
import { formatMarkdown, markdownFormats } from './inspection/markdown';

export type SaveCard = (args: CardSave) => Promise<WorkspaceResult<SavedInvestigation>>;
export type Field = { label: string; value: string; path?: TextEdit['path']; optional?: boolean; title?: boolean; literal?: boolean };
type Session = {
  saved: SavedInvestigation; disabled: boolean; active?: string;
  start: (key: string) => Promise<boolean>; close: () => void; dirty: (value: boolean) => void;
  save: SaveCard; refresh: () => Promise<SavedInvestigation | undefined>;
};
const EditContext = createContext<Session | null>(null);
export function useCardSession() {
  const session = useContext(EditContext);
  if (!session) throw new Error('EditableCard requires an edit session.');
  return session;
}
export function CardEditSession({ children, saved, disabled, onDirty, onSave, onRefresh }: {
  children: ReactNode; saved: SavedInvestigation; disabled: boolean; onDirty: (dirty: boolean) => void;
  onSave: SaveCard; onRefresh: Session['refresh'];
}) {
  const ask = useConfirmation();
  const [active, setActive] = useState<string>();
  const dirtyRef = useRef(false);
  function dirty(value: boolean) { dirtyRef.current = value; onDirty(value); }
  async function start(key: string) {
    if (active === key) return false;
    if (disabled || (active && dirtyRef.current && !await ask(discardWarning))) return false;
    dirty(false); setActive(key); return true;
  }
  function close() { dirty(false); setActive(undefined); }
  return <EditContext.Provider value={{ saved, disabled, active, start, close, dirty, save: onSave, refresh: onRefresh }}>{children}</EditContext.Provider>;
}

type Props = {
  cardKey: string; label: string; nodeId: string | null; fields: Field[]; copyText: string;
  read: (actions: ReactNode) => ReactNode;
  edit?: (fields: ReactNode[], footer: ReactNode) => ReactNode;
  onStart?: () => void;
  changes?: (values: string[]) => CardChanges;
  remove?: () => CardChanges;
  newCard?: boolean;
  empty?: (values: string[]) => boolean;
};

function EditField({ field, value, onChange, focus }: { field: Field; value: string; onChange: (value: string) => void; focus: boolean }) {
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  return <div className={'inline-field' + (field.title ? ' inline-title-field' : '')}>
    <label className={field.title ? 'sr-only' : 'inline-field-label'} htmlFor={id}>{field.label}</label>
    {field.title ? <input id={id} autoFocus={focus} required={!field.optional} value={value} placeholder={field.label}
      onChange={event => onChange(event.currentTarget.value)} /> : <div className="markdown-editor">
      {!field.literal && <div className="format-controls" role="group" aria-label={'Formatting for ' + field.label}>
        {markdownFormats.map(format => {
          const Icon = { Bold, Italic, List, 'Inline code': Code, 'Code block': SquareCode }[format];
          return <button className="button button-quiet icon-button" key={format} type="button" title={format} aria-label={format}
            onClick={() => {
              if (!area.current) return;
              const result = formatMarkdown(value, area.current.selectionStart, area.current.selectionEnd, format);
              onChange(result.value);
              requestAnimationFrame(() => { area.current?.focus(); area.current?.setSelectionRange(result.start, result.end); });
            }}><Icon size={14} aria-hidden="true" /></button>;
        })}
      </div>}
      <textarea id={id} ref={area} autoFocus={focus} rows={Math.min(8, Math.max(2, value.split('\n').length + 1))}
        className={field.literal ? 'literal-editor' : ''} required={!field.optional} value={value}
        placeholder={field.label} onChange={event => onChange(event.currentTarget.value)} />
    </div>}
  </div>;
}

function Editor(props: Props) {
  const session = useCardSession();
  const ask = useConfirmation();
  const [initial] = useState(() => props.fields.map(field => field.value));
  const [values, setValues] = useState(initial);
  const [revision, setRevision] = useState(session.saved.revision);
  const [baseline] = useState(() => JSON.stringify(session.saved.report));
  const [failure, setFailure] = useState<{ message: string; reload?: boolean }>();
  const [working, setWorking] = useState(false);
  const [conflicted, setConflicted] = useState(false);
  const changed = values.some((value, i) => value !== initial[i]);
  const dirty = changed || Boolean(props.newCard && values.some(Boolean));
  const empty = props.empty ? props.empty(values) : values.every(value => !value.trim());
  const deleting = Boolean(props.remove && empty);
  const valid = deleting || props.fields.every((field, i) => field.optional || values[i].trim());
  useEffect(() => { session.dirty(dirty); }, [dirty]);
  async function commit(changes: CardChanges) {
    setWorking(true);
    try {
      const result = await session.save({ id: session.saved.id, nodeId: props.nodeId, revision, changes });
      if (result.ok) session.close();
      else setFailure(result);
    } catch { setFailure({ message: 'Could not save this card. Reload before retrying.', reload: true }); }
    finally { setWorking(false); }
  }
  async function reload() {
    setWorking(true);
    try {
      const latest = await session.refresh();
      if (latest && JSON.stringify(latest.report) === baseline) { setRevision(latest.revision); setFailure(undefined); }
      else { setConflicted(true); setFailure({ message: 'The saved report changed. Your draft is preserved; discard and reopen to edit the latest values.' }); }
    } catch { setFailure({ message: 'Could not reload the report.', reload: true }); }
    finally { setWorking(false); }
  }
  const fields = props.fields.map((field, i) => <EditField key={i} field={field} value={values[i]} focus={i === 0}
    onChange={value => {
      const next = values.map((old, index) => index === i ? value : old);
      setValues(next); session.dirty(next.some((v, index) => v !== initial[index]));
    }} />);
  const footer = <div className="inline-editor-footer">
    {failure && <div className="editor-error" role="alert">{failure.message}{failure.reload && <button type="button" className="button" onClick={() => void reload()}>Reload saved report</button>}</div>}
    <div className="editor-save-actions">
      <button type="button" className="button" onClick={async () => { if (!dirty || await ask(discardWarning)) session.close(); }}><X size={14}/> Discard</button>
      <button type="submit" className="button button-primary" disabled={!dirty || !valid || working || Boolean(failure?.reload) || conflicted}><Save size={14}/> Save</button>
    </div>
  </div>;
  return <form noValidate className="inline-card-editor" aria-label={'Edit ' + props.label} onSubmit={event => {
    event.preventDefault();
    if (!dirty || !valid || working || session.disabled || failure?.reload || conflicted) return;
    if (deleting) { void (async () => { if (await ask(deleteWarning(props.label))) await commit(props.remove!()); })(); return; }
    const changes = props.changes ? props.changes(values) : { textEdits: props.fields.flatMap((field, i) => valueChanged(i) ? [{ path: field.path!, value: field.optional && !values[i].trim() ? null : values[i] }] : []) };
    void commit(changes);
    function valueChanged(i: number) { return values[i] !== initial[i]; }
  }}>
    <fieldset disabled={session.disabled || working}>{props.edit ? props.edit(fields, footer) : <>{fields}{footer}</>}</fieldset>
  </form>;
}

const deleteWarning = (label: string) => ({ title: 'Delete ' + label + '?', message: 'This content will be removed from the saved report.', confirmLabel: 'Delete' });

/** The same card layout owns both modes; content is swapped in place, never duplicated. */
export function EditableCard(props: Props) {
  const session = useCardSession();
  const ask = useConfirmation();
  const [failure, setFailure] = useState<{ message: string; reload?: boolean }>();
  async function remove() {
    if (!props.remove || session.disabled || session.active || !await ask(deleteWarning(props.label))) return;
    setFailure(undefined);
    try {
      const result = await session.save({ id: session.saved.id, nodeId: props.nodeId, revision: session.saved.revision, changes: props.remove() });
      if (!result.ok) setFailure(result);
    } catch { setFailure({ message: 'Could not confirm deletion. Reload the saved report before retrying.', reload: true }); }
  }
  if (session.active === props.cardKey) return <Editor key={props.cardKey} {...props} />;
  if (props.newCard) return null;
  return <>{props.read(<div className="card-header-actions">
    <CopyStatement text={props.copyText} label={'Copy ' + props.label} />
    <button type="button" className="button button-quiet icon-button edit-card" title={'Edit ' + props.label} aria-label={'Edit ' + props.label}
      disabled={session.disabled} onClick={async () => { if (await session.start(props.cardKey)) props.onStart?.(); }}>
      <Pencil size={15} aria-hidden="true"/>
    </button>
    {props.remove && <button type="button" className="button button-quiet icon-button delete-card"
      title={session.active ? 'Finish the active edit first' : 'Delete ' + props.label} aria-label={'Delete ' + props.label}
      disabled={session.disabled || Boolean(session.active) || Boolean(failure?.reload)} onClick={() => void remove()}>
      <Trash2 size={15} aria-hidden="true"/>
    </button>}
  </div>)}{failure && <div className="editor-error" role="alert">{failure.message}
    {failure.reload && <button className="button" type="button" disabled={session.disabled || Boolean(session.active)}
      onClick={async () => { if (await session.refresh()) setFailure(undefined); }}>Reload saved report</button>}</div>}</>;

}
