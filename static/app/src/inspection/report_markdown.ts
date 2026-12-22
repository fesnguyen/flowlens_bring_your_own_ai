import type { Investigation, InvestigationNode, SourceReference } from '../../../../shared/inspection';
import type { SavedInvestigation } from '../../../../shared/workspace';

const categories = { primary: 'Primary', influencing: 'Influencing', knowledge: 'Knowledge' } as const;
const relationshipNames = { influence: 'influences', knowledge: 'explains', implementation: 'implementation relationship to', relatedKnowledge: 'relates to knowledge' } as const;

// Metadata is literal text, while prose fields retain the user's Markdown.
const plain = (text: string) => text.replace(/\s+/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\\`*_{}\[\]()#+.!|~]/g, '\\$&');
const fence = (text: string) => {
  let length = 3;
  for (const match of text.matchAll(/`+/g)) length = Math.max(length, match[0].length + 1);
  const delimiter = '`'.repeat(length);
  return delimiter + '\n' + text + (text.endsWith('\n') ? '' : '\n') + delimiter;
};
const source = (item: SourceReference) => [
  plain(item.file), item.symbol && 'symbol: ' + plain(item.symbol),
  item.startLine !== undefined && 'lines: ' + item.startLine + (item.endLine !== undefined ? '–' + item.endLine : ''),
].filter(Boolean).join(' · ');

function nodeLabel(report: Investigation, id: string) {
  const node = report.nodes.find(item => item.id === id);
  return node ? plain(node.title) + ' (ID: ' + plain(id) + ')' : plain(id);
}

function relationshipLine(report: Investigation, link: Investigation['relationships'][number]) {
  return '- ' + nodeLabel(report, link.source) + ' **' + relationshipNames[link.kind] + '** ' +
    nodeLabel(report, link.target) + (link.description ? '\n\n  ' + link.description.replace(/\n/g, '\n  ') : '');
}

/** A complete, readable node excerpt, also used by the card copy action. */
export function nodeToMarkdown(report: Investigation, node: InvestigationNode, heading = '###', includeRelationships = true): string {
  const lines: string[] = [heading + ' ' + plain(node.title), '**Node ID:** ' + plain(node.id) + ' · **Category:** ' + categories[node.kind]];
  const field = (label: string, value?: string) => { if (value) lines.push('**' + label + '**\n\n' + value); };
  field('Description', node.subheader);
  if (node.kind === 'primary') {
    field('Expected behavior', node.expectedBehavior);
    field('Observed behavior', node.observedBehavior);
  } else if (node.kind === 'influencing') {
    field('Responsibility', node.responsibility);
    if (node.executionScenarios?.length) lines.push('**Execution scenarios**\n\n' + node.executionScenarios.map(s => '- ' + s.replace(/\n/g, '\n  ')).join('\n'));
  }
  if (node.kind === 'knowledge') {
    if (node.references?.length) lines.push('**References**\n\n' + node.references.map(ref =>
      '- ' + plain(ref.title) + ' — ' + ref.url + (ref.context ? '\n\n  ' + ref.context.replace(/\n/g, '\n  ') : '')).join('\n'));
  } else {
    if (node.sources?.length) lines.push('**Source locations**\n\n' + node.sources.map(s => '- ' + source(s)).join('\n'));
    if (node.impacts?.length) {
      lines.push('**Potential impacts (AI assessment)**');
      for (const impact of node.impacts) {
        lines.push('**Affected node:** ' + nodeLabel(report, impact.nodeId));
        field('Relationship', impact.relationship);
        field('Potential consequence', impact.consequence);
        field('Reason', impact.reason);
        field('Assessment', impact.status);
        field('Evidence', impact.evidence);
        field('Verification', impact.verification);
      }
    }
  }
  if (node.content?.length) {
    lines.push('**Statements and actions**');
    for (const block of node.content) {
      const title = block.title ? plain(block.title) + ' · ' : '';
      if (block.type === 'action') {
        const status = block.actionStatus ?? 'pending';
        lines.push('- [' + (status === 'done' ? 'x' : ' ') + '] **' + title + 'Action — ' + status + '**\n\n  ' + block.text.replace(/\n/g, '\n  '));
      } else {
        lines.push('**' + title + plain(block.type) + '**\n\n' + (block.type.toLowerCase() === 'code' ? fence(block.text) : block.text));
      }
      if (block.status) lines.push('AI assessment: ' + plain(block.status));
      if (block.source) lines.push('Source: ' + source(block.source));
    }
  }
  if (includeRelationships) {
    const links = report.relationships.filter(link => link.source === node.id || link.target === node.id);
    if (links.length) lines.push('**Relationships**\n\n' + links.map(link => relationshipLine(report, link)).join('\n\n'));
  }
  return lines.join('\n\n');
}

/** Serialize the confirmed report once per node, retaining references and developer progress. */
export function reportToMarkdown(saved: SavedInvestigation, issueKey = saved.report.issue.key, strategyName = saved.strategyName): string {
  const report = saved.report;
  const strategyId = report.strategyId ?? saved.strategyId ?? saved.method;
  const metadata = ['**Jira issue:** ' + plain(issueKey), strategyName && '**Strategy:** ' + plain(strategyName),
    strategyId && '**Strategy ID:** ' + plain(strategyId), saved.importedAt && '**Imported:** ' + plain(saved.importedAt),
    report.investigation.repository && '**Repository:** ' + plain(report.investigation.repository),
    report.investigation.revision && '**Revision:** ' + plain(report.investigation.revision)].filter(Boolean);
  const lines = ['# ' + plain(report.investigation.name), metadata.join('\n\n'), '## Summary', report.investigation.summary];
  for (const kind of ['primary', 'influencing', 'knowledge'] as const) {
    const nodes = report.nodes.filter(node => node.kind === kind);
    if (nodes.length) lines.push('## ' + categories[kind] + ' nodes', ...nodes.map(node => nodeToMarkdown(report, node, '###', false)));
  }
  if (report.relationships.length) lines.push('## Relationships', report.relationships.map(link => relationshipLine(report, link)).join('\n\n'));
  if (report.diagnostics?.length) {
    lines.push('## Diagnostics');
    for (const diagnostic of report.diagnostics) {
      lines.push(diagnostic.summary);
      if (diagnostic.status) lines.push('AI assessment: ' + diagnostic.status);
      if (diagnostic.nodeIds?.length) lines.push('Related nodes: ' + diagnostic.nodeIds.map(id => nodeLabel(report, id)).join('; '));
      if (diagnostic.evidence) lines.push('Evidence: ' + diagnostic.evidence);
    }
  }
  if (report.remainingQuestions?.length) lines.push('## Remaining questions', report.remainingQuestions.map(q => '- ' + q.replace(/\n/g, '\n  ')).join('\n'));
  return lines.join('\n\n') + '\n';
}

export function reportMarkdownFilename(issue: string, name: string): string {
  const segment = (text: string) => text.normalize('NFKC').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 100);
  return 'flowlens-' + (segment(issue) || 'issue') + '-' + (segment(name) || 'report') + '.md';
}
