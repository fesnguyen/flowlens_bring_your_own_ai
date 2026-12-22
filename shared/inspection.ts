export type SourceReference = { file: string; symbol?: string; startLine?: number; endLine?: number };
export type TechnicalReference = { title: string; url: string; context?: string };

export type ActionStatus = 'pending' | 'done' | 'rejected';

export type ContentBlock = {
  type: string;
  text: string;
  title?: string;
  status?: string;
  actionStatus?: ActionStatus;
  source?: SourceReference;
};

export type AssessmentStatus = 'hypothesis' | 'supported' | 'uncertain';

export type Impact = {
  nodeId: string;
  relationship: string;
  consequence: string;
  reason: string;
  verification?: string;
  status?: AssessmentStatus;
  evidence?: string;
};

type NodeDetails = {
  id: string;
  title: string;
  subheader?: string;
  content?: ContentBlock[];
};

type ImplementationEvidence = { sources?: SourceReference[]; impacts?: Impact[] };

export type InvestigationNode = NodeDetails & (
  | ({ kind: 'primary'; expectedBehavior?: string; observedBehavior?: string } & ImplementationEvidence)
  | ({ kind: 'influencing'; responsibility?: string; executionScenarios?: string[] } & ImplementationEvidence)
  | { kind: 'knowledge'; references?: TechnicalReference[] }
);

export type InvestigationRelationship = {
  kind: 'influence' | 'knowledge' | 'implementation' | 'relatedKnowledge';
  source: string;
  target: string;
  description?: string;
};

export type Investigation = {
  version: 2;
  strategyId?: string;
  issue: { key: string };
  investigation: { name: string; summary: string; repository?: string; revision?: string };
  nodes: InvestigationNode[];
  relationships: InvestigationRelationship[];
  diagnostics?: { summary: string; status?: AssessmentStatus; nodeIds?: string[]; evidence?: string }[];
  remainingQuestions?: string[];
};
