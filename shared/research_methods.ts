import { quickUnderstandingInstructions } from '../static/app/src/inspection/context/quick_understanding';
import { rootCauseAnalysisInstructions } from '../static/app/src/inspection/context/root_cause_analysis';

export const defaultResearchMethod = 'quick-understanding';

export const researchMethods = {
  [defaultResearchMethod]: {
    displayName: 'Quick understanding research',
    instructions: quickUnderstandingInstructions,
  },
  'root-cause-analysis': {
    displayName: 'Root cause analysis',
    instructions: rootCauseAnalysisInstructions,
  },
} as const satisfies Record<string, { displayName: string; instructions: string }>;

export type ResearchMethodId = keyof typeof researchMethods;

export function isResearchMethod(value: unknown): value is ResearchMethodId {
  return typeof value === 'string' && Object.hasOwn(researchMethods, value);
}
