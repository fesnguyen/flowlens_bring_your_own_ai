import type { Investigation } from './inspection';

export const reviewDecisions = ['accepted', 'questioned', 'rejected'] as const;
export type ReviewDecision = typeof reviewDecisions[number];
export type Assessment = { targetId: string; decision: ReviewDecision; comment?: string };
export type ReviewUpdate = { targetId: string; decision: ReviewDecision | 'unreviewed'; comment?: string };
export type ReviewTarget = { id: string; nodeId?: string; blockId?: string; label: string; summary: string; kind: 'overview' | 'primary' | 'influencing' | 'knowledge'; value: unknown };
export const overviewTargetId = 'overview';
export const nodeTargetId = (id: string) => JSON.stringify(['node', id]);
export const blockTargetId = (id: string) => JSON.stringify(['finding', id]);

/** A shared node is counted once. Node details and its individual findings are distinct review units. */
export function reviewTargets(report: Investigation): ReviewTarget[] {
  const { name: _name, ...overview } = report.investigation;
  return [
    { id: overviewTargetId, kind: 'overview', label: 'Overview', summary: overview.summary,
      value: { overview, diagnostics: report.diagnostics, remainingQuestions: report.remainingQuestions } },
    ...report.nodes.flatMap(node => {
      const { content, ...details } = node;
      const links = report.relationships.filter(l => l.source === node.id || l.target === node.id);
      const base: ReviewTarget = { id: nodeTargetId(node.id), nodeId: node.id, kind: node.kind, label: node.title, summary: node.subheader ?? node.title, value: { details, links } };
      return [base, ...(content ?? []).map((block): ReviewTarget => ({
        id: blockTargetId(block.id), nodeId: node.id, blockId: block.id, kind: node.kind, label: block.title ?? block.type,
        summary: block.text, value: { nodeId: node.id, block },
      }))];
    }),
  ];
}
export const maxReviewBatch = 12;

/** Validate a set of distinct decisions in one pass before changing any assessment. */
export function applyReviewUpdates(report: Investigation, assessments: readonly Assessment[], updates: unknown): Assessment[] {
  if (!Array.isArray(updates) || !updates.length) throw new Error('Select valid review targets.');
  const targets = new Set(reviewTargets(report).map(t => t.id));
  const changed = new Set<string>();
  const next: Assessment[] = [];
  for (const update of updates) {
    if (!update || typeof update !== 'object' || Array.isArray(update)) throw new Error('Select a valid review target.');
    const { targetId, decision, comment } = update as ReviewUpdate;
    if (Object.keys(update).some(k => !['targetId', 'decision', 'comment'].includes(k)) ||
        !targets.has(targetId) || changed.has(targetId) ||
        ![...reviewDecisions, 'unreviewed'].includes(decision) ||
        (comment !== undefined && (typeof comment !== 'string' || comment.length > 4000))) {
      throw new Error('Invalid review decision, target, or comment (maximum 4,000 characters).');
    }
    changed.add(targetId);
    if (decision !== 'unreviewed') next.push({ targetId, decision, ...(comment?.trim() && { comment: comment.trim() }) });
  }
  return [...assessments.filter(a => !changed.has(a.targetId)), ...next];
}
export function applyReview(report: Investigation, assessments: readonly Assessment[], update: unknown): Assessment[] {
  return applyReviewUpdates(report, assessments, [update]);
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.entries(value).filter(([,v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b)).map(([k,v]) => JSON.stringify(k) + ':' + canonical(v)).join(',') + '}';
  return JSON.stringify(value) ?? 'null';
}

/** Never carry an assessment onto changed evidence or a different repository revision. */
export function carryAssessments(previous: Investigation, next: Investigation, assessments: readonly Assessment[]): Assessment[] {
  if (previous.investigation.repository !== next.investigation.repository || previous.investigation.revision !== next.investigation.revision) return [];
  const old = new Map(reviewTargets(previous).map(t => [t.id, canonical(t.value)]));
  const current = new Map(reviewTargets(next).map(t => [t.id, canonical(t.value)]));
  return assessments.filter(a => old.has(a.targetId) && old.get(a.targetId) === current.get(a.targetId));
}

/** The response envelope associates external AI output with the exact reviewed snapshot. */
export type Refinement = { baseRevision: string; report: Investigation };
export function parseRefinement(value: unknown, previous: Investigation, revision: string): Investigation {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Select a refinement JSON file.');
  const input = value as Refinement;
  if (Object.keys(input).some(k => !['baseRevision', 'report'].includes(k)) || input.baseRevision !== revision)
    throw new Error('This refinement is for a different or outdated report revision. Copy a fresh refinement prompt.');
  // Report validation is performed by the caller before this comparison.
  if (!input.report || input.report.version !== 3 || input.report.issue.key !== previous.issue.key ||
      input.report.strategyId !== previous.strategyId)
    throw new Error('A refinement must preserve the issue and original strategy attribution.');
  return input.report;
}
