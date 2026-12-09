import type { Investigation } from '../../../../shared/inspection';

/** Highlight only targets declared by the selected node's impact assessment. */
export function impactTargets(report: Investigation, selectedId?: string): Set<string> {
  const selected = report.nodes.find(node => node.id === selectedId);
  return new Set(selected && selected.kind !== 'knowledge' ? selected.impacts?.map(impact => impact.nodeId) : []);
}
