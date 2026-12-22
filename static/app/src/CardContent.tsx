
import { useState } from 'react';
import { Markdown } from './Markdown';
import { CopyStatement, ProseStatement } from './Statement';
import type { ActionStatus, ContentBlock, Investigation, InvestigationNode, SourceReference } from '../../../shared/inspection';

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

type ActionControls = {
  disabled: boolean;
  onStatus: (status: ActionStatus) => Promise<{ ok: true } | { ok: false; message: string; reload?: boolean }>;
  onRefresh: () => Promise<unknown>;
};

function BlockDetails({ block, action }: { block: ContentBlock; action?: ActionControls }) {
  const [error, setError] = useState<{ message: string; reload?: boolean }>();
  const [busy, setBusy] = useState(false);
  const status = block.actionStatus ?? 'pending';
  const isAction = block.type === 'action';
  const label = block.title ?? (isAction ? undefined : block.type === 'note' || block.type === 'statement' ? undefined : block.type);
  async function setStatus(value: ActionStatus) {
    if (!action || action.disabled || busy || error?.reload) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await action.onStatus(value);
      if (!result.ok) setError(result);
    } catch {
      setError({ message: 'Could not confirm the action update. Reload before retrying.', reload: true });
    } finally {
      setBusy(false);
    }
  }
  const copy = <CopyStatement key={block.text} text={block.text} />;
  if (block.type.toLowerCase() === 'code') {
    return <details className="node-content-block">
      <summary><Markdown text={label ?? 'Code'} inline /></summary>
      <div className="statement-line"><pre tabIndex={0}><code>{block.text}</code></pre>{copy}</div>
      {block.status && <p className="finding-status">AI assessment: {block.status}</p>}
      {block.source && <SourceDetails source={block.source} />}
    </details>;
  }
  return <div className={'statement-block' + (isAction ? ' action-statement action-' + status : '')}>
    <div className="statement-line">
      {isAction && action && <input type="checkbox" className="action-checkbox"
        aria-label={'Mark action done: ' + block.text} checked={status === 'done'}
        disabled={action.disabled || busy || Boolean(error?.reload) || status === 'rejected'}
        onChange={event => void setStatus(event.currentTarget.checked ? 'done' : 'pending')} />}
      <div className="statement-text">
        {label && <p className="statement-label"><Markdown text={label} inline /></p>}
        <Markdown text={block.text} />
      </div>
      {copy}
    </div>
    {isAction && action && <div className="action-controls">
      <label>Progress <select aria-label={'Action progress: ' + block.text} value={status}
        disabled={action.disabled || busy || Boolean(error?.reload)}
        onChange={event => void setStatus(event.currentTarget.value as ActionStatus)}>
        <option value="pending">Pending</option><option value="done">Done</option><option value="rejected">Rejected</option>
      </select></label>
      {busy && <span role="status">Saving…</span>}
    </div>}
    {error && <div role="alert" className="error-text">{error.message}
      {error.reload && action && <button type="button" className="button button-quiet" disabled={busy || action.disabled}
        onClick={async () => {
          setBusy(true);
          try {
            const latest = await action.onRefresh();
            if (latest) setError(undefined);
          } finally { setBusy(false); }
        }}>Reload report</button>}
    </div>}
    {block.status && <p className="finding-status">AI assessment: {block.status}</p>}
    {block.source && <SourceDetails source={block.source} />}
  </div>;
}

/** Render the applicable fields, evidence and relationships inside an investigation card. */
export function CardContent({ node, report, onSelect, actionDisabled, onActionStatus, onRefresh }: {
  node: InvestigationNode;
  report: Investigation;
  onSelect: (id: string) => void;
  actionDisabled: boolean;
  onActionStatus: (index: number, status: ActionStatus) => ReturnType<ActionControls['onStatus']>;
  onRefresh: ActionControls['onRefresh'];
}) {
  const impacts = node.kind === 'knowledge' ? undefined : node.impacts;
  const titleFor = (id: string) => report.nodes.find(item => item.id === id)?.title ?? id;
  return (
    <div className="card-content">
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
            <ul>{node.executionScenarios?.map((scenario, index) => <li key={index}><ProseStatement text={scenario} /></li>)}</ul>
          </details>}
          <details className="node-content-block" open>
            <summary>Influence on target outputs</summary>
            {report.relationships.filter(link => link.kind === 'influence' && link.source === node.id).map(link => (
              <div key={link.target}>
                <button className="button button-quiet" type="button" onClick={() => onSelect(link.target)}>{titleFor(link.target)}</button>
                {link.description && <ProseStatement text={link.description} />}
              </div>
            ))}
          </details>
          {report.relationships.filter(link => link.kind === 'relatedKnowledge' && link.source === node.id).map(link => (
            <div key={link.target}>
              <button className="button button-quiet" type="button" onClick={() => onSelect(link.target)}>
                Related knowledge · {titleFor(link.target)}
              </button>
              {link.description && <ProseStatement text={link.description} />}
            </div>
          ))}
        </>
      )}
      {node.kind === 'knowledge' ? node.references?.map((reference, index) => (
        <details className="node-content-block" key={index} open>
          <summary><Markdown text={reference.title} inline /></summary>
          <a href={reference.url} target="_blank" rel="noreferrer">{reference.url}</a>
          {reference.context && <ProseStatement text={reference.context} />}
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
                <div><dt>Relationship</dt><dd><ProseStatement text={impact.relationship} /></dd></div>
                <div><dt>Potential consequence</dt><dd><ProseStatement text={impact.consequence} /></dd></div>
                <div><dt>Why</dt><dd><ProseStatement text={impact.reason} /></dd></div>
                <div><dt>AI assessment</dt><dd>{impact.status ?? 'Unspecified'}</dd></div>
                {impact.evidence && <div><dt>Evidence</dt><dd><ProseStatement text={impact.evidence} /></dd></div>}
                {impact.verification && <div><dt>How to verify</dt><dd><ProseStatement text={impact.verification} /></dd></div>}
              </dl>
            </details>
          ))}
        </section>
      )}

      {node.content?.map((block, index) => <BlockDetails key={index + ':' + block.type + ':' + block.text} block={block}
        action={block.type === 'action' ? { disabled: actionDisabled, onStatus: status => onActionStatus(index, status), onRefresh } : undefined} />)}
      {report.relationships.filter(link => link.kind === 'implementation'
        && (link.source === node.id || link.target === node.id)).map(link => {
          const outgoing = link.source === node.id;
          const related = outgoing ? link.target : link.source;
          return (
            <div key={JSON.stringify([link.source, link.target])}>
              <button className="button button-quiet" type="button" onClick={() => onSelect(related)}>
                {outgoing ? 'Implementation' : 'Related from'} · {titleFor(related)}
              </button>
              {link.description && <ProseStatement text={link.description} />}
            </div>
          );
        })}
    </div>
  );
}
