import { researchMethods } from './research_methods';

export type StrategyInput = { name: string; instructions: string };
export type PromptStrategy = StrategyInput & { id: string };
export type StrategyLibrary = { strategies: PromptStrategy[]; revision: string | null };
export const emptyStrategyLibrary: StrategyLibrary = { strategies: [], revision: null };
const maxStrategyInstructionBytes = 48 * 1024;
export const maxStrategyFileBytes = 300_000;

export const presetStrategies: PromptStrategy[] = Object.entries(researchMethods).map(
  ([id, preset]) => ({ id, name: preset.displayName, instructions: preset.instructions }),
);

export function validateStrategy(value: unknown): StrategyInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Use a JSON object with name and instructions.');
  }
  const { name, instructions } = value as Partial<StrategyInput>;
  if (Object.keys(value).length !== 2 || typeof name !== 'string' || !name.trim() ||
      name.trim().length > 100 || /[\x00-\x1f\x7f]/.test(name.trim())) {
    throw new Error('Provide a strategy name of 1 to 100 characters on one line.');
  }
  if (typeof instructions !== 'string' || !instructions.trim() || instructions.includes('\0') ||
      new TextEncoder().encode(instructions).byteLength > maxStrategyInstructionBytes) {
    throw new Error('Provide nonblank strategy instructions of up to 48 KiB.');
  }
  return { name: name.trim(), instructions };
}

export function parseStrategy(text: string): StrategyInput {
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('This file does not contain valid strategy JSON.');
  }
  return validateStrategy(value);
}

export function strategyIdentity(input: StrategyInput): string {
  return JSON.stringify([input.name, input.instructions]);
}
