import { useEffect, useRef, useState } from 'react';
import type { CardChanges, CardSave } from '../../../shared/card_edit';
import type { InvestigationNode } from '../../../shared/inspection';
import type { SavedInvestigation } from '../../../shared/workspace';
import type { WorkspaceResult } from '../../../src/definitions';
import { formatMarkdown, markdownFormats, type MarkdownFormat } from './inspection/markdown';

export type SaveCard = (args: CardSave) => Promise<WorkspaceResult<SavedInvestigation>>;

function MarkdownField({ label, value, onChange }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const textarea = useRef<HTMLTextAreaElement>(null);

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
      <label>{label}<textarea ref={textarea} value={value} rows={3} onChange={event => onChange(event.currentTarget.value)} /></label>
      <div className="format-controls" role="group" aria-label={'Formatting for ' + label}>
        {markdownFormats.map(format => (
          <button className="button button-quiet" key={format} type="button" onClick={() => apply(format)}>{format}</button>
        ))}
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
        setFailure({ message: 'The saved card changed. Your draft is still available below. Copy what you want to keep, then cancel and reopen the editor to work from the latest card.' });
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
        <label>Title<input value={fields.title ?? base.title} required onChange={event => field('title', event.currentTarget.value)} /></label>
        <MarkdownField label="Description" value={fields.subheader === undefined ? base.subheader ?? '' : fields.subheader ?? ''}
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
        {blocks.map((block, position) => {
          const update = (changes: Partial<EditorBlock>) =>
            setBlocks(blocks.map(item => item.key === block.key ? { ...item, ...changes } : item));
          const label = 'Block ' + (position + 1);
          const literal = block.type.toLowerCase() === 'code';
          return (
            <div key={block.key} className="editor-block">
              {block.index === undefined
                ? <label>Statement type<input required value={block.type} onChange={event => update({ type: event.currentTarget.value })} /></label>
                : <p className="statement-label">{block.type}</p>}
              <label>{label} title<input value={block.title} onChange={event => update({ title: event.currentTarget.value })} /></label>
              {literal
                ? <label>{label} code<textarea className="literal-editor" rows={4} value={block.text}
                    onChange={event => update({ text: event.currentTarget.value })} /></label>
                : <MarkdownField label={label + ' text'} value={block.text} onChange={text => update({ text })} />}
              <button className="button button-quiet" type="button" onClick={() => setBlocks(blocks.filter(item => item.key !== block.key))}>
                Remove {label.toLowerCase()}
              </button>
            </div>
          );
        })}
        <div className="editor-actions">
          <button type="button" className="button" onClick={() => setBlocks([...blocks, { key: nextKey.current++, title: '', text: '', type: 'note' }])}>Add statement</button>
          <button type="button" className="button" onClick={() => setBlocks([...blocks, { key: nextKey.current++, title: '', text: '', type: 'action' }])}>Add action</button>
          <button type="button" className="button" onClick={cancel}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={!dirty || Boolean(failure?.reload) || conflicted}>
            {disabled ? 'Saving…' : 'Save'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
