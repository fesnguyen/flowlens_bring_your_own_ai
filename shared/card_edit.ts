import { validateInspection } from './import_inspection';
import type { ContentBlock, Investigation, InvestigationNode } from './inspection';

export type CardChanges = {
  title?: string;
  subheader?: string | null;
  expectedBehavior?: string | null;
  observedBehavior?: string | null;
  responsibility?: string | null;
  executionScenarios?: string[];
  blocks?: { index?: number; title?: string; text: string }[];
};

export type CardSave = { id: string; nodeId: string; revision: string; changes: CardChanges };

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function editBlocks(previous: ContentBlock[], changes: unknown): ContentBlock[] {
  if (!Array.isArray(changes)) throw new Error('Invalid card content blocks.');
  const used = new Set<number>();
  return changes.map(block => {
    if (!object(block) || Object.keys(block).some(key => !['index', 'title', 'text'].includes(key))) {
      throw new Error('Invalid card content block.');
    }
    const { index, title, text } = block;
    if (typeof text !== 'string' || (title !== undefined && typeof title !== 'string')) {
      throw new Error('Card block title and content must be text.');
    }
    let original: ContentBlock = { type: 'note', text: '' };
    if (index !== undefined) {
      if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || !previous[index] || used.has(index)) {
        throw new Error('Invalid card block reference.');
      }
      used.add(index);
      original = previous[index];
    }
    const result = { ...original, text };
    if (title) result.title = title;
    else delete result.title;
    return result;
  });
}

/** Apply only card text fields, then validate the complete report including its references. */
export function applyCardChanges(report: Investigation, nodeId: string, changes: unknown): Investigation {
  const node = report.nodes.find(item => item.id === nodeId);
  if (!node || !object(changes) || !Object.keys(changes).length) throw new Error('Select a valid card and provide changes.');

  const fields = ['title', 'subheader'];
  if (node.kind === 'primary') fields.push('expectedBehavior', 'observedBehavior');
  if (node.kind === 'influencing') fields.push('responsibility', 'executionScenarios');

  const updated = { ...node } as InvestigationNode & Record<string, unknown>;
  for (const [field, value] of Object.entries(changes)) {
    if (field === 'blocks') {
      updated.content = editBlocks(node.content ?? [], value);
    } else if (!fields.includes(field)) {
      throw new Error('This card field cannot be edited.');
    } else if (value === null && !['title', 'executionScenarios'].includes(field)) {
      delete updated[field];
    } else {
      updated[field] = value;
    }
  }

  const next = { ...report, nodes: report.nodes.map(item => item === node ? updated : item) };
  validateInspection(next);
  return next;
}
