import { applyReviewUpdates, maxReviewBatch, type ReviewUpdate } from '../../../shared/review';
import type { SavedInvestigation } from '../../../shared/workspace';
import type { WorkspaceResult } from '../../../src/definitions';

export type ReviewSyncState = { count: number; targetIds: string[]; status: 'saving' | 'error'; message?: string };
type Send = (revision: string, reviews: ReviewUpdate[]) => Promise<WorkspaceResult<SavedInvestigation>>;
type Publish = (saved: SavedInvestigation, state?: ReviewSyncState) => void;

function assessmentKey(saved: SavedInvestigation, targetId: string) {
  const a = saved.assessments?.find(item => item.targetId === targetId);
  return JSON.stringify([a?.decision ?? 'unreviewed', a?.comment ?? '']);
}
function updateKey(update: ReviewUpdate) {
  return JSON.stringify([update.decision, update.decision === 'unreviewed' ? '' : update.comment?.trim() ?? '']);
}

/** One queue per report. Latest local intent stays visible until confirmed or explicitly discarded. */
export class ReviewSyncQueue {
  private pending = new Map<string, ReviewUpdate>();
  private timer?: ReturnType<typeof setTimeout>;
  private running = false;
  private error?: string;
  private reloadRequired = false;
  private attempted = new Map<string, ReviewUpdate>();
  constructor(private base: SavedInvestigation, private send: Send,
    private fetchLatest: () => Promise<SavedInvestigation>, private publish: Publish, private delay = 500) {}

  get hasPending() { return this.pending.size > 0; }
  get snapshot(): SavedInvestigation {
    return this.pending.size ? { ...this.base, assessments: applyReviewUpdates(this.base.report, this.base.assessments ?? [], [...this.pending.values()]) } : this.base;
  }
  private notify() {
    this.publish(this.snapshot, this.pending.size ? {
      count: this.pending.size, targetIds: [...this.pending.keys()], status: this.error ? 'error' : 'saving', ...(this.error && { message: this.error }),
    } : undefined);
  }
  enqueue(update: ReviewUpdate) {
    // Validate before accepting into the optimistic snapshot.
    applyReviewUpdates(this.base.report, this.base.assessments ?? [], [update]);
    this.pending.set(update.targetId, { ...update });
    this.notify();
    this.schedule();
  }
  private schedule() {
    if (this.timer !== undefined || this.running || this.error || !this.pending.size) return;
    this.timer = setTimeout(() => { this.timer = undefined; void this.flush(); }, this.delay);
  }
  async flush() {
    if (this.timer !== undefined) { clearTimeout(this.timer); this.timer = undefined; }
    if (this.running || this.error || !this.pending.size) return;
    this.running = true;
    const batch = [...this.pending.values()].slice(0, maxReviewBatch);
    try {
      const result = await this.send(this.base.revision, batch);
      if (!result.ok) {
        this.error = result.message;
        this.reloadRequired = Boolean(result.reload);
        if (this.reloadRequired) this.attempted = new Map(batch.map(a => [a.targetId, a]));
      } else {
        // A revision-checked review write never modifies report content. Keep its identity
        // stable so acknowledgement cannot rebuild cards or reset the user's position.
        this.base = { ...result.value, report: this.base.report };
        this.attempted.clear();
        for (const item of batch) if (this.pending.get(item.targetId) === item) this.pending.delete(item.targetId);
      }
    } catch {
      this.error = 'Could not confirm review sync. Retry to check the saved report.';
      this.reloadRequired = true;
      this.attempted = new Map(batch.map(a => [a.targetId, a]));
    } finally {
      this.running = false;
      this.notify();
      this.schedule();
    }
  }
  async retry() {
    if (this.running || !this.error) return;
    this.running = true;
    this.error = undefined;
    this.notify();
    try {
      if (this.reloadRequired) {
        const latest = await this.fetchLatest();
        // Never reapply feedback to changed evidence or override another reviewer's conflicting decision.
        if (JSON.stringify(latest.report) !== JSON.stringify(this.base.report)) {
          throw new Error('Report evidence changed. Discard pending reviews and reload before reviewing again.');
        }
        for (const update of this.pending.values()) {
          const remote = assessmentKey(latest, update.targetId);
          const sent = this.attempted.get(update.targetId);
          if (remote !== assessmentKey(this.base, update.targetId) && remote !== updateKey(update) &&
              (!sent || remote !== updateKey(sent))) {
            throw new Error('A review changed in another tab. Discard pending reviews and reload to avoid overwriting it.');
          }
        }
        this.base = { ...latest, report: this.base.report };
        this.attempted.clear();
        this.reloadRequired = false;
      }
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'Could not reload reviews. Try again.';
    } finally {
      this.running = false;
      this.notify();
    }
    await this.flush();
  }
  /** Explicitly drop failed local intent; the caller reloads the authorized record. */
  discard() {
    if (this.running || !this.error) return false;
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    this.pending.clear();
    this.error = undefined;
    this.attempted.clear();
    this.notify();
    return true;
  }
}
