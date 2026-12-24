import type { ResearchMethodId } from './research_methods';
import type { Investigation } from './inspection';
import type { Assessment } from './review';

type ImportMetadata = { strategyId?: string; strategyName?: string; method?: ResearchMethodId; importedAt?: string };
export type InvestigationSummary = { id: string; name: string } & ImportMetadata;
export type RevisionEntry = { id: string; archivedAt: string };
export type StoredInvestigation = { id: string; report: Investigation; assessments?: Assessment[]; history?: RevisionEntry[] } & ImportMetadata;
export type SavedInvestigation = StoredInvestigation & { revision: string };

export type Theme = 'light' | 'dark';
export type InstructionPreference = { text: string; revision: string | null };
export const defaultPreference: InstructionPreference = { text: '', revision: null };
export const maxInstructionBytes = 32 * 1024;
// Forge serializes the JSON text again inside the invocation payload.
export const maxImportPayloadBytes = 450_000;
export const maxCardSavePayloadBytes = 450_000;
export const maxRecordBytes = 220 * 1024;

export function jsonBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

export function summarizeInvestigation({ id, report, strategyId = report.strategyId, strategyName, method, importedAt }: StoredInvestigation): InvestigationSummary {
  return { id, name: report.investigation.name, ...(strategyId && { strategyId }), ...(strategyName && { strategyName }), method, importedAt };
}

/** Allocate a unique issue-local display name without changing report references. */
export function availableInvestigationName(name: string, existing: InvestigationSummary[]): string {
  const used = new Set(existing.map(item => item.name));
  let candidate = name;
  for (let suffix = 0; used.has(candidate); suffix++) candidate = name + ' (' + suffix + ')';
  return candidate;
}

export function validateInstruction(value: unknown): string {
  if (typeof value !== 'string' || value.includes('\0') || new TextEncoder().encode(value).byteLength > maxInstructionBytes) {
    throw new Error('Use plain text or Markdown of up to 32 KiB for your custom instruction.');
  }
  return value.trim();
}
