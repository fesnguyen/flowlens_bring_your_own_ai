import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unzipSync } from 'fflate';
import schema from '../shared/flowlens.schema.json';
import type { Investigation } from '../shared/inspection';
import { mockInspection } from '../static/app/src/mockInspection';
import { buildCopyContext, buildGeneralContext, buildInspectionMaterials } from '../static/app/src/inspection/context_builder';
import { impactTargets } from '../static/app/src/inspection/flow_collection';
import { parseInspection } from '../shared/import_inspection';
import { buildInspectionPackage } from '../static/app/src/inspection/package_builder';

test('accepts shared nodes, multi-source outputs, technical references and optional findings', () => {
  const report = structuredClone(mockInspection);
  report.nodes[0].content = [
    { type: 'code', text: '  return output.play();\n', source: { file: 'audio.ts', startLine: 17 } },
    { type: 'warning', text: 'The device could disconnect.', status: 'hypothesis' },
  ];
  report.diagnostics = [{ summary: 'Output may be unavailable.', nodeIds: ['playback'], status: 'hypothesis' }];
  report.nodes.push({ id: 'consumer', kind: 'influencing', title: 'Player' });
  report.relationships.push({ kind: 'influence', source: 'consumer', target: 'playback' });
  report.relationships.push({ kind: 'implementation', source: 'device', target: 'consumer' });
  assert.deepEqual(parseInspection(JSON.stringify(report), report.issue.key), report);
  assert.deepEqual(parseInspection(JSON.stringify({
    ...report, nodes: [{ id: 'target', title: 'Output', kind: 'primary' }], relationships: [], diagnostics: undefined,
  })).nodes, [{ id: 'target', title: 'Output', kind: 'primary' }]);
});

test('impact highlights use selected-node declarations independently of relationship adjacency', () => {
  assert.deepEqual([...impactTargets(mockInspection, 'device')], ['playback']);
  assert.deepEqual([...impactTargets(mockInspection, 'routing')], []);
  assert.deepEqual([...impactTargets(mockInspection)], []);
});

test('validates report identity, required fields and relationship semantics', () => {
  const check = (patch: Partial<Investigation>, pattern: RegExp) =>
    assert.throws(() => parseInspection(JSON.stringify({ ...mockInspection, ...patch })), pattern);
  assert.throws(() => parseInspection('{'), /not valid JSON/);
  assert.throws(() => parseInspection('null'), /must be an object/);
  assert.throws(() => parseInspection('{"version":3}'), /Unsupported FlowLens investigation version/);
  assert.throws(() => parseInspection(JSON.stringify(mockInspection), 'FL-99'), /belongs to FL-1/);

  const { nodes, relationships } = mockInspection;
  check({ nodes: nodes.filter(node => node.kind !== 'primary') }, /needs at least one primary/);
  check({ nodes: [...nodes, nodes[0]] }, /duplicates node/);
  check({ nodes: [{ id: 'output', kind: 'primary' } as Investigation['nodes'][number]] }, /title is required/);
  check({ relationships: relationships.filter(link => link.kind !== 'knowledge') }, /needs a direct relationship/);
  check({ relationships: [...relationships, { ...relationships[0], target: 'unknown' }] }, /target refers to missing node/);
  check({ relationships: [...relationships, { kind: 'relatedKnowledge', source: 'routing', target: 'device' }] },
    /requires a influencing source and a knowledge target/);
  check({ relationships: [...relationships, relationships[0]] }, /duplicates a relationship/);
  check({ diagnostics: [{ summary: 'Unresolved', nodeIds: ['unknown'] }] }, /diagnostics\[0\]\.nodeIds\[0\]/);
  check({ nodes: [...nodes.slice(1), { id: 'playback', kind: 'primary', title: 'Audio',
    sources: [{ file: 'audio.ts', startLine: 17, endLine: 16 }] }] }, /sources\[0\]\.endLine/);
  check({ nodes: nodes.map(node => node.kind === 'influencing' ? {
    ...node, impacts: [{ nodeId: 'unknown', relationship: 'consumer', consequence: 'Audio changes', reason: 'Device' }],
  } : node) }, /impacts\[0\]\.nodeId refers to missing node/);
  check({ nodes: nodes.map(node => node.kind === 'knowledge' ? {
    ...node, references: [{ title: 'Disallowed protocol', url: 'javascript:alert(1)' }],
  } : node) }, /references\[0\]\.url has an invalid format/);
});

test('a saved custom instruction extends the foundation identically for Copy and Package with the v2 schema', async () => {
  const custom = '# Playback focus\nInclude the default-device switch.';
  const materials = buildInspectionMaterials({ issueId: '42', key: 'FL-42', title: 'Audio playback' }, JSON.stringify(schema), custom);
  const zip = buildInspectionPackage(materials).archive;
  const packageFiles = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  const decoder = new TextDecoder();
  const clipboard = buildCopyContext(materials);
  assert.ok(materials.instruction.startsWith(buildGeneralContext()));
  assert.match(clipboard, /> # Playback focus\n> Include the default-device switch\./);
  assert.match(clipboard, /within the foundational investigation rules and the required JSON Schema/);
  assert.doesNotMatch(buildGeneralContext(''), /Custom Investigation Preferences/);
  assert.match(clipboard, /Produce a downloadable flowlens-investigation\.json with version 2/);
  assert.equal(decoder.decode(packageFiles['instruction.md']), materials.instruction);
  assert.deepEqual(JSON.parse(decoder.decode(packageFiles['flowlens.schema.json'])), schema);
  assert.equal(JSON.parse(decoder.decode(packageFiles['manifest.json'])).instructionVersion, 2);
});
