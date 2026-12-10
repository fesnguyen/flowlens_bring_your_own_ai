import type { Investigation } from '../../../shared/inspection';

export const mockInspection: Investigation = {
  version: 2,
  issue: { key: 'FL-1' },
  investigation: {
    name: 'Audio output',
    summary: 'Playback and its preview share the selected audio device.',
  },
  nodes: [
    {
      id: 'playback', kind: 'primary', title: 'Playback output',
      expectedBehavior: 'Audio uses the selected device.',
      sources: [{ file: 'audio/player.ts', symbol: 'play' }, { file: 'audio/output.ts', symbol: 'open' }],
    },
    { id: 'preview', kind: 'primary', title: 'Preview output', subheader: 'Plays a short sample.' },
    {
      id: 'device', kind: 'influencing', title: 'Device selection',
      responsibility: 'Resolve the configured output device.',
      executionScenarios: ['Playback and preview both read the current device setting.'],
      impacts: [{
        nodeId: 'playback', relationship: 'consumer', consequence: 'Playback may use a different device.',
        reason: 'The player receives the selected device.', status: 'hypothesis',
      }],
    },
    {
      id: 'routing', kind: 'knowledge', title: 'Output routing',
      subheader: 'A device can disappear between selection and playback.',
      references: [{ title: 'Audio output device API', url: 'https://www.w3.org/TR/audio-output/' }],
    },
  ],
  relationships: [
    { kind: 'influence', source: 'device', target: 'playback', description: 'Provides its output device.' },
    { kind: 'influence', source: 'device', target: 'preview' },
    { kind: 'knowledge', source: 'routing', target: 'playback' },
    { kind: 'knowledge', source: 'routing', target: 'preview' },
    { kind: 'relatedKnowledge', source: 'device', target: 'routing' },
  ],
  remainingQuestions: ['What happens when the selected device is disconnected?'],
};
