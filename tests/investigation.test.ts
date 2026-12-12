import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unzipSync } from 'fflate';
import schema from '../shared/flowlens.schema.json';
import type { Investigation } from '../shared/inspection';
import { mockInspection } from '../static/app/src/mockInspection';
import { buildCopyContext, buildGeneralContext, buildInspectionMaterials } from '../static/app/src/inspection/context_builder';
import { explorerSections, impactTargets } from '../static/app/src/inspection/flow_collection';
import { applyCardChanges } from '../shared/card_edit';
import { defaultResearchMethod, researchMethods } from '../shared/research_methods';
import { formatMarkdown, renderMarkdown } from '../static/app/src/inspection/markdown';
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
  assert.equal(researchMethods[defaultResearchMethod], 'Quick understanding research');
  assert.equal(buildGeneralContext(), buildGeneralContext(undefined, defaultResearchMethod));
  assert.ok(materials.instruction.indexOf('Preserve Verifiable Evidence') < materials.instruction.indexOf('Technical Investigation Researcher'));
  assert.match(clipboard, /selectively with \*\*bold\*\*/);
  assert.match(clipboard, /> # Playback focus\n> Include the default-device switch\./);
  assert.match(clipboard, /within the foundational investigation rules and the required JSON Schema/);
  assert.doesNotMatch(buildGeneralContext(''), /Custom Investigation Preferences/);
  assert.match(clipboard, /Produce a downloadable flowlens-investigation\.json with version 2/);
  assert.equal(decoder.decode(packageFiles['instruction.md']), materials.instruction);
  assert.deepEqual(JSON.parse(decoder.decode(packageFiles['flowlens.schema.json'])), schema);
  assert.equal(JSON.parse(decoder.decode(packageFiles['manifest.json'])).instructionVersion, 2);
});

test('the Explorer groups shared nodes by reference under each target', () => {
  const [main, preview] = explorerSections(mockInspection);
  assert.deepEqual([main.primary.id, preview.primary.id], ['playback', 'preview']);
  assert.equal(main.influencing[0], preview.influencing[0]);
  assert.equal(main.knowledge[0], preview.knowledge[0]);
  assert.deepEqual(main.knowledge.map(node => node.id), ['routing']);
  const edited = applyCardChanges(mockInspection, 'routing', { subheader: 'Updated description' });
  assert.ok(explorerSections(edited).every(section => section.knowledge[0].subheader === 'Updated description'));
});

test('Markdown formats common prose and forbids raw HTML, executable links and remote images', () => {
  const prose = '**verified** *check*\n\n- list `value`\n\n```\n<script>literal()</script>\n```';
  assert.match(renderMarkdown(prose), /<strong>verified<\/strong>.*<em>check<\/em>/);
  assert.match(renderMarkdown(prose), /<li>list <code>value<\/code><\/li>/);
  assert.match(renderMarkdown(prose), /<pre><code>&lt;script&gt;literal\(\)&lt;\/script&gt;/);
  assert.doesNotMatch(renderMarkdown('<img src=x onerror=alert(1)> [brief](javascript:alert(1)) ![track](https://example.com)'), /<img\b|href="javascript/);
  assert.doesNotMatch(renderMarkdown('[link](https://example.com)', true), /<a\b/);
  const bold = formatMarkdown('Pick the device', 9, 15, 'Bold');
  assert.deepEqual(bold, { value: 'Pick the **device**', start: 11, end: 17 });
  assert.equal(formatMarkdown('One\nTwo', 0, 7, 'List').value, '- One\n- Two');
});

test('editing literal code preserves source metadata and report references', () => {
  const base = structuredClone(mockInspection);
  const source = { file: 'audio/device.ts', startLine: 17 };
  base.nodes[2].content = [{ type: 'code', text: 'original();', source }];
  const result = applyCardChanges(base, 'device', {
    blocks: [{ index: 0, text: '  <literal>\n' }, { text: '**Review** the evidence.' }],
  });
  assert.deepEqual(result.nodes[2].content, [
    { type: 'code', text: '  <literal>\n', source },
    { type: 'note', text: '**Review** the evidence.' },
  ]);
  assert.equal(result.relationships, base.relationships);
  assert.equal(base.nodes[2].content[0].text, 'original();');
});
