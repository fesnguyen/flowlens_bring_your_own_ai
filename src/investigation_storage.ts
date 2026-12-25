import { createHash, randomUUID } from 'node:crypto';
import { applyReviewUpdates, maxReviewBatch, carryAssessments, parseRefinement } from '../shared/review';
import { applyCardChanges } from '../shared/card_edit';
import { initialQuickUnderstandingMethod, isResearchMethod, researchMethods } from '../shared/research_methods';
import {
  emptyStrategyLibrary, importStrategy, removeStrategy, strategyIdentity, validateStrategy, presetStrategies,
  type StrategyCollection, type StrategyLibrary,
} from '../shared/strategy';
import { parseInspection, validateInspection, normalizeInspection } from '../shared/import_inspection';
import {
  availableInvestigationName, defaultPreference, jsonBytes, maxCardSavePayloadBytes, maxImportPayloadBytes, maxRecordBytes,
  summarizeInvestigation, validateInstruction, type InvestigationSummary, type InstructionPreference, type SavedInvestigation, type StoredInvestigation, type Theme,
} from '../shared/workspace';

export type RecordValue<T> = { revision: string; data: T };
export type RecordChange = { key: string; value: RecordValue<object> } | { key: string; delete: true };

/** The guard and every change commit as one unit. A false result means the guard lost a race. */
export type InvestigationStore = {
  get<T extends object>(key: string): Promise<RecordValue<T> | undefined>;
  commit(key: string, expected: string | null, changes: RecordChange[]): Promise<boolean>;
};

type IssueScope = { tenant: string; issueId: string; issueKey: string };
type UserScope = { tenant: string; accountId: string };
type Directory = { flows: InvestigationSummary[] };
const attempts = 4;

export class WorkspaceError extends Error {
  constructor(message: string, readonly reload = false) { super(message); }
}

function identity(...parts: string[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

function issuePrefix(scope: IssueScope) {
  return `issue:${identity(scope.tenant, scope.issueId)}`;
}

function instructionKey(scope: UserScope) {
  return `instruction:${identity(scope.tenant, scope.accountId)}`;
}

function record<T extends object>(data: T): RecordValue<T> {
  const value = { revision: randomUUID(), data };
  if (jsonBytes(value) > maxRecordBytes) {
    throw new WorkspaceError('A saved record exceeds 220 KiB. Reduce the report size or free space in the issue directory.');
  }
  return value;
}

/** Reject records outside the shared report contract without changing Forge data. */
async function readInvestigation(store: InvestigationStore, prefix: string, id: string): Promise<SavedInvestigation> {
  const saved = await store.get<StoredInvestigation>(prefix + ':' + id);
  if (!saved) throw new WorkspaceError('This investigation is no longer available. Reload the saved investigations.', true);
  try {
    if (saved.data?.id !== id) throw new Error('Stored ID mismatch');
    const report = normalizeInspection(saved.data.report);
    const { strategyId = report.strategyId, strategyName, method, importedAt, assessments, history } = saved.data;
    return {
      id, report, revision: saved.revision,
      ...(assessments && { assessments }), ...(history && { history }),
      ...(strategyId && { strategyId }),
      ...(strategyName && { strategyName }),
      ...(method !== undefined && { method }),
      ...(importedAt !== undefined && { importedAt }),
    };
  } catch {
    throw new WorkspaceError('This saved record is incompatible with the investigation contract. Its data has been preserved.');
  }
}

/** Owns issue indexes, reports and account preferences, independently of Forge transport. */
export function investigationStorage(store: InvestigationStore) {
  async function getStrategies(scope: UserScope): Promise<StrategyLibrary> {
    const key = `strategies:${identity(scope.tenant, scope.accountId)}`;
    const saved = await store.get<{ strategies: StrategyCollection['strategies']; removedStrategies?: StrategyCollection['removedStrategies'] }>(key);
    if (saved) return { ...emptyStrategyLibrary, ...saved.data, revision: saved.revision };
    const legacy = await store.get<{ text: string }>(instructionKey(scope));
    const text = legacy?.data.text.trim();
    if (!text) return emptyStrategyLibrary;
    const input = {
      name: 'Previous custom instructions',
      instructions: researchMethods[initialQuickUnderstandingMethod].instructions + '\n\n# Custom Investigation Preferences\n\n' +
        'Apply these preferences within the foundational investigation rules and the required JSON Schema.\n\n' +
        text,
    };
    return { ...emptyStrategyLibrary, strategies: [{ ...input, id: strategyId(input) }] };
  }

  function strategyId(input: { name: string; instructions: string }) {
    return 'custom:' + createHash('sha256').update(strategyIdentity(input)).digest('hex');
  }

  async function changeStrategies(
    scope: UserScope,
    expected: string | null,
    change: (library: StrategyCollection) => StrategyCollection | undefined,
  ) {
    const library = await getStrategies(scope);
    const conflict = () => new WorkspaceError('Your strategy library changed. Reload it before trying again.', true);
    if (library.revision !== expected) throw conflict();
    const data = change(library);
    if (!data) return library;
    const key = `strategies:${identity(scope.tenant, scope.accountId)}`;
    const grows = data.strategies.length + data.removedStrategies.length >
      library.strategies.length + library.removedStrategies.length;
    if (grows && jsonBytes(data) > 219 * 1024) {
      throw new WorkspaceError('Your strategy library is full. Removed strategies still count toward its storage limit.');
    }
    const value = record(data);
    if (!await store.commit(key, expected, [{ key, value }])) throw conflict();
    return { ...data, revision: value.revision };
  }

  return {
    getStrategies,

    async getTheme(scope: UserScope): Promise<Theme | null> {
      const saved = await store.get<{ theme: Theme }>(`theme:${identity(scope.tenant, scope.accountId)}`);
      return saved?.data.theme === 'light' || saved?.data.theme === 'dark' ? saved.data.theme : null;
    },

    async saveTheme(scope: UserScope, theme: unknown): Promise<Theme> {
      if (theme !== 'light' && theme !== 'dark') throw new WorkspaceError('Choose a valid appearance.');
      const key = `theme:${identity(scope.tenant, scope.accountId)}`;
      for (let attempt = 0; attempt < attempts; attempt++) {
        const current = await store.get<{ theme: Theme }>(key);
        if (current?.data.theme === theme) return theme;
        if (await store.commit(key, current?.revision ?? null, [{ key, value: record({ theme }) }])) return theme;
      }
      throw new WorkspaceError('Appearance changed in another tab. Try again.');
    },

    addStrategy(scope: UserScope, input: unknown, expected: string | null) {
      let strategy;
      try {
        strategy = validateStrategy(input);
      } catch (error) {
        throw new WorkspaceError(error instanceof Error ? error.message : 'Invalid strategy file.');
      }
      const id = strategyId(strategy);
      return changeStrategies(scope, expected, library => importStrategy(library, { ...strategy, id }));
    },

    removeStrategy(scope: UserScope, id: unknown, expected: string | null) {
      if (typeof id !== 'string' || !/^custom:[0-9a-f]{64}$/.test(id)) {
        throw new WorkspaceError('Select a custom strategy to remove.');
      }
      return changeStrategies(scope, expected, library => removeStrategy(library, id));
    },

    async list(scope: IssueScope): Promise<InvestigationSummary[]> {
      const directory = await store.get<Directory>(issuePrefix(scope));
      return directory?.data.flows ?? [];
    },

    async get(scope: IssueScope, id: string): Promise<SavedInvestigation> {
      return readInvestigation(store, issuePrefix(scope), id);
    },

    async import(scope: IssueScope, text: unknown, method?: unknown, user?: UserScope) {
      if (method !== undefined && !isResearchMethod(method)) throw new WorkspaceError('Choose a valid research method.');
      if (typeof text !== 'string' || jsonBytes({ text, method }) > maxImportPayloadBytes) {
        throw new WorkspaceError('The import exceeds the 450 KB request limit. Reduce the report size.');
      }
      let report;
      try {
        report = parseInspection(text, scope.issueKey);
      } catch (error) {
        if (error instanceof Error) throw new WorkspaceError(error.message);
        throw error;
      }

      const attribution = report.strategyId ?? method;
      // Snapshot the name, not the private instructions or a permanent color.
      const preset = presetStrategies.find(item => item.id === attribution);
      const library = !preset && user && attribution ? await getStrategies(user) : undefined;
      const strategyName = preset?.name ?? [...(library?.strategies ?? []), ...(library?.removedStrategies ?? [])]
        .find(item => item.id === attribution)?.name;
      const prefix = issuePrefix(scope);
      const id = randomUUID();
      const importedAt = new Date().toISOString();
      for (let attempt = 0; attempt < attempts; attempt++) {
        const current = await store.get<Directory>(prefix);
        const flows = current?.data.flows ?? [];
        const name = availableInvestigationName(report.investigation.name, flows);
        const saved: StoredInvestigation = {
          id,
          ...(report.strategyId ? { strategyId: report.strategyId } : method ? { method } : {}),
          ...(strategyName && { strategyName }),
          importedAt,
          report: { ...report, investigation: { ...report.investigation, name } },
        };
        const value = record(saved);
        const next = [...flows, summarizeInvestigation(saved)];
        if (await store.commit(prefix, current?.revision ?? null, [
          { key: prefix, value: record({ flows: next }) },
          { key: prefix + ':' + id, value },
        ])) {
          return { flows: next, saved: { ...saved, revision: value.revision } };
        }
      }
      throw new WorkspaceError('Saved investigations changed while importing. Try the import again.');
    },

    async save(scope: IssueScope, id: string, nodeId: unknown, revision: string, changes: unknown): Promise<SavedInvestigation> {
      if ((nodeId !== null && (typeof nodeId !== 'string' || !nodeId)) || jsonBytes({ id, nodeId, revision, changes }) > maxCardSavePayloadBytes) {
        throw new WorkspaceError('The card edit is invalid or exceeds the 450 KB request limit.');
      }

      const prefix = issuePrefix(scope);
      const key = prefix + ':' + id;
      for (let attempt = 0; attempt < attempts; attempt++) {
        const directory = await store.get<Directory>(prefix);
        if (!directory?.data.flows.some(item => item.id === id)) {
          throw new WorkspaceError('This investigation is no longer available. Reload saved investigations.', true);
        }
        const { revision: current, ...saved } = await readInvestigation(store, prefix, id);
        if (current !== revision) {
          throw new WorkspaceError('This investigation changed in another tab. Reload it and review your draft.', true);
        }
        try {
          const previousName = saved.report.investigation.name;
          if (changes && typeof changes === 'object' && ('review' in changes || 'reviews' in changes)) {
            if (nodeId !== null || Object.keys(changes).length !== 1) throw new Error('Submit review decisions separately from card edits.');
            const updates = 'reviews' in changes ? changes.reviews : 'review' in changes ? [changes.review] : undefined;
            if (!Array.isArray(updates) || updates.length > maxReviewBatch) throw new Error('Invalid review batch.');
            saved.assessments = applyReviewUpdates(saved.report, saved.assessments ?? [], updates);
          } else {
            const previous = saved.report;
            saved.report = applyCardChanges(previous, nodeId, changes);
            if (saved.assessments) saved.assessments = carryAssessments(previous, saved.report, saved.assessments);
          }
          if (saved.report.investigation.name !== previousName) {
            saved.report.investigation.name = availableInvestigationName(saved.report.investigation.name, directory.data.flows.filter(flow => flow.id !== id));
          }
        } catch (error) {
          if (error instanceof Error) throw new WorkspaceError(error.message);
          throw error;
        }
        const value = record(saved);
        // All report mutations advance the directory guard, including edits with identical summaries.
        if (await store.commit(prefix, directory.revision, [
          { key: prefix, value: record({ flows: directory.data.flows.map(flow => flow.id === id ? summarizeInvestigation(saved) : flow) }) },
          { key, value },
        ])) return { ...saved, revision: value.revision };
      }
      throw new WorkspaceError('Saved investigations changed while saving. Reload this investigation.', true);
    },

    async refine(scope: IssueScope, id: string, revision: string, text: unknown): Promise<SavedInvestigation> {
      if (typeof text !== 'string' || jsonBytes({ id, revision, text }) > maxImportPayloadBytes) {
        throw new WorkspaceError('The refinement exceeds the 450 KB request limit.');
      }
      const prefix = issuePrefix(scope);
      const key = prefix + ':' + id;
      for (let attempt = 0; attempt < attempts; attempt++) {
        const directory = await store.get<Directory>(prefix);
        if (!directory?.data.flows.some(flow => flow.id === id)) throw new WorkspaceError('Report no longer available.', true);
        const { revision: current, ...saved } = await readInvestigation(store, prefix, id);
        if (current !== revision) throw new WorkspaceError('Report changed. Copy a fresh refinement prompt.', true);
        if ((saved.history?.length ?? 0) >= 20) throw new WorkspaceError('This investigation already has 20 archived revisions. Start a new investigation to continue.');
        let report;
        try {
          report = parseRefinement(JSON.parse(text), saved.report, current);
          validateInspection(report);
        } catch (error) {
          throw new WorkspaceError(error instanceof Error ? error.message : 'Invalid refinement JSON.');
        }
        // The user's saved name and original strategy attribution survive a refinement.
        report = { ...report, investigation: { ...report.investigation, name: saved.report.investigation.name } };
        const archivedAt = new Date().toISOString();
        const next: StoredInvestigation = { ...saved, report,
          assessments: carryAssessments(saved.report, report, saved.assessments ?? []),
          history: [...(saved.history ?? []), { id: current, archivedAt }] };
        const value = record(next);
        // Archive the reviewed snapshot atomically; never overwrite it.
        if (await store.commit(prefix, directory.revision, [
          { key: prefix, value: record({ flows: directory.data.flows }) },
          { key, value },
          { key: key + ':history:' + current, value: record(saved) },
        ])) return { ...next, revision: value.revision };
      }
      throw new WorkspaceError('Report changed while refining. Reload before retrying.', true);
    },

    async getHistory(scope: IssueScope, id: string, revision: string): Promise<SavedInvestigation> {
      const prefix = issuePrefix(scope);
      const current = await readInvestigation(store, prefix, id);
      if (!current.history?.some(entry => entry.id === revision)) throw new WorkspaceError('Archived revision not found.');
      const archive = await store.get<StoredInvestigation>(prefix + ':' + id + ':history:' + revision);
      if (!archive || archive.data.id !== id) throw new WorkspaceError('Archived revision not found.');
      return { ...archive.data, report: normalizeInspection(archive.data.report), revision };
    },

    async remove(scope: IssueScope, id: string): Promise<InvestigationSummary[]> {
      const prefix = issuePrefix(scope);
      let reportRevision: string | undefined;
      let history: string[] = [];
      for (let attempt = 0; attempt < attempts; attempt++) {
        const current = await store.get<Directory>(prefix);
        const existing = current?.data.flows ?? [];
        if (!current || !existing.some(item => item.id === id)) return existing;
        try {
          const report = await readInvestigation(store, prefix, id);
          if (reportRevision && reportRevision !== report.revision) {
            throw new WorkspaceError('This investigation changed while removing it. Reload and confirm removal again.', true);
          }
          reportRevision = report.revision;
          history = (report.history ?? []).map(entry => entry.id);
        } catch (error) {
          const latest = await store.get<Directory>(prefix);
          if (latest?.revision !== current.revision) continue;
          throw error;
        }
        const flows = existing.filter(item => item.id !== id);
        if (await store.commit(prefix, current.revision, [
          { key: prefix, value: record({ flows }) }, { key: prefix + ':' + id, delete: true },
          ...history.map(revision => ({ key: prefix + ':' + id + ':history:' + revision, delete: true as const })),
        ])) return flows;
      }
      throw new WorkspaceError('Saved investigations changed while removing this investigation. Reload the list and try again.');
    },

    async getInstruction(scope: UserScope): Promise<InstructionPreference> {
      const saved = await store.get<{ text: string }>(instructionKey(scope));
      return saved ? { text: saved.data.text, revision: saved.revision } : defaultPreference;
    },

    async saveInstruction(scope: UserScope, input: unknown, expected: string | null): Promise<InstructionPreference> {
      let text: string;
      try {
        text = validateInstruction(input);
      } catch (error) {
        if (error instanceof Error) throw new WorkspaceError(error.message);
        throw error;
      }
      const key = instructionKey(scope);
      const value = record({ text });
      // A reset stores a new revision with empty text so stale tabs cannot restore an older setting.
      if (!await store.commit(key, expected, [{ key, value }])) {
        throw new WorkspaceError('Your saved instruction changed in another tab. Reload it before saving again.');
      }
      return { text, revision: value.revision };
    },
  };
}
