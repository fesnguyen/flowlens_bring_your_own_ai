import { quickUnderstandingInstructions } from '../static/app/src/inspection/context/quick_understanding';
import { rootCauseAnalysisInstructions } from '../static/app/src/inspection/context/root_cause_analysis';

// Append new revisions with new IDs. Keep released entries and their prompt files intact.
const quickUnderstandingVersions = [
  {
    id: 'quick-understanding',
    displayName: 'Quick understanding research',
    instructions: quickUnderstandingInstructions,
  },
] as const;

const rootCauseAnalysisVersions = [
  {
    id: 'root-cause-analysis',
    displayName: 'Root cause analysis',
    instructions: rootCauseAnalysisInstructions,
  },
] as const;

const versions = [...quickUnderstandingVersions, ...rootCauseAnalysisVersions];

export type ResearchMethodId = typeof versions[number]['id'];

export const initialQuickUnderstandingMethod = quickUnderstandingVersions[0].id;
export const defaultResearchMethod = quickUnderstandingVersions.at(-1)!.id;
export const activeResearchMethods: readonly ResearchMethodId[] = [
  defaultResearchMethod,
  rootCauseAnalysisVersions.at(-1)!.id,
];
type ResearchMethod = { displayName: string; instructions: string };
export const researchMethods = Object.fromEntries<ResearchMethod>(
  versions.map(version => [version.id, version] as const),
) as Record<ResearchMethodId, ResearchMethod>;

export function isResearchMethod(value: unknown): value is ResearchMethodId {
  return typeof value === 'string' && Object.hasOwn(researchMethods, value);
}
