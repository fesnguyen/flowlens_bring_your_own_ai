import { useEffect, useId, useRef, useState } from 'react';
import { Bold, Code, Italic, List, Plus, Save, SquareCode, Trash2, X } from 'lucide-react';
import type { CardChanges, CardSave } from '../../../shared/card_edit';
import type { InvestigationNode } from '../../../shared/inspection';
import type { SavedInvestigation } from '../../../shared/workspace';
import type { WorkspaceResult } from '../../../src/definitions';
import { formatMarkdown, markdownFormats, type MarkdownFormat } from './inspection/markdown';

export type SaveCard = (args: CardSave) => Promise<WorkspaceResult<SavedInvestigation>>;

function MarkdownField({ label, value, onChange, placeholder }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();

  function apply(format: MarkdownFormat) {
    const field = textarea.current;
    if (!field) return;
    const result = formatMarkdown(value, field.selectionStart, field.selectionEnd, format);
    onChange(result.value);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(result.start, result.end);
    });
  }

  return (
    <div className="editor-field">
      <label htmlFor={fieldId}>{label}</label>
        <div className="markdown-editor">
          <div className="format-controls" role="group" aria-label={'Formatting for ' + label}>
            {markdownFormats.map(format => {
              const Icon = { Bold, Italic, List, 'Inline code': Code, 'Code block': SquareCode }[format];
              return <button className="button button-quiet icon-button" key={format} type="button"
                title={format} aria-label={format} onClick={() => apply(format)}><Icon size={15} aria-hidden="true" /></button>;
            })}
          </div>
          <textarea id={fieldId} ref={textarea} placeholder={placeholder} value={value} rows={3}
            onChange={event => onChange(event.currentTarget.value)} />
        </div>
    </div>
  );
}

type EditorBlock = { key: number; index?: number; title: string; text: string; type: string };

function initialBlocks(node: InvestigationNode): EditorBlock[] {
  return (node.content ?? []).map(({ title, text, type }, index) => ({ key: index, index, title: title ?? '', text, type }));
}

export function CardEditor({ saved, node, disabled, onDirty, onClose, onSave, onRefresh }: {
  saved: SavedInvestigation;
  node: InvestigationNode;
  disabled: boolean;
  onDirty: (dirty: boolean) => void;
  onClose: () => void;
  onSave: SaveCard;
  onRefresh: () => Promise<SavedInvestigation | undefined>;
}) {
  const [base] = useState(node);
  const [revision, setRevision] = useState(saved.revision);
  const [fields, setFields] = useState<CardChanges>({});
  const [blocks, setBlocks] = useState(() => initialBlocks(node));
  const nextKey = useRef(blocks.length);
  const [failure, setFailure] = useState<{ message: string; reload?: true }>();
  const [refreshing, setRefreshing] = useState(false);
  const [conflicted, setConflicted] = useState(false);
  const dirty = Boolean(Object.keys(fields).length || JSON.stringify(blocks) !== JSON.stringify(initialBlocks(base)));

  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);

  function field<K extends keyof CardChanges>(key: K, value: CardChanges[K]) {
    setFields(previous => ({ ...previous, [key]: value }));
  }

  function cancel() {
    if (!dirty || window.confirm('Discard unsaved card changes?')) onClose();
  }

  async function refresh() {
    setRefreshing(true);
    try {
      const latest = await onRefresh();
      const latestNode = latest?.report.nodes.find(item => item.id === node.id);
      setConflicted(JSON.stringify(latestNode) !== JSON.stringify(base));
      if (latest && JSON.stringify(latestNode) === JSON.stringify(base)) {
        setRevision(latest.revision);
        setFailure(undefined);
      } else {
        setFailure({ message: 'The saved card changed. Your draft is still available below. Copy what you want to keep, then discard and reopen the editor to work from the latest card.' });
      }
    } catch (error) {
      setFailure({ message: error instanceof Error ? error.message : 'Could not reload the investigation.', reload: true });
    } finally {
      setRefreshing(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (disabled || refreshing || !dirty || failure?.reload || conflicted) return;
    const changes = { ...fields };
    if (JSON.stringify(blocks) !== JSON.stringify(initialBlocks(base))) {
      changes.blocks = blocks.map(({ index, title, text, type }) => ({ index, title, text, type }));
    }
    const result = await onSave({ id: saved.id, nodeId: node.id, revision, changes });
    if (result.ok) onClose();
    else setFailure(result);
  }

  return (
    <form className="card-editor" onSubmit={save} aria-label={'Edit ' + base.title}>
      {failure && (
        <div className="editor-error" role="alert">
          <p>{failure.message}</p>
          {failure.reload && <button type="button" className="button" disabled={disabled || refreshing}
            onClick={() => void refresh()}>{refreshing ? 'Reloading…' : 'Reload saved card'}</button>}
        </div>
      )}
      <fieldset disabled={disabled || refreshing}>
        <label>Title<input autoFocus value={fields.title ?? base.title} required onChange={event => field('title', event.currentTarget.value)} /></label>
        <MarkdownField label="Description" placeholder="What is this node, and why does it matter?" value={fields.subheader === undefined ? base.subheader ?? '' : fields.subheader ?? ''}
          onChange={value => field('subheader', value || null)} />
        {base.kind === 'primary' && <>
          <MarkdownField label="Expected behavior" value={fields.expectedBehavior === undefined ? base.expectedBehavior ?? '' : fields.expectedBehavior ?? ''}
            onChange={value => field('expectedBehavior', value || null)} />
          <MarkdownField label="Observed behavior" value={fields.observedBehavior === undefined ? base.observedBehavior ?? '' : fields.observedBehavior ?? ''}
            onChange={value => field('observedBehavior', value || null)} />
        </>}
        {base.kind === 'influencing' && <>
          <MarkdownField label="Responsibility" value={fields.responsibility === undefined ? base.responsibility ?? '' : fields.responsibility ?? ''}
            onChange={value => field('responsibility', value || null)} />
          <label>Execution scenarios (one per line)
            <textarea rows={3} defaultValue={base.executionScenarios?.join('\n') ?? ''}
              onChange={event => field('executionScenarios', event.currentTarget.value.split('\n').filter(line => line.trim()))} />
          </label>
        </>}
        <div className="editor-section-heading"><strong>Statements and actions</strong></div>
        {blocks.map((block, position) => {
          const update = (changes: Partial<EditorBlock>) =>
            setBlocks(blocks.map(item => item.key === block.key ? { ...item, ...changes } : item));
          const label = 'Block ' + (position + 1);
          const literal = block.type.toLowerCase() === 'code';
          return (
            <div key={block.key} className="editor-block">
              <div className="editor-block-heading">
                <span className="statement-label">{block.index === undefined ? 'New statement' : block.type}</span>
                <button className="button button-quiet icon-button" type="button" title={'Remove ' + label.toLowerCase()}
                  aria-label={'Remove ' + label.toLowerCase()} onClick={() => setBlocks(blocks.filter(item => item.key !== block.key))}>
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
              {block.index === undefined &&
                <label>Statement type<input required value={block.type} onChange={event => update({ type: event.currentTarget.value })} /></label>}
              <label>{label} title<input value={block.title} onChange={event => update({ title: event.currentTarget.value })} /></label>
              {literal
                ? <label>{label} code<textarea className="literal-editor" rows={4} value={block.text}
                    onChange={event => update({ text: event.currentTarget.value })} /></label>
                : <MarkdownField label={label + ' text'} value={block.text} onChange={text => update({ text })} />}

            </div>
          );
        })}
        <div className="editor-actions">
          <div className="editor-add-actions">
            <button type="button" className="button button-quiet" onClick={() => setBlocks([...blocks, { key: nextKey.current++, title: '', text: '', type: 'note' }])}><Plus size={15} /> Statement</button>
            <button type="button" className="button button-quiet" onClick={() => setBlocks([...blocks, { key: nextKey.current++, title: '', text: '', type: 'action' }])}><Plus size={15} /> Action</button>
          </div>
          <div className="editor-save-actions">
            <button type="button" className="button" onClick={cancel}><X size={15} /> Discard</button>
            <button type="submit" className="button button-primary" disabled={!dirty || Boolean(failure?.reload) || conflicted}>
              <Save size={15} /> {disabled ? 'Saving…' : 'Save card'}
            </button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
