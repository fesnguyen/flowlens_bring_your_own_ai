import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unzipSync } from 'fflate';
import schema from '../shared/flowlens.schema.json';
import type { Investigation } from '../shared/inspection';
import { mockInspection } from '../static/app/src/mockInspection';
import { buildCopyContext, buildGeneralContext, buildInspectionMaterials } from '../static/app/src/inspection/context_builder';
import { explorerSections, impactTargets, referenceDiagramLayout } from '../static/app/src/inspection/flow_collection';
import { applyCardChanges } from '../shared/card_edit';
import { formatMarkdown, renderMarkdown } from '../static/app/src/inspection/markdown';
import { parseInspection } from '../shared/import_inspection';
import { nodeToMarkdown, reportToMarkdown } from '../static/app/src/inspection/report_markdown';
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
  const custom = '  # Playback focus\r\nInclude the default-device switch.  ';
  const materials = buildInspectionMaterials({ issueId: '42', key: 'FL-42', title: 'Audio playback' }, JSON.stringify(schema), custom);
  const zip = buildInspectionPackage(materials).archive;
  const packageFiles = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  const decoder = new TextDecoder();
  const clipboard = buildCopyContext(materials);
  assert.ok(materials.instruction.startsWith(buildGeneralContext()));
  assert.match(clipboard, /selectively with \*\*bold\*\*/);
  assert.equal(
    clipboard.split('\n\n## General Inspection Instruction\n\n')[1].split('\n\n## Jira Issue Context')[0],
    materials.instruction.replace(/^#{1,2} /gm, heading => '##' + heading),
  );
  assert.match(materials.instruction, /> # Playback focus\n> Include the default-device switch\.$/);
  assert.match(clipboard, /within the foundational investigation rules and the required JSON Schema/);
  assert.doesNotMatch(buildGeneralContext(''), /Custom Investigation Preferences/);
  assert.match(clipboard, /Produce a downloadable flowlens-investigation\.json with version 2/);
  assert.equal(decoder.decode(packageFiles['instruction.md']), materials.instruction);
  assert.deepEqual(JSON.parse(decoder.decode(packageFiles['flowlens.schema.json'])), schema);
  assert.equal(JSON.parse(decoder.decode(packageFiles['manifest.json'])).instructionVersion, 5);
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

test('reference diagrams center each primary and show the correct shared relatives', () => {
  for (const { primary, influencing, knowledge } of explorerSections(mockInspection)) {
    const { height, positions } = referenceDiagramLayout(primary, influencing, knowledge);
    assert.deepEqual(positions[0], { node: primary, x: 50, y: height / 2 });
    assert.deepEqual(positions.slice(1).map(position => position.node.id), ['device', 'routing']);
    assert.deepEqual(positions.slice(1).map(position => position.x), [16, 84]);
  }
});

test('reference diagram layout handles isolated targets and many relatives without stacking nodes', () => {
  const primary = mockInspection.nodes[0];
  const isolated = referenceDiagramLayout(primary, [], []);
  assert.equal(isolated.positions.length, 1);
  const relatives: Investigation['nodes'] = Array.from({ length: 17 }, (_, index) => ({
    id: 'relative-' + index, kind: 'influencing', title: 'Relative ' + index,
  }));
  const { height, positions } = referenceDiagramLayout(primary, relatives, []);
  assert.equal(positions.length, 18);
  for (const x of [16, 84]) {
    const ys = positions.filter(position => position.x === x).map(position => position.y);
    assert.ok(ys.every(y => y >= 28 && y <= height - 28));
    assert.ok(ys.slice(1).every((y, i) => y - ys[i] >= 64));
  }
});

test('flexible statements and reserved action blocks validate without changing older report shapes', () => {
  const report = structuredClone(mockInspection);
  report.nodes[0].content = [
    { type: 'risk-to-release', title: 'Release risk', text: 'Verify fallback routing.' },
    { type: 'action', text: 'Test unplugging the selected device.' },
    { type: 'action', text: 'Confirm the selected device.', actionStatus: 'done' },
  ];
  assert.deepEqual(parseInspection(JSON.stringify(report)), report);
  const invalid = (block: unknown) => {
    const next = structuredClone(report);
    next.nodes[0].content = [block as NonNullable<Investigation['nodes'][number]['content']>[number]];
    return () => parseInspection(JSON.stringify(next));
  };
  assert.throws(invalid({ type: 'finding', text: 'A fact.', actionStatus: 'done' }), /type must equal action/);
  assert.throws(invalid({ type: 'action', text: '   ' }), /text has an invalid format/);
  assert.throws(invalid({ type: 'action', text: 'Do the work.', actionStatus: 'unknown' }), /unsupported value/);
  assert.deepEqual(parseInspection(JSON.stringify(mockInspection)), mockInspection);
});

test('action transitions and statement edits preserve evidence and do not mutate the source report', () => {
  const report = structuredClone(mockInspection);
  report.nodes[0].content = [
    { type: 'action', text: 'Verify the output.', source: { file: 'audio.ts' }, status: 'hypothesis' },
    { type: 'finding', text: 'The device is selected.' },
  ];
  const done = applyCardChanges(report, 'playback', { actionProgress: { index: 0, status: 'done' } });
  assert.equal(report.nodes[0].content[0].actionStatus, undefined);
  assert.equal(done.nodes[0].content?.[0].actionStatus, 'done');
  assert.equal(done.nodes[0].content?.[0].status, 'hypothesis');
  const edited = applyCardChanges(done, 'playback', { blocks: [
    { index: 0, text: 'Verify the output device.' }, { type: 'action', text: 'Test fallback.' },
  ] });
  assert.equal(edited.nodes[0].content?.[0].actionStatus, 'done');
  assert.deepEqual(edited.nodes[0].content?.[0].source, { file: 'audio.ts' });
  assert.equal(edited.nodes[0].content?.[1].type, 'action');
  const rejected = applyCardChanges(edited, 'playback', { actionProgress: { index: 0, status: 'rejected' } });
  assert.equal(rejected.nodes[0].content?.[0].actionStatus, 'rejected');
  assert.equal(applyCardChanges(rejected, 'playback', { actionProgress: { index: 0, status: 'pending' } }).nodes[0].content?.[0].actionStatus, 'pending');
  assert.throws(() => applyCardChanges(report, 'playback', { actionProgress: { index: 1, status: 'done' } }), /valid action/);
  assert.throws(() => applyCardChanges(report, 'playback', { actionProgress: { index: 0, status: 'bogus' } }), /valid action/);
  assert.throws(() => applyCardChanges(report, 'playback', { actionProgress: { index: 0, status: 'done' }, title: 'Change' }), /valid action/);
});

test('Markdown copy retains saved card edits, node references, evidence and developer progress', () => {
  const original = structuredClone(mockInspection);
  original.nodes[0].content = [
    { type: 'action', text: 'Confirm route', actionStatus: 'done', source: { file: 'audio/player.ts', startLine: 4 } },
    { type: 'action', text: 'Reject route', actionStatus: 'rejected' },
    { type: 'action', text: 'Check next result' },
    { type: 'code', text: 'const snippet = "```";' },
  ];
  original.diagnostics = [{ summary: 'Possible routing issue', nodeIds: ['playback'], status: 'hypothesis', evidence: 'Evidence retained' }];
  const report = applyCardChanges(original, 'playback', { subheader: 'Edited **description**' });
  const markdown = reportToMarkdown({ id: 'private-saved-id', revision: 'private-revision', report, strategyName: 'Test strategy' }, 'NEW-1');
  for (const value of ['NEW-1', 'Test strategy', 'Edited **description**', '- [x] **Action — done**', '- [ ] **Action — rejected**',
    '- [ ] **Action — pending**', 'const snippet = "```";', 'Evidence retained', 'Remaining questions', 'influences', 'Output routing', 'ID: playback']) {
    assert.ok(markdown.includes(value), value);
  }
  assert.ok(markdown.includes('````\nconst snippet'));
  assert.equal(markdown.match(/^### Device selection$/gm)?.length, 1);
  assert.ok(!markdown.includes('private-revision') && !markdown.includes('private-saved-id'));
  assert.match(nodeToMarkdown(report, report.nodes[0]), /Edited \*\*description\*\*/);
});

test('removing optional cards keeps required report structure and removes the content from Markdown', () => {
  const original = structuredClone(mockInspection);
  original.nodes[0].content = [{ type: 'note', title: 'Removed title', text: 'Removed text' },
    { type: 'action', text: 'Keep action', actionStatus: 'done' }];
  original.diagnostics = [{ summary: 'Removed diagnostic' }];
  let result = applyCardChanges(original, 'playback', { removeCard: ['content', 0] });
  assert.deepEqual(result.nodes[0].content, [original.nodes[0].content[1]]);
  assert.equal(original.nodes[0].content.length, 2);
  for (const [nodeId, path] of [
    [null, ['diagnostics', 0]], [null, ['remainingQuestions', 0]],
    ['device', ['executionScenarios']], ['device', ['impacts', 0]], ['routing', ['references', 0]],
  ] as const) {
    result = applyCardChanges(result, nodeId, { removeCard: path });
  }
  result = applyCardChanges(result, 'playback', { textEdits: [{ path: ['expectedBehavior'], value: null }] });
  result = applyCardChanges(result, null, { textEdits: [{ path: ['relationships', 0, 'description'], value: null }] });
  assert.equal(result.diagnostics, undefined);
  assert.equal(result.remainingQuestions, undefined);
  assert.equal(result.relationships.length, original.relationships.length);
  assert.equal(result.relationships[0].description, undefined);
  assert.deepEqual(result.nodes.map(n => n.id), original.nodes.map(n => n.id));
  const markdown = reportToMarkdown({ id: 'saved', revision: 'r', report: result });
  assert.match(markdown, /Keep action/);
  assert.doesNotMatch(markdown, /Removed title|Removed text|Removed diagnostic|Audio uses the selected device/);
  for (const [nodeId, path] of [[null, ['nodes', 0]], [null, ['relationships', 0]], ['playback', ['title']], ['playback', ['content', 9]]] as const) {
    assert.throws(() => applyCardChanges(result, nodeId, { removeCard: path }), /removable card/);
  }
  assert.throws(() => applyCardChanges(result, null, { textEdits: [{ path: ['investigation', 'summary'], value: null }] }), /required/);
});
