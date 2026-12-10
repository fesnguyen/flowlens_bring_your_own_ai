
import { X } from 'lucide-react';
import type { ContentBlock, Investigation, InvestigationNode, SourceReference } from '../../../shared/inspection';

function SourceDetails({ source }: { source: SourceReference }) {
  return (
    <dl className="source-metadata">
      <div><dt>File</dt><dd><code>{source.file}</code></dd></div>
      {source.symbol && <div><dt>Symbol</dt><dd><code>{source.symbol}</code></dd></div>}
      {source.startLine !== undefined && (
        <div><dt>Lines</dt><dd>{source.startLine}{source.endLine !== undefined && `–${source.endLine}`}</dd></div>
      )}
    </dl>
  );
}

function BlockDetails({ block }: { block: ContentBlock }) {
  return (
    <details className="node-content-block" open={block.type.toLowerCase() !== 'code'}>
      <summary>{block.title ?? block.type}</summary>
      {block.status && <p className="finding-status">AI assessment: {block.status}</p>}
      {block.type.toLowerCase() === 'code'
        ? <pre tabIndex={0}><code>{block.text}</code></pre>
        : <p className="block-text">{block.text}</p>}
      {block.source && <SourceDetails source={block.source} />}
    </details>
  );
}

/** Show ordered investigation content and separate AI change assessments for the selected node. */
export function NodeDetails({ node, report, onClose, onSelect }: {
  node?: InvestigationNode;
  report?: Investigation;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const impacts = node?.kind !== 'knowledge' ? node?.impacts : undefined;
  const titleFor = (id: string) => report?.nodes.find(item => item.id === id)?.title ?? id;
  return (
    <>
      <div className="inspector-header">
        <h2 id="inspector-heading" tabIndex={-1}>Node Details</h2>
        {node && <button type="button" className="icon-button" onClick={onClose} aria-label="Close node details">
          <X size={17} aria-hidden="true" />
        </button>}
      </div>

      {node && report ? (
        <div className="inspector-content" key={node.id}>
          <h3 className="inspector-title">{node.title}</h3>
          {node.subheader && <p className="inspector-description">{node.subheader}</p>}

          {node.kind === 'primary' && (
            <>
              {node.expectedBehavior && <BlockDetails block={{ type: 'Expected behavior', text: node.expectedBehavior }} />}
              {node.observedBehavior && <BlockDetails block={{ type: 'Observed behavior', text: node.observedBehavior }} />}
            </>
          )}
          {node.kind === 'influencing' && (
            <>
              {node.responsibility && <BlockDetails block={{ type: 'Responsibility', text: node.responsibility }} />}
              {Boolean(node.executionScenarios?.length) && <details className="node-content-block" open>
                <summary>Execution scenarios</summary>
                <ul>{node.executionScenarios?.map((scenario, index) => <li key={index}>{scenario}</li>)}</ul>
              </details>}
              <details className="node-content-block" open>
                <summary>Influence on target outputs</summary>
                {report.relationships.filter(link => link.kind === 'influence' && link.source === node.id).map(link => (
                  <div key={link.target}>
                    <button className="button button-quiet" type="button" onClick={() => onSelect(link.target)}>{titleFor(link.target)}</button>
                    {link.description && <p>{link.description}</p>}
                  </div>
                ))}
              </details>
              {report.relationships.filter(link => link.kind === 'relatedKnowledge' && link.source === node.id).map(link => (
                <div key={link.target}>
                  <button className="button button-quiet" type="button" onClick={() => onSelect(link.target)}>
                    Related knowledge · {titleFor(link.target)}
                  </button>
                  {link.description && <p>{link.description}</p>}
                </div>
              ))}
            </>
          )}
          {node.kind === 'knowledge' ? node.references?.map((reference, index) => (
            <details className="node-content-block" key={index} open>
              <summary>{reference.title}</summary>
              <a href={reference.url} target="_blank" rel="noreferrer">{reference.url}</a>
              {reference.context && <p>{reference.context}</p>}
            </details>
          )) : node.sources?.map((source, index) => <SourceDetails key={index} source={source} />)}

          {Boolean(impacts?.length) && (
            <section className="node-impacts" aria-label="Relative impact">
              <h3>Relative impact</h3>
              <p>Potential effects of changing this node, assessed by the AI.</p>
              {impacts?.map((impact, index) => (
                <details className="node-content-block" key={index} open>
                  <summary>{titleFor(impact.nodeId)}</summary>
                  <button className="button button-quiet" type="button" onClick={() => onSelect(impact.nodeId)}>Inspect affected node</button>
                  <dl className="impact-details">
                    <div><dt>Relationship</dt><dd>{impact.relationship}</dd></div>
                    <div><dt>Potential consequence</dt><dd>{impact.consequence}</dd></div>
                    <div><dt>Why</dt><dd>{impact.reason}</dd></div>
                    <div><dt>AI assessment</dt><dd>{impact.status ?? 'Unspecified'}</dd></div>
                    {impact.evidence && <div><dt>Evidence</dt><dd>{impact.evidence}</dd></div>}
                    {impact.verification && <div><dt>How to verify</dt><dd>{impact.verification}</dd></div>}
                  </dl>
                </details>
              ))}
            </section>
          )}

          {node.content?.map((block, index) => <BlockDetails key={index} block={block} />)}
        </div>
      ) : (
        <p className="inspector-empty">Select a node to inspect its details and potential impact.</p>
      )}
    </>
  );
}
