export const defaultResearchMethod = 'quick-understanding';

export const researchMethods = {
  [defaultResearchMethod]: 'Quick understanding research',
} as const;

export type ResearchMethodId = keyof typeof researchMethods;

export function isResearchMethod(value: unknown): value is ResearchMethodId {
  return typeof value === 'string' && Object.hasOwn(researchMethods, value);
}
