import { useConfirmation } from './Confirmation';
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy, Download, Layers3, Link2Off, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { isResearchMethod } from '../../../shared/research_methods';
import {
  maxStrategyFileBytes, parseStrategy, type PromptStrategy, type StrategyInput, type StrategyLibrary,
} from '../../../shared/strategy';
import type { InvestigationSummary } from '../../../shared/workspace';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const importDate = { format: (date: Date) => dateFormat.format(date) + ' · ' + timeFormat.format(date) };

export function StrategyLabel({ id, strategies, history = strategies, name, showMissing = false }: {
  id?: string;
  strategies: PromptStrategy[];
  history?: PromptStrategy[];
  name?: string;
  showMissing?: boolean;
}) {
  const index = strategies.findIndex(strategy => strategy.id === id);
  const label = (index >= 0 ? strategies[index]?.name : undefined) ??
    name ?? history.find(strategy => strategy.id === id)?.name ?? 'Unknown strategy';
  return <span className="strategy-attribution">
    <span className="strategy-label" data-palette={index < 0 ? 'unavailable' : index % 5} title={label}>{label}</span>
    {showMissing && index < 0 && <span className="strategy-missing"><Link2Off size={13} aria-hidden="true" /> Not found strategy</span>}
  </span>;
}

/** Accessible, styled strategy picker shared by the adjacent prompt actions. */
export function StrategyPicker({ strategies, value, disabled, onChange }: {
  strategies: PromptStrategy[];
  value: string;
  disabled: boolean;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef(new Map<string, HTMLButtonElement>());
  const chosen = strategies.find(strategy => strategy.id === value);
  const palette = (id: string) => strategies.findIndex(item => item.id === id) % 5;
  const focusId = useRef<string>();
  useEffect(() => {
    if (!open) return;
    items.current.get(focusId.current ?? value)?.focus();
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open, value]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) trigger.current?.focus();
  }
  function show(id: string) {
    focusId.current = id;
    setOpen(true);
  }
  return <div className="strategy-picker" ref={root} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node)) close(false);
  }}>
    <button ref={trigger} type="button" className="strategy-picker-trigger" disabled={disabled}
      aria-label={'Strategy: ' + (chosen?.name ?? 'Choose strategy')} aria-haspopup="menu"
      aria-expanded={open} title={chosen?.name}
      onClick={() => open ? close(false) : show(value)}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          show(event.key === 'ArrowDown' ? (strategies[0]?.id ?? value) : (strategies.at(-1)?.id ?? value));
        }
      }}>
      <Layers3 size={16} className="strategy-picker-icon" aria-hidden="true" />
      <span className="strategy-picker-current">{chosen?.name ?? 'Choose strategy'}</span>
      <ChevronDown size={15} className="strategy-picker-chevron" aria-hidden="true" />
    </button>
    {open && <div className="strategy-picker-menu" role="menu" aria-label="Choose strategy" onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return; }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const index = strategies.findIndex(item => items.current.get(item.id) === document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? strategies.length - 1
        : event.key === 'ArrowDown' ? (index + 1) % strategies.length
          : (index <= 0 ? strategies.length - 1 : index - 1);
      items.current.get(strategies[next]?.id)?.focus();
    }}>
      {[
        { label: 'Built-in strategies', items: strategies.filter(item => isResearchMethod(item.id)) },
        { label: 'My strategies', items: strategies.filter(item => !isResearchMethod(item.id)) },
      ].filter(group => group.items.length).map(group => <div key={group.label} role="group" aria-label={group.label}>
        <p className="menu-heading">{group.label}</p>
        {group.items.map(item => <button key={item.id} type="button" role="menuitemradio" aria-checked={item.id === value}
          className="strategy-picker-option" ref={element => {
            if (element) items.current.set(item.id, element);
            else items.current.delete(item.id);
          }} onClick={() => { onChange(item.id); close(true); }}>
          <span className="strategy-option-mark" data-palette={palette(item.id)} aria-hidden="true"><Layers3 size={15} /></span>
          <span className="strategy-option-name">{item.name}</span>
          {item.id === value && <Check size={16} className="strategy-option-check" aria-hidden="true" />}
        </button>)}
      </div>)}
    </div>}
  </div>;
}

function downloadStrategy(strategy: PromptStrategy) {
  const { name, instructions } = strategy;
  const file = new Blob([JSON.stringify({ name, instructions }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'flowlens-strategy.json';
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
}

export function StrategyLibraryPanel({ all, library, loading, loadError, builderBusy, onOpenBuilder, onReload, onAdd, onRemove, onClose }: {
  all: PromptStrategy[];
  library?: StrategyLibrary;
  loading: boolean;
  loadError?: string;
  builderBusy: boolean;
  onOpenBuilder: (button: HTMLButtonElement) => void;
  onReload: () => Promise<void>;
  onAdd: (strategy: StrategyInput) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  onClose: () => void;
}) {
  const ask = useConfirmation();
  const input = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ error?: boolean; text: string }>();
  useEffect(() => {
    if (!message || message.error) return;
    const timer = window.setTimeout(() => setMessage(undefined), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);
  const [viewId, setViewId] = useState<string>();
  const custom = all.filter(item => !isResearchMethod(item.id));
  const viewed = custom.find(item => item.id === viewId);

  async function change(operation: () => Promise<void>, success: string) {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setMessage(undefined);
    try {
      await operation();
      setMessage({ text: success });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : 'Could not update your strategy library.' });
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return <section className="instruction-panel strategy-panel strategy-library" aria-label="Manage strategies">
    <div className="panel-heading">
      <h2>Manage strategies</h2>
      <div className="strategy-library-toolbar">
        <button type="button" className="button" disabled={builderBusy || saving}
          onClick={event => onOpenBuilder(event.currentTarget)}><Sparkles size={15} aria-hidden="true" /> Strategy Builder</button>
        <button type="button" className="button button-primary" disabled={!library || loading || saving}
          onClick={() => input.current?.click()}><Upload size={15} aria-hidden="true" /> Import Strategy</button>
        <button type="button" className="button icon-button button-quiet" disabled={saving} aria-label="Close strategies"
          onClick={onClose}><X size={16} aria-hidden="true" /></button>
      </div>
    </div>
    <input ref={input} type="file" accept=".json,application/json" hidden aria-label="Import strategy JSON file" onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (!file) return;
      void change(async () => {
        if (file.size > maxStrategyFileBytes) throw new Error('The strategy file exceeds 300 KB.');
        await onAdd(parseStrategy(await file.text()));
      }, 'Strategy available in your library.');
    }} />
    {loading && <p role="status">Loading strategies…</p>}
    {(loadError || message?.error) && <div>
      <p className="error-text" role="alert">{loadError ?? message?.text}</p>
      <button type="button" className="button button-quiet" disabled={loading || saving} onClick={() => {
        setMessage(undefined);
        void onReload();
      }}>Reload strategies</button>
    </div>}
    {message && !message.error && <p role="status">{message.text}</p>}
    <section className="strategy-library-group" aria-label="My strategies">
      {!custom.length && !loading && <p className="strategy-empty">No custom strategies yet.</p>}
      <ul className="strategy-list">
        {custom.map(strategy => {
          const open = viewed?.id === strategy.id;
          const Icon = open ? ChevronDown : ChevronRight;
          return <li key={strategy.id} className="strategy-entry">
            <button type="button" className="strategy-entry-toggle" aria-expanded={open}
              onClick={() => setViewId(open ? undefined : strategy.id)}>
              <StrategyLabel id={strategy.id} strategies={all} />
              <Icon size={16} aria-hidden="true" />
            </button>
            {open && <div className="strategy-details">
              <textarea readOnly rows={7} aria-label={strategy.name + ' instructions'} value={strategy.instructions} />
              <div className="instruction-actions">
                <button type="button" className="button button-quiet" onClick={() => downloadStrategy(strategy)}>
                  <Download size={15} aria-hidden="true" /> Download JSON
                </button>
                <button type="button" className="button button-danger" disabled={saving || loading} onClick={async () => {
                  if (await ask({ title: 'Remove strategy?', message: 'Remove ' + strategy.name + ' from your strategy selector? Existing reports keep their attribution.', confirmLabel: 'Remove' })) {
                    void change(async () => {
                      await onRemove(strategy.id);
                      setViewId(undefined);
                    }, 'Strategy removed.');
                  }
                }}><Trash2 size={14} aria-hidden="true" /> Remove</button>
              </div>
            </div>}
          </li>;
        })}
      </ul>
    </section>
  </section>;
}

export function StrategyBuilderPanel({ flows, strategies, history, busy, preview, feedback, onClose, onCopy }: {
  flows: InvestigationSummary[];
  strategies: PromptStrategy[];
  history: PromptStrategy[];
  busy: boolean;
  preview: boolean;
  feedback?: { message?: string; error?: boolean; prompt?: string };
  onClose: () => void;
  onCopy: (goal: string, starting?: PromptStrategy, reportId?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fallback = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);
  useEffect(() => {
    if (feedback?.prompt) {
      fallback.current?.focus();
      fallback.current?.select();
    }
  }, [feedback?.prompt]);
  const [goal, setGoal] = useState('');
  const [startingId, setStartingId] = useState('');
  const [reportId, setReportId] = useState('');
  const report = flows.find(flow => flow.id === reportId);
  const original = history.find(strategy => strategy.id === (report?.strategyId ?? report?.method));

  function closeBuilder() {
    if (busy) return;
    dialog.current?.close();
    onClose();
  }

  return <dialog ref={dialog} className="strategy-builder-dialog strategy-panel" aria-labelledby="strategy-builder-title"
    onCancel={event => { event.preventDefault(); closeBuilder(); }}>
    <div className="panel-heading">
      <h2 id="strategy-builder-title">Strategy Builder</h2>
      <button type="button" className="button icon-button button-quiet" disabled={busy} aria-label="Close strategy builder"
        onClick={closeBuilder}><X size={16} aria-hidden="true" /></button>
    </div>
    <form onSubmit={event => {
      event.preventDefault();
      onCopy(goal, strategies.find(strategy => strategy.id === startingId), report?.id);
    }}>
      <div className="builder-field builder-goal">
        <label htmlFor="strategy-goal">Goal (optional)</label>
        <textarea id="strategy-goal" rows={5} maxLength={4000} value={goal} onChange={event => setGoal(event.currentTarget.value)} />
      </div>
      <div className="builder-field">
      <label htmlFor="strategy-starting">Starting strategy (optional)</label>
      <select id="strategy-starting" value={strategies.some(strategy => strategy.id === startingId) ? startingId : ''}
        onChange={event => setStartingId(event.currentTarget.value)}>
        <option value="">None</option>
        {strategies.map(strategy => <option key={strategy.id} value={strategy.id}>{strategy.name}</option>)}
      </select>
      </div>
      <div className="builder-field">
      <label htmlFor="strategy-report">Reference report (optional)</label>
      <select id="strategy-report" value={report?.id ?? ''} disabled={preview} onChange={event => setReportId(event.currentTarget.value)}>
        <option value="">None</option>
        {flows.map(flow => <option key={flow.id} value={flow.id}>
          {flow.name}{flow.importedAt && Number.isFinite(Date.parse(flow.importedAt)) ? ' · ' + importDate.format(new Date(flow.importedAt)) : ''}
        </option>)}
      </select>
      </div>
      {report && <p className="builder-wide" role="status">{original ? <>Original strategy <StrategyLabel id={original.id} strategies={strategies} history={history} name={report.strategyName} showMissing /></> :
        'Original strategy unavailable. You can continue with the report or add a starting strategy.'}</p>}
      <button type="submit" className="button button-primary" disabled={busy}>
        <Copy size={15} aria-hidden="true" /> {busy ? 'Preparing…' : 'Copy Strategy Builder Prompt'}
      </button>
    </form>
    {feedback?.message && <div className={'builder-feedback' + (feedback.error ? ' error-text' : '')}
      role={feedback.error ? 'alert' : 'status'}>{feedback.message}</div>}
    {feedback?.prompt && <label>Prompt<textarea ref={fallback} readOnly rows={5} value={feedback.prompt} /></label>}
  </dialog>;
}
