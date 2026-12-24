import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, CircleHelp, MessageSquare, Minus, X } from 'lucide-react';
import type { Assessment, ReviewDecision, ReviewTarget, ReviewUpdate } from '../../../shared/review';
import type { WorkspaceResult } from '../../../src/definitions';
import type { SavedInvestigation } from '../../../shared/workspace';
import { useConfirmation } from './Confirmation';

const options = [
  { value: 'accepted', label: 'Accept', icon: Check },
  { value: 'questioned', label: 'Question', icon: CircleHelp },
  { value: 'rejected', label: 'Reject', icon: X },
] as const;
const kinds = [
  { value: 'overview', label: 'Overview' },
  { value: 'primary', label: 'Primary' },
  { value: 'influencing', label: 'Influencing' },
  { value: 'knowledge', label: 'Knowledge' },
] as const;
const labelFor = (decision?: string) => decision ? decision[0].toUpperCase() + decision.slice(1) : 'Unreviewed';
const iconFor = (decision?: string) => options.find(option => option.value === decision)?.icon ?? Minus;

export function ReviewProgress({ targets, assessments, onNavigate }: {
  targets: ReviewTarget[]; assessments: Assessment[]; onNavigate: (target: ReviewTarget) => void;
}) {
  const byId = new Map(assessments.map(a => [a.targetId, a]));
  const counts = options.map(o => targets.filter(t => byId.get(t.id)?.decision === o.value).length);
  const total = counts.reduce((sum, n) => sum + n, 0);
  const unreviewed = targets.length - total;
  const percent = Math.round(total / Math.max(1, targets.length) * 100);
  return <section className="review-progress" aria-label="Review progress">
    <div className="review-progress-heading">
      <h3>Review progress</h3>
      <div className="review-progress-total"><span>{total} of {targets.length} reviewed</span><strong>{percent}%</strong></div>
    </div>
    <div className="review-progress-track" role="progressbar" aria-label="Reviewed findings" aria-valuemin={0} aria-valuemax={targets.length} aria-valuenow={total}>
      {options.map((o, i) => counts[i] > 0 && <span key={o.value} className={'review-' + o.value} style={{ flex: counts[i] }} />)}
      {unreviewed > 0 && <span className="review-unreviewed" style={{ flex: unreviewed }} />}
    </div>
    <div className="review-counts">
      {[...options.map((o, i) => ({ value: o.value, count: counts[i] })), { value: 'unreviewed', count: unreviewed }].map(o =>
        <span key={o.value} className={'review-legend review-' + o.value}><i aria-hidden="true"/><strong>{o.count}</strong> {labelFor(o.value)}</span>
      )}
    </div>
    <div className="review-marker-groups">
      {kinds.map(kind => {
        const items = targets.filter(target => target.kind === kind.value);
        if (!items.length) return null;
        return <div key={kind.value} className={'review-marker-group review-kind-' + kind.value}>
          <span className="review-kind-label">{kind.label}</span>
          <div className="review-markers">
            {items.map(target => <ReviewMarker key={target.id} target={target} assessment={byId.get(target.id)} onNavigate={() => onNavigate(target)}/>)}
          </div>
        </div>;
      })}
    </div>
  </section>;
}

function ReviewMarker({ target, assessment, onNavigate }: { target: ReviewTarget; assessment?: Assessment; onNavigate: () => void }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const close = useCallback(() => setVisible(false), []);
  useAnchoredPosition(visible, trigger, preview, close);
  const status = assessment?.decision ?? 'unreviewed';
  const Icon = iconFor(assessment?.decision);
  return <>
    <button ref={trigger} type="button" className={'review-marker review-' + status}
      aria-label={target.label + ': ' + labelFor(status)} aria-describedby={visible ? id : undefined}
      onMouseEnter={() => setVisible(true)} onMouseLeave={close} onFocus={() => setVisible(true)} onBlur={close}
      onKeyDown={event => { if (event.key === 'Escape') close(); }}
      onClick={() => { close(); onNavigate(); }}>
      <Icon size={12} strokeWidth={2.6} aria-hidden="true"/>
    </button>
    {visible && createPortal(<div ref={preview} className="review-marker-preview" id={id} role="tooltip">
      <div className="review-preview-heading"><strong>{target.label}</strong><span className={'review-current review-' + status}>{labelFor(status)}</span></div>
      <p>{target.summary.slice(0, 300)}{target.summary.length > 300 ? '…' : ''}</p>
      {assessment?.comment && <p className="review-preview-comment"><strong>Comment:</strong> {assessment.comment.slice(0, 300)}{assessment.comment.length > 300 ? '…' : ''}</p>}
    </div>, document.body)}
  </>;
}

type DialogSession = {
  active?: string;
  open: (id: string) => Promise<boolean>;
  close: (id: string) => void;
  dirty: (id: string, value: boolean) => void;
};
const DialogContext = createContext<DialogSession | null>(null);
function useReviewSession() {
  const session = useContext(DialogContext);
  if (!session) throw new Error('ReviewControls requires a review dialog provider.');
  return session;
}

/** One assessment editor across reports and duplicate node occurrences. */
export function ReviewDialogProvider({ children }: { children: ReactNode }) {
  const ask = useConfirmation();
  const [active, setActive] = useState<string>();
  const current = useRef<{ id: string; dirty: boolean }>();
  const close = useCallback((id: string) => {
    if (current.current?.id !== id) return;
    current.current = undefined;
    setActive(undefined);
  }, []);
  async function open(id: string) {
    if (current.current?.id === id) return true;
    if (current.current?.dirty && !await ask({ title: 'Discard unsaved review?', message: 'Your review draft has not been saved.', confirmLabel: 'Discard' })) return false;
    current.current = { id, dirty: false };
    setActive(id);
    return true;
  }
  function dirty(id: string, value: boolean) {
    if (current.current?.id === id) current.current.dirty = value;
  }
  return <DialogContext.Provider value={{ active, open, close, dirty }}>{children}</DialogContext.Provider>;
}

/** Place the dialog beside its tag, falling below/above when the panel is narrow. */
function useAnchoredPosition(open: boolean, trigger: React.RefObject<HTMLButtonElement>, dialog: React.RefObject<HTMLDivElement>, close: () => void) {
  useLayoutEffect(() => {
    if (!open || !trigger.current || !dialog.current) return;
    const button = trigger.current;
    const panel = dialog.current;
    function position() {
      if (!button.getClientRects().length) { close(); return; }
      const anchor = button.getBoundingClientRect();
      const popup = panel.getBoundingClientRect();
      const w = document.documentElement.clientWidth;
      const h = document.documentElement.clientHeight;
      const margin = 10;
      const gap = 8;
      const maxLeft = Math.max(margin, w - popup.width - margin);
      const maxTop = Math.max(margin, h - popup.height - margin);
      let left: number;
      let top: number;
      if (anchor.right + gap + popup.width <= w - margin) {
        left = anchor.right + gap;
        top = anchor.top;
      } else {
        left = anchor.right - popup.width;
        top = anchor.bottom + gap;
        if (top + popup.height > h - margin && anchor.top - gap - popup.height >= margin) {
          top = anchor.top - gap - popup.height;
        }
      }
      panel.style.left = Math.min(maxLeft, Math.max(margin, left)) + 'px';
      panel.style.top = Math.min(maxTop, Math.max(margin, top)) + 'px';
      panel.style.visibility = 'visible';
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(button);
    observer.observe(panel);
    window.addEventListener('resize', position);
    // Capture scrolling both in Jira's iframe viewport and inside the Explorer.
    window.addEventListener('scroll', position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open, trigger, dialog, close]);
}

export function ReviewControls({ targetId, assessment, disabled, revision, onSave, onRefresh }: {
  targetId: string; assessment?: Assessment; disabled: boolean; revision: string;
  onSave: (update: ReviewUpdate, revision: string) => Promise<WorkspaceResult<SavedInvestigation>>;
  onRefresh: () => Promise<unknown>;
}) {
  const session = useReviewSession();
  const id = useId();
  const open = session.active === id;
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const [decision, setDecision] = useState<ReviewDecision | 'unreviewed'>('unreviewed');
  const [comment, setComment] = useState('');
  const [baseRevision, setBaseRevision] = useState(revision);
  const [initial, setInitial] = useState<{ decision: ReviewDecision | 'unreviewed'; comment: string }>({ decision: 'unreviewed', comment: '' });
  const [error, setError] = useState<{ message: string; reload?: boolean }>();
  const [busy, setBusy] = useState(false);
  const changed = decision !== initial.decision || comment !== initial.comment;
  const blocked = disabled || busy || !!error?.reload;
  const close = useCallback(() => session.close(id), [session.close, id]);

  useAnchoredPosition(open, trigger, dialog, close);
  useEffect(() => () => session.close(id), [session.close, id]);
  useEffect(() => { if (open) session.dirty(id, changed); }, [open, changed, id, session.dirty]);
  useEffect(() => {
    if (open) (dialog.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? dialog.current?.querySelector<HTMLElement>('.review-choice'))?.focus({ preventScroll: true });
  }, [open]);

  function discard() { close(); trigger.current?.focus({ preventScroll: true }); }

  async function begin() {
    if (disabled || busy || open) return;
    const next = { decision: assessment?.decision ?? 'unreviewed' as const, comment: assessment?.comment ?? '' };
    setDecision(next.decision); setComment(next.comment); setInitial(next);
    setError(undefined); setBaseRevision(revision);
    await session.open(id);
  }
  async function save() {
    if (blocked || !changed) return;
    setBusy(true); setError(undefined);
    try {
      const result = await onSave({ targetId, decision, ...(decision !== 'unreviewed' && comment.trim() && { comment }) }, baseRevision);
      if (!result.ok) setError(result);
      else discard();
    } catch { setError({ message: 'Could not confirm the assessment. Reload the report before retrying.', reload: true }); }
    finally { setBusy(false); }
  }
  async function reload() {
    setBusy(true);
    try { await onRefresh(); discard(); }
    catch { setError({ message: 'Could not reload the report.', reload: true }); }
    finally { setBusy(false); }
  }
  const state = assessment?.decision ?? 'unreviewed';
  const Icon = iconFor(assessment?.decision);
  return <>
    <button ref={trigger} type="button" className={'review-tag review-' + state}
      data-review-target={targetId} aria-label={'Review: ' + labelFor(state)} title={assessment?.comment || 'Review this information'}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id + '-dialog' : undefined}
      disabled={disabled || busy} onClick={() => void begin()}>
      <Icon size={13} strokeWidth={2.5} aria-hidden="true"/><span>{labelFor(state)}</span>
      {assessment?.comment && <MessageSquare size={11} aria-hidden="true"/>}<ChevronDown size={12} className="review-tag-chevron" aria-hidden="true"/>
    </button>
    {open && createPortal(<div ref={dialog} id={id + '-dialog'} className="review-dialog" role="dialog" aria-labelledby={id + '-heading'}
      onKeyDown={event => { if (event.key === 'Escape' && !busy) { event.stopPropagation(); discard(); } }}>
      <div className="review-dialog-heading"><h3 id={id + '-heading'}>Review finding</h3><span className={'review-current review-' + state}>{labelFor(state)}</span></div>
      <div role="group" aria-label="Review decision" className="review-dialog-options">
        {options.map(({ value, label, icon: OptionIcon }) => <button key={value} type="button"
          className={'review-choice review-' + value} aria-pressed={decision === value} disabled={blocked}
          onClick={() => setDecision(value)}><OptionIcon size={16} aria-hidden="true"/>{label}</button>)}
      </div>
      <label className="review-dialog-comment" htmlFor={id + '-comment'}><span>Comment <small>(optional)</small></span>
        <textarea id={id + '-comment'} placeholder="Add feedback or a question…" value={comment} maxLength={4000} rows={3}
          disabled={blocked} onChange={event => setComment(event.currentTarget.value)}/>
      </label>
      {assessment && <button type="button" className="review-reset" disabled={blocked || decision === 'unreviewed'}
        onClick={() => { setDecision('unreviewed'); setComment(''); }}>Reset to unreviewed</button>}
      {error && <div role="alert" className="review-dialog-error">{error.message}
        {error.reload && <button type="button" className="button button-quiet" disabled={busy || disabled} onClick={() => void reload()}>Reload &amp; discard draft</button>}
      </div>}
      <div className="review-dialog-footer">
        <button type="button" className="button" disabled={busy} onClick={discard}>Discard</button>
        <button type="button" className="button button-primary" disabled={blocked || !changed || (decision === 'unreviewed' && !assessment)}
          onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </div>, document.body)}
  </>;
}
