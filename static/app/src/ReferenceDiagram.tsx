import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { SavedInvestigation } from '../../../shared/workspace';
import type { InvestigationNode } from '../../../shared/inspection';
import { Markdown } from './Markdown';
import { explorerSections, referenceDiagramLayout } from './inspection/flow_collection';

/** A read-only map of the same primary/relative relationships shown in the explorer. */
export function ReferenceDiagram({ primary, influencing, knowledge, onNavigate }: {
  primary: InvestigationNode;
  influencing: InvestigationNode[];
  knowledge: InvestigationNode[];
  onNavigate: (id: string) => void;
}) {
  const { height, positions } = referenceDiagramLayout(primary, influencing, knowledge);
  return (
    <div className="reference-diagram" role="group" aria-label={'Reference diagram for ' + primary.title}>
      <div className="reference-diagram-scroll">
        <div className="reference-diagram-canvas" style={{ height }}>
          <svg className="reference-diagram-links" viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" aria-hidden="true">
            {positions.filter(position => position.node.id !== primary.id).map(({ node, x, y }) => (
              <path key={node.id} d={`M ${x * 10} ${y} L 500 ${height / 2}`}
                className={'reference-link link-' + node.kind} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {positions.map(({ node, x, y }) => (
            <button key={node.id} type="button" className={'reference-node reference-' + node.kind}
              style={{ left: x + '%', top: y }} title={node.title}
              onClick={() => onNavigate(node.id)}>
              <span><Markdown text={node.title} inline /></span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Nonmodal reference panel: reports continue to scroll independently behind it. */
export function ReferenceDiagramPanel({ reports, onClose, onNavigate }: {
  reports: { id: string; name: string; saved?: SavedInvestigation; error?: string }[];
  onClose: () => void;
  onNavigate: (reportId: string, primaryId: string, nodeId: string) => void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeButton.current?.focus({ preventScroll: true }); }, []);
  return <section id="reference-diagram-panel" className="reference-dialog" role="dialog" aria-modal="false"
    aria-labelledby="reference-dialog-title" onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
    }}>
    <header className="reference-dialog-heading">
      <h2 id="reference-dialog-title">Reference diagrams</h2>
      <button ref={closeButton} type="button" className="button button-quiet icon-button" aria-label="Close diagrams"
        onClick={onClose}><X size={17} aria-hidden="true" /></button>
    </header>
    <div className="reference-dialog-content">
      {reports.map(report => <section key={report.id} className="reference-report">
        <h3>{report.name}</h3>
        {report.saved ? explorerSections(report.saved.report).map(({ primary, influencing, knowledge }) => (
          <ReferenceDiagram key={primary.id} primary={primary} influencing={influencing} knowledge={knowledge}
            onNavigate={nodeId => onNavigate(report.id, primary.id, nodeId)} />
        )) : <p role="status">{report.error ? 'Report unavailable. Retry in the investigation list.' : 'Loading report…'}</p>}
      </section>)}
    </div>
  </section>;
}
