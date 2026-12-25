import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultResearchMethod } from '../shared/research_methods';
import type { Investigation } from '../shared/inspection';
import {
  investigationStorage, type InvestigationStore, type RecordChange, type RecordValue,
} from '../src/investigation_storage';
import { workspaceResolver } from '../src/workspace_resolver';
import { blockTargetId, overviewTargetId } from '../shared/review';
import { nameImportedReport } from '../shared/import_inspection';
import { mockInspection } from '../static/app/src/mockInspection';

/** Serialize on every read/write to approximate resolver invocations against persisted records. */
class TransactionStore implements InvestigationStore {
  readonly records = new Map<string, RecordValue<object>>();
  conflicts = 0;
  failures = 0;
  writes = 0;

  async get<T extends object>(key: string) {
    return structuredClone(this.records.get(key)) as RecordValue<T> | undefined;
  }

  async commit(key: string, expected: string | null, changes: RecordChange[]) {
    if ((this.records.get(key)?.revision ?? null) !== expected) {
      this.conflicts++;
      return false;
    }
    const staged = new Map(this.records);
    for (const change of changes) {
      if ('delete' in change) staged.delete(change.key);
      else staged.set(change.key, structuredClone(change.value));
    }
    if (this.failures) {
      this.failures--;
      throw new Error('mock storage write rejected after staging');
    }
    this.records.clear();
    for (const [key, record] of staged) this.records.set(key, record);
    this.writes++;
    return true;
  }
}

const issue = { tenant: 'tenant-1', issueId: '101', issueKey: 'FL-1' };
const user = { tenant: issue.tenant, accountId: 'account-1' };

function analysis(key = issue.issueKey): Investigation {
  const input = structuredClone(mockInspection);
  return { ...input, issue: { key }, investigation: { ...input.investigation, name: 'Audio' } };
}

test('a saved report reloads as a single investigation by stable Jira issue ID', async () => {
  const store = new TransactionStore();
  const input = analysis();
  const imported = await investigationStorage(store).import(issue, JSON.stringify(input));
  const reopened = investigationStorage(store);
  const renamedIssue = { ...issue, issueKey: 'NEW-1' };
  const reports = await reopened.list(renamedIssue);
  assert.deepEqual(reports, [{
    id: imported.saved.id, name: 'Audio', method: undefined, importedAt: imported.saved.importedAt,
  }]);
  assert.ok(imported.saved.importedAt && Number.isFinite(Date.parse(imported.saved.importedAt)));
  const saved = await reopened.get(renamedIssue, reports[0].id);
  assert.deepEqual(saved, imported.saved);
  assert.deepEqual(saved.report, input);
  assert.deepEqual(await reopened.remove(renamedIssue, saved.id), []);
  assert.deepEqual(await reopened.remove(renamedIssue, saved.id), []);
  await assert.rejects(reopened.get(renamedIssue, saved.id), /no longer available/);
});

test('a chosen import name is trimmed, allocated uniquely, and saved without altering report attribution or content', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const report = { ...analysis(), strategyId: defaultResearchMethod };
  const renamed = nameImportedReport(report, '  My report  ');
  assert.deepEqual(renamed, { ...report, investigation: { ...report.investigation, name: 'My report' } });
  assert.equal(report.investigation.name, 'Audio');
  assert.throws(() => nameImportedReport(report, '  '), /Enter a report name/);
  const first = await service.import(issue, JSON.stringify(renamed));
  const second = await service.import(issue, JSON.stringify(renamed));
  assert.deepEqual((await service.list(issue)).map(item => item.name), ['My report', 'My report (0)']);
  assert.deepEqual((await service.get(issue, first.saved.id)).report, renamed);
  assert.equal(second.saved.report.strategyId, defaultResearchMethod);
});

test('incompatible stored records remain intact and cannot be read or removed as investigations', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const { saved } = await service.import(issue, JSON.stringify(analysis()));
  const key = [...store.records.keys()].find(key => key.endsWith(':' + saved.id));
  assert.ok(key);
  const incompatible = { revision: 'existing', data: { id: saved.id, unrecognizedGraph: {} } };
  store.records.set(key, incompatible);

  await assert.rejects(service.get(issue, saved.id), /incompatible.*preserved/);
  await assert.rejects(service.remove(issue, saved.id), /incompatible.*preserved/);
  assert.equal(store.writes, 1);
  assert.deepEqual(store.records.get(key), incompatible);
  await service.import(issue, JSON.stringify(analysis()));
  assert.deepEqual((await service.list(issue)).map(item => item.name), ['Audio', 'Audio (0)']);
  assert.deepEqual(store.records.get(key), incompatible);
});

test('concurrent imports retry using the latest names and concurrent removal preserves additions', async () => {
  const store = new TransactionStore();
  const file = JSON.stringify(analysis());
  const first = investigationStorage(store);
  const second = investigationStorage(store);
  const [added] = await Promise.all([first.import(issue, file), second.import(issue, file)]);
  assert.ok(store.conflicts > 0);
  assert.deepEqual((await first.list(issue)).map(flow => flow.name), ['Audio', 'Audio (0)']);
  await Promise.all([first.remove(issue, added.saved.id), second.import(issue, file)]);
  const remaining = await first.list(issue);
  assert.equal(remaining.length, 2);
  assert.equal(new Set(remaining.map(flow => flow.name)).size, 2);
  assert.ok(remaining.every(flow => flow.id !== added.saved.id));
  for (const flow of remaining) assert.equal((await first.get(issue, flow.id)).id, flow.id);
});

test('failed transactions expose no partial graphs or deleted records and are not blindly retried', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const input = analysis();
  const baseline = await service.import(issue, JSON.stringify(input));
  input.investigation.name = 'Extra';
  store.failures = 1;
  await assert.rejects(service.import(issue, JSON.stringify(input)), /rejected after staging/);
  assert.equal(store.records.size, 2);
  assert.deepEqual(await service.list(issue), baseline.flows);

  store.failures = 1;
  await assert.rejects(service.remove(issue, baseline.saved.id), /rejected after staging/);
  assert.deepEqual(await service.get(issue, baseline.saved.id), baseline.saved);
  assert.deepEqual(await service.list(issue), baseline.flows);
  assert.equal(store.writes, 1);
});

test('invalid payloads, references, versions and storage limits fail before any write', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const input = analysis();
  await assert.rejects(service.import(issue, '{'), /not valid JSON/);
  await assert.rejects(service.import(issue, JSON.stringify({ ...input, version: 4 })), /Unsupported/);
  await assert.rejects(service.import(issue, JSON.stringify(analysis('OTHER-1'))), /belongs to OTHER-1/);
  input.relationships[0].target = 'missing';
  await assert.rejects(service.import(issue, JSON.stringify(input)), /refers to missing node/);
  input.relationships[0].target = 'playback';
  input.nodes[0].content = [{ id: 'large', type: 'code', text: 'x'.repeat(230 * 1024) }];
  await assert.rejects(service.import(issue, JSON.stringify(input)), /220 KiB/);
  await assert.rejects(service.import(issue, 'x'.repeat(450_001)), /450 KB/);
  assert.equal(store.writes, 0);
});

test('user preferences reload across issues, stay private, and protect saves and resets from stale tabs', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  assert.deepEqual(await service.getInstruction(user), { text: '', revision: null });
  const preference = await service.saveInstruction(user, '  Focus on timing.  ', null);
  assert.equal(preference.text, 'Focus on timing.');
  assert.deepEqual(await investigationStorage(store).getInstruction(user), preference);
  for (const other of [{ ...user, accountId: 'account-2' }, { ...user, tenant: 'tenant-2' }]) {
    assert.deepEqual(await service.getInstruction(other), { text: '', revision: null });
  }
  await assert.rejects(service.saveInstruction(user, 'Stale tab', null), /changed in another tab/);
  await assert.rejects(service.saveInstruction(user, 'é'.repeat(17_000), preference.revision), /32 KiB/);
  store.failures = 1;
  await assert.rejects(service.saveInstruction(user, 'Failed draft', preference.revision), /rejected after staging/);
  assert.deepEqual(await service.getInstruction(user), preference);
  const reset = await service.saveInstruction(user, '', preference.revision);
  assert.equal(reset.text, '');
  await assert.rejects(service.saveInstruction(user, 'Stale after reset', preference.revision), /changed in another tab/);
  assert.deepEqual(await service.getInstruction(user), reset);
});

test('resolver derives tenant, issue and account scope and checks Jira permissions before every flow operation', async () => {
  const store = new TransactionStore();
  let status = 200;
  let jiraReads = 0;
  const resolver = workspaceResolver(store, {
    issue: async id => {
      jiraReads++;
      return {
        ok: status === 200, status, json: async () => ({ id, key: `FL-${Number(id) - 100}` }),
        headers: new Headers(), arrayBuffer: async () => new ArrayBuffer(0),
      };
    },
  });
  const context = { cloudId: issue.tenant, accountId: 'u1', extension: { issue: { id: issue.issueId } } };
  const first = await resolver.import(context, JSON.stringify(analysis()));
  assert.ok(first.ok);
  const { id, revision } = first.value.saved;
  const edit = { title: 'New title' };
  const otherIssue = { ...context, extension: { issue: { id: '102' } } };
  const otherTenant = { ...context, cloudId: 'tenant-2' };
  for (const other of [otherIssue, otherTenant]) {
    const listed = await resolver.list(other);
    assert.ok(listed.ok);
    assert.deepEqual(listed.value.flows, []);
    assert.equal((await resolver.get(other, id)).ok, false);
    assert.equal((await resolver.save(other, id, 'device', revision, edit)).ok, false);
    const removal = await resolver.remove(other, id);
    assert.deepEqual(removal, { ok: true, value: [] });
  }
  assert.equal((await resolver.get(context, 'forged:flow')).ok, false);
  assert.equal((await resolver.get(context, id)).ok, true);
  const saved = await resolver.saveInstruction(context, 'Trace retries.', null);
  assert.ok(saved.ok);
  const before = jiraReads;
  assert.deepEqual(await resolver.getInstruction(otherIssue), saved);
  assert.equal(jiraReads, before);
  const differentUser = await resolver.getInstruction({ ...context, accountId: 'u2' });
  assert.deepEqual(differentUser, { ok: true, value: { revision: null, text: '' } });

  status = 403;
  const requests = [resolver.list(context), resolver.get(context, id), resolver.remove(context, id),
    resolver.import(context, JSON.stringify(analysis())), resolver.save(context, id, 'device', revision, edit)];
  for (const response of await Promise.all(requests)) {
    assert.equal(response.ok, false);
    assert.ok(!response.ok && response.message.includes('permissions'));
  }
  assert.equal(store.writes, 2);
  assert.equal((await resolver.list({ ...context, extension: undefined })).ok, false);
  assert.equal((await resolver.getInstruction({ ...context, accountId: undefined })).ok, false);
});

test('card edits preserve metadata, node identity and relationships after reload', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const { saved } = await service.import(issue, JSON.stringify(analysis()), defaultResearchMethod);
  const { saved: other } = await service.import(issue, JSON.stringify(analysis()), defaultResearchMethod);
  assert.notEqual(other.id, saved.id);
  assert.ok(other.importedAt && saved.importedAt && other.importedAt >= saved.importedAt);
  assert.deepEqual((await service.list(issue)).map(item => item.method), [defaultResearchMethod, defaultResearchMethod]);
  await assert.rejects(service.import(issue, JSON.stringify(analysis()), 'unknown'), /valid research method/);

  const changed = await service.save(issue, saved.id, 'device', saved.revision, {
    responsibility: '**Verified** device selection.',
    executionScenarios: ['Opens default output first.'],
    blocks: [{ text: '- First note' }],
  });
  const savedAgain = await investigationStorage(store).get({ ...issue, issueKey: 'MOVED-1' }, saved.id);
  assert.deepEqual(savedAgain, changed);
  assert.notEqual(changed.revision, saved.revision);
  assert.equal(changed.method, saved.method);
  assert.equal(changed.importedAt, saved.importedAt);
  assert.equal(changed.report.nodes.find(node => node.id === 'device')?.content?.[0].text, '- First note');
  assert.deepEqual(changed.report.relationships, saved.report.relationships);
  assert.deepEqual(await service.get(issue, other.id), other);
});

test('legacy reports load and edit without backfilled import metadata', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const { saved } = await service.import(issue, JSON.stringify(analysis()));
  const key = [...store.records.keys()].find(key => key.endsWith(':' + saved.id));
  assert.ok(key);
  store.records.set(key, { revision: saved.revision, data: { id: saved.id, report: saved.report } });
  const directoryKey = [...store.records.keys()].find(item => item !== key);
  assert.ok(directoryKey);
  const directory = store.records.get(directoryKey);
  assert.ok(directory);
  store.records.set(directoryKey, { ...directory, data: { flows: [{ id: saved.id, name: 'Audio' }] } });
  assert.deepEqual(await service.list(issue), [{ id: saved.id, name: 'Audio' }]);
  const updated = await service.save(issue, saved.id, 'routing', saved.revision, { subheader: null });
  assert.equal(updated.method, undefined);
  assert.equal(updated.importedAt, undefined);
  assert.equal(updated.report.nodes.find(node => node.id === 'routing')?.subheader, undefined);
});

test('invalid card changes and request and record size limits preserve the existing report', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const { saved } = await service.import(issue, JSON.stringify(analysis()));
  const edit = (changes: unknown) => service.save(issue, saved.id, 'device', saved.revision, changes);
  await assert.rejects(edit({ kind: 'knowledge' }), /cannot be edited/);
  await assert.rejects(edit({ expectedBehavior: 'Wrong kind' }), /cannot be edited/);
  await assert.rejects(edit({ title: '' }), /title is too short/);
  await assert.rejects(edit({ blocks: [{ index: 99, text: 'Missing' }] }), /block reference/);
  await assert.rejects(edit({ blocks: [{ text: 'x'.repeat(230 * 1024) }] }), /220 KiB/);
  await assert.rejects(edit({ blocks: [{ text: 'x'.repeat(450_001) }] }), /450 KB/);
  assert.deepEqual(await service.get(issue, saved.id), saved);
  assert.equal(store.writes, 1);
});

test('concurrent card edits reject stale revisions and preserve the winning change', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const { saved } = await service.import(issue, JSON.stringify(analysis()));
  const edit = (title: string) => service.save(issue, saved.id, 'device', saved.revision, { title });
  const outcomes = await Promise.allSettled([edit('First change'), edit('Second change')]);
  const winner = outcomes.find(result => result.status === 'fulfilled');
  const loser = outcomes.find(result => result.status === 'rejected');
  assert.ok(winner && loser);
  assert.match(loser.reason.message, /changed in another tab/);
  assert.deepEqual(await service.get(issue, saved.id), winner.value);
});

test('a save cannot resurrect a deleted report and a racing removal cannot erase a winning edit', async () => {
  for (const saveFirst of [false, true]) {
    const store = new TransactionStore();
    const service = investigationStorage(store);
    const { saved } = await service.import(issue, JSON.stringify(analysis()));
    const edit = () => service.save(issue, saved.id, 'device', saved.revision, { title: 'Confirmed change' });
    const remove = () => service.remove(issue, saved.id);
    const order = saveFirst ? [edit(), remove()] : [remove(), edit()];
    const [winner, loser] = await Promise.allSettled(order);
    assert.equal(winner.status, 'fulfilled');
    assert.equal(loser.status, 'rejected');
    assert.ok(store.conflicts > 0);
    if (saveFirst) {
      assert.equal((await service.get(issue, saved.id)).report.nodes.find(node => node.id === 'device')?.title, 'Confirmed change');
    } else {
      await assert.rejects(service.get(issue, saved.id), /no longer available/);
      assert.deepEqual(await service.list(issue), []);
    }
  }
});

test('strategy JSON stays private, re-imports with the same ID and leaves shared reports intact after removal', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const other = { ...user, accountId: 'account-2' };
  const input = { name: 'Review deployment', instructions: 'Trace the release sequence.' };
  const library = await service.addStrategy(user, input, null);
  const strategy = library.strategies[0];
  assert.match(strategy.id, /^custom:[0-9a-f]{64}$/);
  assert.deepEqual((await service.getStrategies(other)).strategies, []);
  await assert.rejects(service.removeStrategy(user, strategy.id, null), /library changed/);
  const imported = await service.import(issue, JSON.stringify({ ...analysis(), strategyId: strategy.id }), defaultResearchMethod);
  assert.equal(imported.saved.method, undefined);
  assert.equal(imported.flows[0].strategyId, strategy.id);
  assert.ok(!JSON.stringify(imported).includes(input.instructions));
  const removed = await service.removeStrategy(user, strategy.id, library.revision);
  assert.deepEqual(removed.strategies, []);
  assert.deepEqual(removed.removedStrategies, [strategy]);
  assert.deepEqual(await investigationStorage(store).getStrategies(user), removed);
  assert.deepEqual((await service.getStrategies(other)).removedStrategies, []);
  await assert.rejects(service.addStrategy(user, input, library.revision), /library changed/);
  assert.deepEqual(await service.get(issue, imported.saved.id), imported.saved);
  assert.deepEqual(await service.list(issue), imported.flows);
  const restored = await service.addStrategy(user, input, removed.revision);
  assert.deepEqual(restored.strategies, [strategy]);
  assert.deepEqual(restored.removedStrategies, []);
  assert.deepEqual(await service.addStrategy(user, input, restored.revision), restored);
  const colleague = await service.addStrategy(other, input, null);
  assert.deepEqual(colleague.strategies, [strategy]);
});

test('removing the projected legacy strategy retains its original instructions for lookup', async () => {
  const service = investigationStorage(new TransactionStore());
  await service.saveInstruction(user, 'Focus on retries.', null);
  const library = await service.getStrategies(user);
  assert.match(library.strategies[0].instructions, /Focus on retries/);
  await service.removeStrategy(user, library.strategies[0].id, library.revision);
  const next = await service.getStrategies(user);
  assert.deepEqual(next.strategies, []);
  assert.deepEqual(next.removedStrategies, library.strategies);
});

test('appearance preference is private, persists across issue contexts and rejects invalid values', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const other = { ...user, accountId: 'other-account' };
  assert.equal(await service.getTheme(user), null);
  assert.equal(await service.saveTheme(user, 'dark'), 'dark');
  assert.equal(await investigationStorage(store).getTheme(user), 'dark');
  assert.equal(await service.getTheme(other), null);
  assert.equal(await service.getTheme({ ...user, tenant: 'different-site' }), null);
  await assert.rejects(service.saveTheme(user, 'invalid'), /valid appearance/);
  assert.equal(await service.getTheme(user), 'dark');
  const resolver = workspaceResolver(store, { issue: async () => { throw new Error('No issue request expected'); } });
  assert.deepEqual(await resolver.getTheme({ cloudId: user.tenant, accountId: user.accountId }), { ok: true, value: 'dark' });
  assert.deepEqual(await resolver.saveTheme({ cloudId: user.tenant, accountId: user.accountId, extension: { issue: { id: '202' } } }, 'light'), { ok: true, value: 'light' });
  assert.equal(await service.getTheme(user), 'light');
  assert.equal((await resolver.getTheme({ cloudId: user.tenant })).ok, false);
});

test('report strategy name is captured on import and survives removal without modifying report JSON', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const library = await service.addStrategy(user, { name: 'Legacy debugging', instructions: 'Investigate the behavior.' }, null);
  const strategy = library.strategies[0];
  const input = { ...analysis(), strategyId: strategy.id };
  const imported = await service.import(issue, JSON.stringify(input), undefined, user);
  assert.equal(imported.saved.strategyName, strategy.name);
  assert.equal(imported.flows[0].strategyName, strategy.name);
  await service.removeStrategy(user, strategy.id, library.revision);
  assert.equal((await service.list(issue))[0].strategyName, strategy.name);
  const saved = await service.get(issue, imported.saved.id);
  assert.equal(saved.strategyName, strategy.name);
  assert.deepEqual(saved.report, input);
  assert.equal(saved.revision, imported.saved.revision);
});

test('developer assessments persist separately, invalidate modified findings and archive refinements atomically', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const report = analysis();
  report.nodes[2].content = [{ id: 'a', type: 'finding', text: 'Fallback output.' }, { id: 'b', type: 'finding', text: 'Output is selected.' }];
  const { saved } = await service.import(issue, JSON.stringify(report));
  const accepted = await service.save(issue, saved.id, null, saved.revision, { review: { targetId: blockTargetId('a'), decision: 'accepted' } });
  const questioned = await service.save(issue, saved.id, null, accepted.revision, { review: { targetId: blockTargetId('b'), decision: 'questioned', comment: 'Verify' } });
  assert.deepEqual(questioned.report, report);
  await assert.rejects(service.save(issue, saved.id, null, saved.revision, { review: { targetId: overviewTargetId, decision: 'rejected' } }), /changed in another tab/);
  await assert.rejects(service.save(issue, saved.id, null, questioned.revision, { review: { targetId: 'invalid', decision: 'accepted' } }), /Invalid review/);
  const revised = structuredClone(report);
  revised.nodes[2].content![1].text = 'Updated output evidence.';
  const text = JSON.stringify({ baseRevision: questioned.revision, report: revised });
  await assert.rejects(service.refine(issue, saved.id, accepted.revision, text), /changed/);
  store.failures = 1;
  await assert.rejects(service.refine(issue, saved.id, questioned.revision, text));
  assert.deepEqual(await service.get(issue, saved.id), questioned);
  const refined = await service.refine(issue, saved.id, questioned.revision, text);
  assert.deepEqual(refined.assessments, accepted.assessments);
  assert.equal(refined.id, saved.id);
  assert.equal(refined.history?.length, 1);
  assert.deepEqual(await service.getHistory(issue, saved.id, questioned.revision), questioned);
  assert.deepEqual(await service.get(issue, saved.id), refined);
  await service.remove(issue, saved.id);
  assert.equal([...store.records.keys()].filter(k => k.includes(':history:')).length, 0);
});

test('overview and nested text edits persist with unique directory names and preserve immutable metadata', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const input = analysis();
  input.nodes[0].content = [{ id: 'original', type: 'finding', title: 'Original', text: 'Check it', source: { file: 'test.ts' } }];
  input.diagnostics = [{ summary: 'Original diagnostic', nodeIds: [input.nodes[0].id], status: 'supported' }];
  const first = await service.import(issue, JSON.stringify(input));
  const second = await service.import(issue, JSON.stringify(input));
  const overview = await service.save(issue, first.saved.id, null, first.saved.revision, { textEdits: [
    { path: ['investigation','name'], value: 'Changed report' },
    { path: ['investigation','summary'], value: 'New summary' },
  ] });
  assert.deepEqual((await service.list(issue)).map(item => item.name), ['Changed report', 'Audio (0)']);
  const diagnostic = await service.save(issue, overview.id, null, overview.revision, { textEdits: [{ path: ['diagnostics',0,'summary'], value: 'Edited diagnostic' }] });
  assert.deepEqual(diagnostic.report.diagnostics?.[0], { summary: 'Edited diagnostic', nodeIds: [input.nodes[0].id], status: 'supported' });
  const node = await service.save(issue, diagnostic.id, input.nodes[0].id, diagnostic.revision, { textEdits: [
    { path: ['content',0,'title'], value: 'Changed title' }, { path: ['content',0,'text'], value: 'Changed content' },
  ] });
  assert.deepEqual(node.report.nodes[0].content?.[0], { id: 'original', type: 'finding', title: 'Changed title', text: 'Changed content', source: { file: 'test.ts' } });
  await assert.rejects(service.save(issue, node.id, input.nodes[0].id, node.revision, { textEdits: [{ path: ['content',0,'source'], value: 'fake' }] }), /cannot be edited/);
  await assert.rejects(service.save(issue, node.id, null, node.revision, { textEdits: [{ path: ['relationships',0,'target'], value: 'other' }] }), /cannot be edited/);
  const collision = await service.save(issue, second.saved.id, null, second.saved.revision, { textEdits: [{ path: ['investigation','name'], value: 'Changed report' }] });
  assert.equal(collision.report.investigation.name, 'Changed report (0)');
});

test('review batches commit once, reject invalid batches atomically, and keep revision guards', async () => {
  const store = new TransactionStore();
  const service = investigationStorage(store);
  const report = analysis();
  report.nodes[2].content = [{ id: 'batch-a', type: 'finding', text: 'First' }, { id: 'batch-b', type: 'finding', text: 'Second' }];
  const { saved } = await service.import(issue, JSON.stringify(report));
  const before = store.writes;
  const next = await service.save(issue, saved.id, null, saved.revision, { reviews: [
    { targetId: overviewTargetId, decision: 'accepted' },
    { targetId: blockTargetId('batch-a'), decision: 'questioned', comment: 'Check source' },
    { targetId: blockTargetId('batch-b'), decision: 'rejected' },
  ] });
  assert.equal(store.writes, before + 1);
  assert.equal(next.assessments?.length, 3);
  assert.deepEqual(next.report, saved.report);
  await assert.rejects(service.save(issue, saved.id, null, next.revision, { reviews: [
    { targetId: overviewTargetId, decision: 'unreviewed' },
    { targetId: 'missing', decision: 'accepted' },
  ] }), /Invalid review/);
  await assert.rejects(service.save(issue, saved.id, null, saved.revision, { reviews: [
    { targetId: overviewTargetId, decision: 'unreviewed' },
  ] }), /changed in another tab/);
  assert.equal(store.writes, before + 1);
  const reloaded = await service.get(issue, saved.id);
  assert.deepEqual(reloaded.assessments, next.assessments);
});
