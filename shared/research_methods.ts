import { quickUnderstandingInstructions } from '../static/app/src/inspection/context/quick_understanding';

export const defaultResearchMethod = 'quick-understanding';

export const researchMethods = {
  [defaultResearchMethod]: {
    displayName: 'Quick understanding research',
    instructions: quickUnderstandingInstructions,
  },
} as const satisfies Record<string, { displayName: string; instructions: string }>;

export type ResearchMethodId = keyof typeof researchMethods;

export function isResearchMethod(value: unknown): value is ResearchMethodId {
  return typeof value === 'string' && Object.hasOwn(researchMethods, value);
}
