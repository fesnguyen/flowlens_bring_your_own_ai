
import { Markdown } from './Markdown';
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
      <summary><Markdown text={block.title ?? block.type} inline /></summary>
      {block.status && <p className="finding-status">AI assessment: {block.status}</p>}
      {block.type.toLowerCase() === 'code'
        ? <pre tabIndex={0}><code>{block.text}</code></pre>
        : <Markdown text={block.text} />}
      {block.source && <SourceDetails source={block.source} />}
    </details>
  );
}

/** Render the applicable fields, evidence and relationships inside an investigation card. */
export function CardContent({ node, report, onSelect }: {
  node: InvestigationNode;
  report: Investigation;
  onSelect: (id: string) => void;
}) {
  const impacts = node.kind === 'knowledge' ? undefined : node.impacts;
  const titleFor = (id: string) => report.nodes.find(item => item.id === id)?.title ?? id;
  return (
    <div className="card-content">
      {node.subheader && <Markdown text={node.subheader} />}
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
            <ul>{node.executionScenarios?.map((scenario, index) => <li key={index}><Markdown text={scenario} inline /></li>)}</ul>
          </details>}
          <details className="node-content-block" open>
            <summary>Influence on target outputs</summary>
            {report.relationships.filter(link => link.kind === 'influence' && link.source === node.id).map(link => (
              <div key={link.target}>
                <button className="button button-quiet" type="button" onClick={() => onSelect(link.target)}>{titleFor(link.target)}</button>
                {link.description && <Markdown text={link.description} />}
              </div>
            ))}
          </details>
          {report.relationships.filter(link => link.kind === 'relatedKnowledge' && link.source === node.id).map(link => (
            <div key={link.target}>
              <button className="button button-quiet" type="button" onClick={() => onSelect(link.target)}>
                Related knowledge · {titleFor(link.target)}
              </button>
              {link.description && <Markdown text={link.description} />}
            </div>
          ))}
        </>
      )}
      {node.kind === 'knowledge' ? node.references?.map((reference, index) => (
        <details className="node-content-block" key={index} open>
          <summary><Markdown text={reference.title} inline /></summary>
          <a href={reference.url} target="_blank" rel="noreferrer">{reference.url}</a>
          {reference.context && <Markdown text={reference.context} />}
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
                <div><dt>Relationship</dt><dd><Markdown text={impact.relationship} /></dd></div>
                <div><dt>Potential consequence</dt><dd><Markdown text={impact.consequence} /></dd></div>
                <div><dt>Why</dt><dd><Markdown text={impact.reason} /></dd></div>
                <div><dt>AI assessment</dt><dd>{impact.status ?? 'Unspecified'}</dd></div>
                {impact.evidence && <div><dt>Evidence</dt><dd><Markdown text={impact.evidence} /></dd></div>}
                {impact.verification && <div><dt>How to verify</dt><dd><Markdown text={impact.verification} /></dd></div>}
              </dl>
            </details>
          ))}
        </section>
      )}

      {node.content?.map((block, index) => <BlockDetails key={index} block={block} />)}
      {report.relationships.filter(link => link.kind === 'implementation'
        && (link.source === node.id || link.target === node.id)).map(link => {
          const outgoing = link.source === node.id;
          const related = outgoing ? link.target : link.source;
          return (
            <div key={JSON.stringify([link.source, link.target])}>
              <button className="button button-quiet" type="button" onClick={() => onSelect(related)}>
                {outgoing ? 'Implementation' : 'Related from'} · {titleFor(related)}
              </button>
              {link.description && <Markdown text={link.description} />}
            </div>
          );
        })}
    </div>
  );
}
