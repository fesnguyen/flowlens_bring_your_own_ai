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


/** Fictional standalone workspace sample, matching the approved design's report hierarchy. */
export const mockWorkspaceInspection: Investigation = {
  version: 2,
  issue: { key: mockInspection.issue.key },
  investigation: {
    name: 'Unified Talk and Text interaction',
    summary: 'Understand the unified request processing flow.',
  },
  nodes: [
    { id: 'endpoint', kind: 'primary', title: 'Butler interaction endpoint', subheader: 'Request processing and response delivery',
      expectedBehavior: 'Route both Talk and Text through the same request processing flow.' },
    { id: 'request', kind: 'influencing', title: 'Request service', responsibility: 'Validate and coordinate incoming requests.',
      content: [
        { type: 'finding', text: 'Talk and Text converge on the same request service.' },
        { type: 'action', text: 'Verify that both request modes use the same validation path.' },
        { type: 'action', text: 'Confirm the common response contract.', actionStatus: 'done' },
      ] },
    { id: 'context', kind: 'influencing', title: 'Conversation context', responsibility: 'Prepare context for each interaction.' },
    { id: 'provider', kind: 'influencing', title: 'Response provider', responsibility: 'Generate response text and audio when requested.' },
    { id: 'delivery', kind: 'influencing', title: 'Response delivery', responsibility: 'Return the completed result to the client.' },
    { id: 'audio', kind: 'knowledge', title: 'Audio response format', subheader: 'Audio and text have different delivery requirements.' },
    { id: 'state', kind: 'knowledge', title: 'Request state', subheader: 'Request IDs connect processing and delivery.' },
  ],
  relationships: [
    { kind: 'influence', source: 'request', target: 'endpoint' },
    { kind: 'influence', source: 'context', target: 'endpoint' },
    { kind: 'influence', source: 'provider', target: 'endpoint' },
    { kind: 'influence', source: 'delivery', target: 'endpoint' },
    { kind: 'knowledge', source: 'audio', target: 'endpoint' },
    { kind: 'knowledge', source: 'state', target: 'endpoint' },
  ],
};
