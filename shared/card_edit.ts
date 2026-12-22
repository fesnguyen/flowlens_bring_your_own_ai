import { validateInspection } from './import_inspection';
import type { ActionStatus, ContentBlock, Investigation, InvestigationNode } from './inspection';

export type TextEdit = { path: (string | number)[]; value: string | null };

export type CardChanges = {
  textEdits?: TextEdit[];
  removeCard?: TextEdit['path'];
  title?: string;
  subheader?: string | null;
  expectedBehavior?: string | null;
  observedBehavior?: string | null;
  responsibility?: string | null;
  executionScenarios?: string[];
  blocks?: { index?: number; title?: string; text: string; type?: string }[];
  actionProgress?: { index: number; status: ActionStatus };
};

export type CardSave = { id: string; nodeId: string | null; revision: string; changes: CardChanges };

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function editBlocks(previous: ContentBlock[], changes: unknown): ContentBlock[] {
  if (!Array.isArray(changes)) throw new Error('Invalid card content blocks.');
  const used = new Set<number>();
  return changes.map(block => {
    if (!object(block) || Object.keys(block).some(key => !['index', 'title', 'text', 'type'].includes(key))) {
      throw new Error('Invalid card content block.');
    }
    const { index, title, text, type } = block;
    if (typeof text !== 'string' || (title !== undefined && typeof title !== 'string') || (type !== undefined && (typeof type !== 'string' || !type.trim()))) {
      throw new Error('Card block title and content must be text.');
    }
    let original: ContentBlock = { type: typeof type === 'string' ? type : 'note', text: '' };
    if (index !== undefined) {
      if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || !previous[index] || used.has(index)) {
        throw new Error('Invalid card block reference.');
      }
      used.add(index);
      original = previous[index];
      if (type !== undefined && type !== original.type) throw new Error('The type of an existing statement cannot be changed.');
    }
    const result = { ...original, text };
    if (title) result.title = title;
    else delete result.title;
    return result;
  });
}

/** Only prose fields are editable; identities, links, evidence metadata and assessments stay intact. */
function applyTextEdits(report: Investigation, nodeId: string | null, edits: unknown): Investigation {
  if (!Array.isArray(edits) || !edits.length) throw new Error('Provide text changes.');
  const next = structuredClone(report);
  const node = nodeId === null ? undefined : next.nodes.find(item => item.id === nodeId);
  if (nodeId !== null && !node) throw new Error('Select a valid card.');
  const seen = new Set<string>();
  for (const edit of edits) {
    if (!object(edit) || Object.keys(edit).some(key => !['path', 'value'].includes(key)) ||
        !Array.isArray(edit.path) || (edit.value !== null && typeof edit.value !== 'string')) throw new Error('Invalid text edit.');
    const path = edit.path;
    const key = JSON.stringify(path);
    if (seen.has(key)) throw new Error('Duplicate text edit.');
    seen.add(key);
    const [a, b, c] = path;
    let target: Record<string, unknown> | unknown[] | undefined;
    let field: string | number | undefined;
    let optional = false;
    if (node) {
      if (path.length === 1 && (a === 'title' || a === 'subheader' ||
        (node.kind === 'primary' && ['expectedBehavior', 'observedBehavior'].includes(a)) ||
        (node.kind === 'influencing' && a === 'responsibility'))) {
        target = node as unknown as Record<string, unknown>; field = a; optional = a !== 'title';
      } else if (Number.isInteger(b) && b >= 0) {
        if (path.length === 2 && a === 'executionScenarios' && node.kind === 'influencing' && node.executionScenarios?.[b] !== undefined) {
          target = node.executionScenarios; field = b;
        } else if (path.length === 3 && a === 'content' && node.content?.[b] && ['title', 'text'].includes(c)) {
          target = node.content[b] as unknown as Record<string, unknown>; field = c; optional = c === 'title';
        } else if (path.length === 3 && a === 'references' && node.kind === 'knowledge' && node.references?.[b] && ['title', 'context'].includes(c)) {
          target = node.references[b] as unknown as Record<string, unknown>; field = c; optional = c === 'context';
        } else if (path.length === 3 && a === 'impacts' && node.kind !== 'knowledge' && node.impacts?.[b] &&
          ['relationship', 'consequence', 'reason', 'evidence', 'verification'].includes(c)) {
          target = node.impacts[b] as unknown as Record<string, unknown>; field = c; optional = ['evidence', 'verification'].includes(c);
        }
      }
    } else if (path.length === 2 && a === 'investigation' && ['name','summary'].includes(b)) {
      target = next.investigation; field = b;
    } else if (Number.isInteger(b) && b >= 0) {
      if (path.length === 2 && a === 'remainingQuestions' && next.remainingQuestions?.[b] !== undefined) {
        target = next.remainingQuestions; field = b;
      } else if (path.length === 3 && a === 'diagnostics' && next.diagnostics?.[b] && ['summary', 'evidence'].includes(c)) {
        target = next.diagnostics[b]; field = c; optional = c === 'evidence';
      } else if (path.length === 3 && a === 'relationships' && next.relationships[b] && c === 'description') {
        target = next.relationships[b]; field = c; optional = true;
      }
    }
    if (!target || field === undefined) throw new Error('This card field cannot be edited.');
    if (edit.value === null) {
      if (!optional) throw new Error('This card field is required.');
      delete (target as Record<string, unknown>)[field];
    } else {
      if (!edit.value.trim()) throw new Error('Enter nonblank text.');
      (target as Record<string, unknown>)[field] = field === 'name' ? edit.value.trim() : edit.value;
    }
  }
  validateInspection(next);
  return next;
}

/** Remove only optional content records or optional scenario groups, never graph identities. */
function removeCard(report: Investigation, nodeId: string | null, path: unknown): Investigation {
  const next = structuredClone(report);
  const node = nodeId === null ? undefined : next.nodes.find(item => item.id === nodeId);
  if (!Array.isArray(path) || (nodeId !== null && !node)) throw new Error('Select a removable card.');
  const [field, index] = path;
  if (node?.kind === 'influencing' && field === 'executionScenarios' && path.length === 1) {
    delete node.executionScenarios;
  } else {
    const allowed = node ? ['content', ...(node.kind === 'knowledge' ? ['references'] : ['impacts'])] : ['diagnostics', 'remainingQuestions'];
    const owner = (node ?? next) as unknown as Record<string, unknown>;
    if (path.length !== 2 || !allowed.includes(field) || !Number.isInteger(index) || index < 0) throw new Error('Select a removable card.');
    const items = owner[field];
    if (!Array.isArray(items) || index >= items.length) throw new Error('Select a removable card.');
    items.splice(index, 1);
    if (!items.length) delete owner[field];
  }
  validateInspection(next);
  return next;
}

/** Apply permitted statement edits or one action transition, then validate the complete report. */
export function applyCardChanges(report: Investigation, nodeId: string | null, changes: unknown): Investigation {
  if (object(changes) && Object.keys(changes).length === 1 && 'removeCard' in changes) return removeCard(report, nodeId, changes.removeCard);
  if (object(changes) && Object.keys(changes).length === 1 && 'textEdits' in changes) return applyTextEdits(report, nodeId, changes.textEdits);
  const node = report.nodes.find(item => item.id === nodeId);
  if (!node || !object(changes) || !Object.keys(changes).length) throw new Error('Select a valid card and provide changes.');

  const fields = ['title', 'subheader'];
  if (node.kind === 'primary') fields.push('expectedBehavior', 'observedBehavior');
  if (node.kind === 'influencing') fields.push('responsibility', 'executionScenarios');

  const updated = { ...node } as InvestigationNode & Record<string, unknown>;
  for (const [field, value] of Object.entries(changes)) {
    if (field === 'actionProgress') {
      if (Object.keys(changes).length !== 1 || !object(value) ||
          Object.keys(value).some(key => !['index', 'status'].includes(key)) ||
          typeof value.index !== 'number' || !Number.isInteger(value.index) ||
          !node.content?.[value.index] || node.content[value.index].type !== 'action' ||
          !['pending', 'done', 'rejected'].includes(value.status as string)) {
        throw new Error('Select a valid action and progress status.');
      }
      updated.content = node.content.map((block, index) => index === value.index
        ? { ...block, actionStatus: value.status as ActionStatus } : block);
    } else if (field === 'blocks') {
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
