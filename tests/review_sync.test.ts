import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { applyReviewUpdates, maxReviewBatch, nodeTargetId, type ReviewUpdate } from '../shared/review';
import type { SavedInvestigation } from '../shared/workspace';
import type { WorkspaceResult } from '../src/definitions';
import { ReviewSyncQueue, type ReviewSyncState } from '../static/app/src/review_sync';

function fixture(): SavedInvestigation {
  return {
    id: 'report', revision: 'r0', assessments: [],
    report: {
      version: 3, issue: { key: 'TEST-1' }, investigation: { name: 'Report', summary: 'Overview' },
      nodes: Array.from({ length: 15 }, (_, i) => ({ id: 'n' + i, kind: 'primary', title: 'Finding ' + i })),
      relationships: [],
    } as SavedInvestigation['report'],
  };
}
const accepted = (targetId = 'overview'): ReviewUpdate => ({ targetId, decision: 'accepted' });
const questioned: ReviewUpdate = { targetId: 'overview', decision: 'questioned', comment: 'Check evidence' };
function apply(saved: SavedInvestigation, updates: ReviewUpdate[], revision: string): SavedInvestigation {
  return { ...saved, revision, assessments: applyReviewUpdates(saved.report, saved.assessments ?? [], updates) };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

test('reviews are immediate and coalesce before a background batch; newer intent survives an old response', async () => {
  let remote = fixture();
  const stableReport = remote.report;
  let visible = remote;
  let state: ReviewSyncState | undefined;
  const calls: { revision: string; reviews: ReviewUpdate[] }[] = [];
  const first = deferred<WorkspaceResult<SavedInvestigation>>();
  const queue = new ReviewSyncQueue(remote, async (revision, reviews) => {
    calls.push({ revision, reviews });
    remote = apply(remote, reviews, 'r' + calls.length);
    return calls.length === 1 ? first.promise : { ok: true, value: remote };
  }, async () => remote, (saved, next) => { visible = saved; state = next; }, 1000);

  queue.enqueue(accepted());
  queue.enqueue(accepted(nodeTargetId('n0')));
  assert.equal(visible.assessments?.length, 2);
  assert.deepEqual(state?.targetIds, ['overview', nodeTargetId('n0')]);
  assert.equal(calls.length, 0);
  const inFlight = queue.flush();
  assert.equal(calls[0].reviews.length, 2);
  queue.enqueue(questioned);
  assert.equal(visible.assessments?.find(a => a.targetId === 'overview')?.decision, 'questioned');
  first.resolve({ ok: true, value: structuredClone(remote) });
  await inFlight;
  assert.equal(visible.report, stableReport, "review acknowledgement keeps the report identity");
  assert.equal(visible.assessments?.find(a => a.targetId === 'overview')?.comment, 'Check evidence');
  assert.equal(state?.count, 1);
  assert.deepEqual(state?.targetIds, ['overview']);
  await queue.flush();
  assert.equal(calls[1].revision, 'r1');
  assert.deepEqual(calls[1].reviews, [questioned]);
  assert.equal(state, undefined);
  assert.equal(queue.hasPending, false);
});

test('failed or uncertain writes retain local intent and retry safely against an already-applied remote batch', async () => {
  let remote = fixture();
  let visible = remote;
  let state: ReviewSyncState | undefined;
  let attempts = 0;
  const queue = new ReviewSyncQueue(remote, async (revision, reviews) => {
    assert.equal(revision, remote.revision);
    remote = apply(remote, reviews, 'r' + ++attempts);
    if (attempts === 1) throw new Error('Connection lost after write');
    return { ok: true, value: remote };
  }, async () => remote, (saved, next) => { visible = saved; state = next; }, 1000);
  queue.enqueue(accepted());
  await queue.flush();
  assert.equal(state?.status, 'error');
  assert.deepEqual(state?.targetIds, ['overview']);
  queue.enqueue(questioned);
  assert.equal(visible.assessments?.[0]?.decision, 'questioned');
  await queue.retry();
  assert.equal(visible.assessments?.[0]?.decision, 'questioned');
  assert.equal(state, undefined);
  assert.equal(attempts, 2);
});

test('conflicting review is not overwritten; discard removes pending intent', async () => {
  const base = fixture();
  const remote = apply(base, [{ targetId: 'overview', decision: 'rejected' }], 'other');
  let state: ReviewSyncState | undefined;
  let sends = 0;
  const queue = new ReviewSyncQueue(base, async () => {
    sends++;
    return { ok: false, message: 'Stale revision', reload: true };
  }, async () => remote, (_, next) => { state = next; }, 1000);
  queue.enqueue(accepted());
  await queue.flush();
  await queue.retry();
  assert.equal(sends, 1);
  assert.match(state?.message ?? '', /another tab/);
  assert.equal(queue.hasPending, true);
  assert.equal(queue.discard(), true);
  assert.equal(state, undefined);
});

test('large queues are split into bounded batches and invalid decisions fail atomically', async () => {
  let remote = fixture();
  const sizes: number[] = [];
  const queue = new ReviewSyncQueue(remote, async (_revision, reviews) => {
    sizes.push(reviews.length);
    remote = apply(remote, reviews, 'r' + sizes.length);
    return { ok: true, value: remote };
  }, async () => remote, () => {}, 1000);
  for (let i = 0; i < 15; i++) queue.enqueue(accepted(nodeTargetId('n' + i)));
  queue.enqueue({ targetId: 'overview', decision: 'unreviewed' });
  await queue.flush();
  await queue.flush();
  assert.deepEqual(sizes, [maxReviewBatch, 16 - maxReviewBatch]);
  assert.equal(remote.assessments?.length, 15);
  assert.throws(() => applyReviewUpdates(remote.report, remote.assessments!, [accepted(), accepted('missing')]));
  assert.equal(remote.assessments?.length, 15);
});
