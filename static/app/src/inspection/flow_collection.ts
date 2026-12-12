import type { Investigation } from '../../../../shared/inspection';

/** Highlight only targets declared by the selected node's impact assessment. */
export function impactTargets(report: Investigation, selectedId?: string): Set<string> {
  const selected = report.nodes.find(node => node.id === selectedId);
  return new Set(selected && selected.kind !== 'knowledge' ? selected.impacts?.map(impact => impact.nodeId) : []);
}

/** Group direct relationships by their primary target while preserving shared node identities. */
export function explorerSections(report: Investigation) {
  const sections = report.nodes.filter(node => node.kind === 'primary')
    .map(primary => ({
      primary, influencing: [] as Investigation['nodes'], knowledge: [] as Investigation['nodes'],
    }));
  const byPrimary = new Map(sections.map(section => [section.primary.id, section]));
  const byId = new Map(report.nodes.map(node => [node.id, node]));
  for (const link of report.relationships) {
    if (link.kind !== 'influence' && link.kind !== 'knowledge') continue;
    const section = byPrimary.get(link.target);
    const node = byId.get(link.source);
    if (section && node) section[link.kind === 'influence' ? 'influencing' : 'knowledge'].push(node);
  }
  return sections;
}
