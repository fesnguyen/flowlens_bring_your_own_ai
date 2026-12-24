import { useEffect, useState } from 'react';
import { Check, CircleHelp, X, Circle } from 'lucide-react';
import type { Assessment, ReviewDecision, ReviewTarget, ReviewUpdate } from '../../../shared/review';
import type { WorkspaceResult } from '../../../src/definitions';
import type { SavedInvestigation } from '../../../shared/workspace';

const options = [
  { value: 'accepted', label: 'Accept', icon: Check },
  { value: 'questioned', label: 'Question', icon: CircleHelp },
  { value: 'rejected', label: 'Reject', icon: X },
] as const;
const labelFor = (decision?: string) => decision ? decision[0].toUpperCase() + decision.slice(1) : 'Unreviewed';
const iconFor = (decision?: string) => options.find(option => option.value === decision)?.icon ?? Circle;

export function ReviewProgress({ targets, assessments, onNavigate }: {
  targets: ReviewTarget[]; assessments: Assessment[]; onNavigate: (target: ReviewTarget) => void;
}) {
  const byId = new Map(assessments.map(a => [a.targetId, a]));
  const counts = options.map(o => targets.filter(t => byId.get(t.id)?.decision === o.value).length);
  const total = counts.reduce((sum, n) => sum + n, 0);
  return <section className="review-progress" aria-label="Review progress">
    <div className="review-progress-heading"><strong>Review progress</strong><span>{total}/{targets.length} reviewed · {Math.round(total / Math.max(1, targets.length) * 100)}%</span></div>
    <div className="review-progress-track" aria-hidden="true">
      {options.map((o, i) => <span key={o.value} className={'review-' + o.value} style={{ flex: counts[i] }} />)}
      <span className="review-unreviewed" style={{ flex: targets.length - total }} />
    </div>
    <div className="review-counts">{options.map((o, i) => <span key={o.value}>{counts[i]} {labelFor(o.value).toLowerCase()}</span>)}<span>{targets.length - total} unreviewed</span></div>
    <div className="review-markers">
      {targets.map(target => {
        const assessment = byId.get(target.id);
        const Icon = iconFor(assessment?.decision);
        return <button key={target.id} type="button" className={'review-marker review-' + (assessment?.decision ?? 'unreviewed') + ' review-kind-' + target.kind}
          aria-label={target.label + ': ' + labelFor(assessment?.decision)} onClick={() => onNavigate(target)}>
          <Icon size={14} aria-hidden="true"/><span className="review-tooltip" role="tooltip"><strong>{target.label} · {labelFor(assessment?.decision)}</strong>
            <span>{target.summary.slice(0, 300)}</span>{assessment?.comment && <span>Comment: {assessment.comment.slice(0, 300)}</span>}</span>
        </button>;
      })}
    </div>
  </section>;
}

export function ReviewControls({ targetId, assessment, disabled, onSave, onRefresh }: {
  targetId: string; assessment?: Assessment; disabled: boolean;
  onSave: (update: ReviewUpdate) => Promise<WorkspaceResult<SavedInvestigation>>;
  onRefresh: () => Promise<unknown>;
}) {
  const [decision, setDecision] = useState<ReviewDecision | 'unreviewed'>(assessment?.decision ?? 'unreviewed');
  const [comment, setComment] = useState(assessment?.comment ?? '');
  const [error, setError] = useState<{ message: string; reload?: boolean }>();
  const [busy, setBusy] = useState(false);
  useEffect(() => { setDecision(assessment?.decision ?? 'unreviewed'); setComment(assessment?.comment ?? ''); setError(undefined); }, [assessment?.decision, assessment?.comment]);
  const changed = decision !== (assessment?.decision ?? 'unreviewed') || comment !== (assessment?.comment ?? '');
  const blocked = disabled || busy || !!error?.reload;
  async function save(next = decision) {
    if (blocked) return;
    setBusy(true); setError(undefined);
    try {
      const result = await onSave({ targetId, decision: next, ...(next !== 'unreviewed' && comment.trim() && { comment }) });
      if (!result.ok) setError(result);
      else { setDecision(next); if (next === 'unreviewed') setComment(''); }
    } catch { setError({ message: 'Could not confirm the assessment. Reload the report before retrying.', reload: true }); }
    finally { setBusy(false); }
  }
  return <div className="review-controls" data-review-target={targetId} tabIndex={-1}>
    <div className="review-controls-row"><span className="review-label">Review · {labelFor(assessment?.decision)}</span>
      {options.map(({ value, label, icon: Icon }) => <button key={value} type="button" className={'button review-choice review-' + value}
        aria-pressed={decision === value} disabled={blocked} onClick={() => setDecision(value)}><Icon size={14} aria-hidden="true"/>{label}</button>)}
      {assessment && <button type="button" className="button button-quiet" disabled={blocked} onClick={() => void save('unreviewed')}>Clear</button>}
    </div>
    {(decision !== 'unreviewed' || assessment) && <div className="review-comment">
      <textarea aria-label="Review comment" placeholder="Optional comment or evidence for the next investigation" value={comment} maxLength={4000} rows={2}
        disabled={blocked} onChange={e => setComment(e.currentTarget.value)}/>
      <button type="button" className="button" disabled={blocked || !changed} onClick={() => void save()}>{busy ? 'Saving…' : 'Save review'}</button>
    </div>}
    {error && <div role="alert" className="error-text">{error.message}{error.reload && <button type="button" className="button button-quiet" disabled={busy || disabled} onClick={async () => {
      setBusy(true); try { await onRefresh(); setError(undefined); } catch { setError(error); } finally { setBusy(false); }
    }}>Reload report</button>}</div>}
  </div>;
}
