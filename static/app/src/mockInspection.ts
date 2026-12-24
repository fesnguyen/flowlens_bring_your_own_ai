import type { Investigation } from '../../../shared/inspection';

export const mockInspection: Investigation = {
  version: 3,
  issue: { key: 'FL-1' },
  investigation: {
    name: 'Audio output',
    summary: 'Playback and its preview share the selected audio device.',
  },
  nodes: [
    {
      id: 'playback', kind: 'primary', title: 'Playback output', subheader: 'Playback sends audio to the selected device; it is the main behavior under investigation.',
      expectedBehavior: 'Audio uses the selected device.',
      sources: [{ file: 'audio/player.ts', symbol: 'play' }, { file: 'audio/output.ts', symbol: 'open' }],
    },
    { id: 'preview', kind: 'primary', title: 'Preview output', subheader: 'Plays a short sample to verify the configured output device.' },
    {
      id: 'device', kind: 'influencing', title: 'Device selection', subheader: 'Resolves the active device for playback and preview, explaining where their routing may diverge.',
      responsibility: 'Resolve the configured output device.',
      executionScenarios: ['Playback and preview both read the current device setting.'],
      impacts: [{
        nodeId: 'playback', relationship: 'consumer', consequence: 'Playback may use a different device.',
        reason: 'The player receives the selected device.', status: 'hypothesis',
      }],
    },
    {
      id: 'routing', kind: 'knowledge', title: 'Output routing',
      subheader: 'Device availability can change between selection and playback, explaining possible routing failures.',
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
  version: 3,
  issue: { key: mockInspection.issue.key },
  investigation: {
    name: 'Unified Talk and Text interaction',
    summary: 'Understand the unified request processing flow.',
  },
  nodes: [
    { id: 'endpoint', kind: 'primary', title: 'Butler interaction endpoint', subheader: 'Coordinates request processing and delivery; it is the shared entry point for Talk and Text.',
      expectedBehavior: 'Route both Talk and Text through the same request processing flow.' },
    { id: 'request', kind: 'influencing', title: 'Request service', subheader: 'Coordinates incoming requests; its validation path determines whether both modes behave consistently.', responsibility: 'Validate and coordinate incoming requests.',
      content: [
        { id: 'request-convergence', type: 'finding', text: 'Talk and Text converge on the same request service.' },
        { id: 'validation-question', type: 'question', text: 'Verify that both request modes use the same validation path.' },
        { id: 'response-contract', type: 'recommendation', text: 'Confirm the common response contract.' },
      ] },
    { id: 'context', kind: 'influencing', title: 'Conversation context', subheader: 'Assembles conversation history for each request, ensuring both modes receive equivalent context.', responsibility: 'Prepare context for each interaction.' },
    { id: 'provider', kind: 'influencing', title: 'Response provider', subheader: 'Generates the response and determines whether text and audio follow the shared contract.', responsibility: 'Generate response text and audio when requested.' },
    { id: 'delivery', kind: 'influencing', title: 'Response delivery', subheader: 'Returns processing results to the client, where the two modes may differ in presentation.', responsibility: 'Return the completed result to the client.' },
    { id: 'audio', kind: 'knowledge', title: 'Audio response format', subheader: 'Audio and text have different delivery requirements, explaining how a shared request flow produces distinct responses.' },
    { id: 'state', kind: 'knowledge', title: 'Request state', subheader: 'Request IDs connect processing and delivery, allowing both interaction modes to retrieve the correct result.' },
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
