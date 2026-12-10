import { createHash, randomUUID } from 'node:crypto';
import { parseInspection, validateInspection } from '../shared/import_inspection';
import {
  availableInvestigationName, defaultPreference, jsonBytes, maxImportPayloadBytes, maxRecordBytes,
  summarizeInvestigation, validateInstruction, type InvestigationSummary, type InstructionPreference, type SavedInvestigation,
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

export class WorkspaceError extends Error {}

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
  const saved = await store.get<{ id?: unknown; report?: unknown }>(prefix + ':' + id);
  if (!saved) throw new WorkspaceError('This investigation is no longer available. Reload the saved investigations.');
  try {
    if (saved.data?.id !== id) throw new Error('Stored ID mismatch');
    validateInspection(saved.data.report);
    return { id, report: saved.data.report };
  } catch {
    throw new WorkspaceError('This saved record is incompatible with the investigation contract. Its data has been preserved.');
  }
}

/** Owns issue indexes, reports and account preferences, independently of Forge transport. */
export function investigationStorage(store: InvestigationStore) {
  return {
    async list(scope: IssueScope): Promise<InvestigationSummary[]> {
      const directory = await store.get<Directory>(issuePrefix(scope));
      return directory?.data.flows.map(({ id, name }) => ({ id, name })) ?? [];
    },

    async get(scope: IssueScope, id: string): Promise<SavedInvestigation> {
      return readInvestigation(store, issuePrefix(scope), id);
    },

    async import(scope: IssueScope, text: unknown) {
      if (typeof text !== 'string' || jsonBytes({ text }) > maxImportPayloadBytes) {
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
      for (let attempt = 0; attempt < attempts; attempt++) {
        const current = await store.get<Directory>(prefix);
        const flows = current?.data.flows ?? [];
        const name = availableInvestigationName(report.investigation.name, flows);
        const saved = { id, report: { ...report, investigation: { ...report.investigation, name } } };
        const next = [...flows, summarizeInvestigation(saved)];
        if (await store.commit(prefix, current?.revision ?? null, [
          { key: prefix, value: record({ flows: next }) },
          { key: prefix + ':' + id, value: record(saved) },
        ])) {
          return { flows: next.map(({ id, name }) => ({ id, name })), saved };
        }
      }
      throw new WorkspaceError('Saved investigations changed while importing. Try the import again.');
    },

    async remove(scope: IssueScope, id: string): Promise<InvestigationSummary[]> {
      const prefix = issuePrefix(scope);
      for (let attempt = 0; attempt < attempts; attempt++) {
        const current = await store.get<Directory>(prefix);
        const existing = current?.data.flows ?? [];
        if (!current || !existing.some(item => item.id === id)) return existing.map(({ id, name }) => ({ id, name }));
        try {
          await readInvestigation(store, prefix, id);
        } catch (error) {
          const latest = await store.get<Directory>(prefix);
          if (latest?.revision !== current.revision) continue;
          throw error;
        }
        const flows = existing.filter(item => item.id !== id);
        if (await store.commit(prefix, current.revision, [
          { key: prefix, value: record({ flows }) }, { key: prefix + ':' + id, delete: true },
        ])) return flows.map(({ id, name }) => ({ id, name }));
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
