import type { CardSave } from '../shared/card_edit';
import type { ResearchMethodId } from '../shared/research_methods';
import type { StrategyInput, StrategyLibrary } from '../shared/strategy';
import type { InvestigationSummary, InstructionPreference, SavedInvestigation, Theme } from '../shared/workspace';
import type { InspectionIssueContext } from '../static/app/src/inspection/issue_context';

export type IssueAttachment = { id: string; filename: string; size?: number };

export type ResolverFailure = { ok: false; message: string; reload?: true };

export type IssueResult = ResolverFailure | {
  ok: true;
  issue: InspectionIssueContext;
  attachments?: IssueAttachment[];
};

export type AttachmentResult = ResolverFailure | {
  ok: true;
  base64: string;
};

export type WorkspaceResult<T> = ResolverFailure | { ok: true; value: T };

// Type-only contract shared with the frontend; no backend code enters its bundle.
export type ResolverDefinitions = {
  listIssueFlows: () => WorkspaceResult<{ issueKey: string; flows: InvestigationSummary[] }>;
  getIssueFlow: (args: { id: string }) => WorkspaceResult<SavedInvestigation>;
  importIssueAnalysis: (args: { text: string; method?: ResearchMethodId }) => WorkspaceResult<{ flows: InvestigationSummary[]; saved: SavedInvestigation }>;
  refineIssueAnalysis: (args: { id: string; revision: string; text: string }) => WorkspaceResult<SavedInvestigation>;
  getInvestigationHistory: (args: { id: string; revision: string }) => WorkspaceResult<SavedInvestigation>;
  saveInvestigationCard: (args: CardSave) => WorkspaceResult<SavedInvestigation>;
  deleteIssueFlow: (args: { id: string }) => WorkspaceResult<InvestigationSummary[]>;
  getTheme: () => WorkspaceResult<Theme | null>;
  saveTheme: (args: { theme: Theme }) => WorkspaceResult<Theme>;
  getStrategies: () => WorkspaceResult<StrategyLibrary>;
  addStrategy: (args: { strategy: StrategyInput; revision: string | null }) => WorkspaceResult<StrategyLibrary>;
  removeStrategy: (args: { id: string; revision: string | null }) => WorkspaceResult<StrategyLibrary>;
  getCustomInstruction: () => WorkspaceResult<InstructionPreference>;
  saveCustomInstruction: (args: InstructionPreference) => WorkspaceResult<InstructionPreference>;
  getInspectionIssue: (args: { includeAttachments: boolean }) => IssueResult;
  getInspectionAttachment: (args: { attachmentId: string }) => AttachmentResult;
};
