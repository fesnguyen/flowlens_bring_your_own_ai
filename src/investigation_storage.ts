import { createHash, randomUUID } from 'node:crypto';
import { applyCardChanges } from '../shared/card_edit';
import { defaultResearchMethod, isResearchMethod } from '../shared/research_methods';
import { parseInspection, validateInspection } from '../shared/import_inspection';
import {
  availableInvestigationName, defaultPreference, jsonBytes, maxCardSavePayloadBytes, maxImportPayloadBytes, maxRecordBytes,
  summarizeInvestigation, validateInstruction, type InvestigationSummary, type InstructionPreference, type SavedInvestigation, type StoredInvestigation,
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
    validateInspection(saved.data.report);
    const { report, method, importedAt } = saved.data;
    return {
      id, report, revision: saved.revision,
      ...(method !== undefined && { method }),
      ...(importedAt !== undefined && { importedAt }),
    };
  } catch {
    throw new WorkspaceError('This saved record is incompatible with the investigation contract. Its data has been preserved.');
  }
}

/** Owns issue indexes, reports and account preferences, independently of Forge transport. */
export function investigationStorage(store: InvestigationStore) {
  return {
    async list(scope: IssueScope): Promise<InvestigationSummary[]> {
      const directory = await store.get<Directory>(issuePrefix(scope));
      return directory?.data.flows ?? [];
    },

    async get(scope: IssueScope, id: string): Promise<SavedInvestigation> {
      return readInvestigation(store, issuePrefix(scope), id);
    },

    async import(scope: IssueScope, text: unknown, method: unknown = defaultResearchMethod) {
      if (!isResearchMethod(method)) throw new WorkspaceError('Choose a valid research method.');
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

      const prefix = issuePrefix(scope);
      const id = randomUUID();
      const importedAt = new Date().toISOString();
      for (let attempt = 0; attempt < attempts; attempt++) {
        const current = await store.get<Directory>(prefix);
        const flows = current?.data.flows ?? [];
        const name = availableInvestigationName(report.investigation.name, flows);
        const saved: StoredInvestigation = { id, method, importedAt, report: { ...report, investigation: { ...report.investigation, name } } };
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
      if (typeof nodeId !== 'string' || !nodeId || jsonBytes({ id, nodeId, revision, changes }) > maxCardSavePayloadBytes) {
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
          saved.report = applyCardChanges(saved.report, nodeId, changes);
        } catch (error) {
          if (error instanceof Error) throw new WorkspaceError(error.message);
          throw error;
        }
        const value = record(saved);
        // All report mutations advance the directory guard, including edits with identical summaries.
        if (await store.commit(prefix, directory.revision, [
          { key: prefix, value: record(directory.data) },
          { key, value },
        ])) return { ...saved, revision: value.revision };
      }
      throw new WorkspaceError('Saved investigations changed while saving. Reload this investigation.', true);
    },

    async remove(scope: IssueScope, id: string): Promise<InvestigationSummary[]> {
      const prefix = issuePrefix(scope);
      let reportRevision: string | undefined;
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
        } catch (error) {
          const latest = await store.get<Directory>(prefix);
          if (latest?.revision !== current.revision) continue;
          throw error;
        }
        const flows = existing.filter(item => item.id !== id);
        if (await store.commit(prefix, current.revision, [
          { key: prefix, value: record({ flows }) }, { key: prefix + ':' + id, delete: true },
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
