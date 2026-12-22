import type { InvestigationNode } from '../../../shared/inspection';
import { Markdown } from './Markdown';
import { referenceDiagramLayout } from './inspection/flow_collection';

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
