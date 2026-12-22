
import { useState } from 'react';
import { Markdown } from './Markdown';
import { EditableCard, useCardSession, type Field } from './EditableCard';
import type { CardChanges } from '../../../shared/card_edit';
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

function BlockDetails({ block, action, cardKey, nodeId, fields, remove }: {
  block: ContentBlock; action?: ActionControls; cardKey: string; nodeId: string; fields: Field[]; remove?: () => CardChanges;
}) {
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
  const session = useCardSession();
  return <div className={(block.type.toLowerCase() === 'code' ? 'node-content-block' : 'statement-block' + (isAction ? ' action-statement action-' + status : '')) + (session.active === cardKey ? ' card-editing' : '')}>
    <EditableCard cardKey={cardKey} nodeId={nodeId} label={label ?? 'statement'} fields={fields} copyText={block.text} remove={remove} empty={values => !values[values.length - 1].trim()}
      read={actions => block.type.toLowerCase() === 'code' ?
    <details>
      <summary><Markdown text={label ?? 'Code'} inline /></summary>
      <div className="statement-line"><pre tabIndex={0}><code>{block.text}</code></pre>{actions}</div>
    </details> : <>

    <div className="statement-line">
      {isAction && action && <input type="checkbox" className="action-checkbox"
        aria-label={'Mark action done: ' + block.text} checked={status === 'done'}
        disabled={action.disabled || busy || Boolean(error?.reload) || status === 'rejected'}
        onChange={event => void setStatus(event.currentTarget.checked ? 'done' : 'pending')} />}
      <div className="statement-text">
        {label && <p className="statement-label"><Markdown text={label} inline /></p>}
        <Markdown text={block.text} />
      </div>
      {actions}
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
    </>} />
    {block.status && <p className="finding-status">AI assessment: {block.status}</p>}
    {block.source && <SourceDetails source={block.source} />}
  </div>;
}

/** Render the applicable fields, evidence and relationships inside an investigation card. */
export function CardContent({ node, report, cardKey, onSelect, actionDisabled, onActionStatus, onRefresh }: {
  cardKey: string;
  node: InvestigationNode;
  report: Investigation;
  onSelect: (id: string) => void;
  actionDisabled: boolean;
  onActionStatus: (index: number, status: ActionStatus) => ReturnType<ActionControls['onStatus']>;
  onRefresh: ActionControls['onRefresh'];
}) {
  const session = useCardSession();
  const blockChanges = (omit?: number) => (node.content ?? []).flatMap((block, index) => index === omit ? [] : [{ index, title: block.title, text: block.text, type: block.type }]);
  const scalar = (label: string, field: string, text: string) => <BlockDetails block={{ type: label, text }}
    cardKey={cardKey + ':' + field} nodeId={node.id} fields={[{ label, value: text, path: [field], optional: true }]} remove={() => ({ textEdits: [{ path: [field], value: null }] })} />;
  function relationship(link: Investigation['relationships'][number]) {
    const index = report.relationships.indexOf(link);
    return <EditableCard cardKey={cardKey + ':relation:' + index} nodeId={null} label="relationship description"
      fields={[{ label: 'Relationship description', value: link.description ?? '', path: ['relationships', index, 'description'], optional: true }]}
      remove={link.description ? () => ({ textEdits: [{ path: ['relationships', index, 'description'], value: null }] }) : undefined}
      copyText={link.description ?? ''} read={actions => <div className="statement-line"><div className="statement-text">
        {link.description && <Markdown text={link.description}/>}</div>{actions}</div>} />;
  }
  const impacts = node.kind === 'knowledge' ? undefined : node.impacts;
  const titleFor = (id: string) => report.nodes.find(item => item.id === id)?.title ?? id;
  return (
    <div className="card-content">
      {node.kind === 'primary' && (
        <>
          {node.expectedBehavior && scalar('Expected behavior', 'expectedBehavior', node.expectedBehavior)}
          {node.observedBehavior && scalar('Observed behavior', 'observedBehavior', node.observedBehavior)}
        </>
      )}
      {node.kind === 'influencing' && (
        <>
          {node.responsibility && scalar('Responsibility', 'responsibility', node.responsibility)}
          {Boolean(node.executionScenarios?.length) && <details className="node-content-block" open>
            <summary>Execution scenarios</summary>
            <EditableCard cardKey={cardKey + ':scenarios'} nodeId={node.id} label="execution scenarios"
              fields={[{ label: 'Execution scenarios (one per line)', value: node.executionScenarios?.join('\n') ?? '', optional: true }]}
              remove={() => ({ removeCard: ['executionScenarios'] })}
              changes={values => ({ executionScenarios: values[0].split('\n').filter(line => line.trim()) })}
              copyText={node.executionScenarios?.join('\n') ?? ''}
              read={actions => <div className="statement-line"><ul>{node.executionScenarios?.map((scenario, index) => <li key={index}><Markdown text={scenario}/></li>)}</ul>{actions}</div>} />
          </details>}
          <details className="node-content-block" open>
            <summary>Influence on target outputs</summary>
            {report.relationships.filter(link => link.kind === 'influence' && link.source === node.id).map(link => (
              <div key={link.target}>
                <button className="button button-quiet" type="button" onClick={() => onSelect(link.target)}>{titleFor(link.target)}</button>
                {relationship(link)}
              </div>
            ))}
          </details>
          {report.relationships.filter(link => link.kind === 'relatedKnowledge' && link.source === node.id).map(link => (
            <div key={link.target}>
              <button className="button button-quiet" type="button" onClick={() => onSelect(link.target)}>
                Related knowledge · {titleFor(link.target)}
              </button>
              {relationship(link)}
            </div>
          ))}
        </>
      )}
      {node.kind === 'knowledge' ? node.references?.map((reference, index) => (
        <details className="node-content-block" key={index} open>
          <summary><Markdown text={reference.title} inline /></summary>
          <a href={reference.url} target="_blank" rel="noreferrer">{reference.url}</a>
          <EditableCard cardKey={cardKey + ':reference:' + index} nodeId={node.id} label="reference" remove={() => ({ removeCard: ['references', index] })}
            fields={[{ label: 'Reference title', title: true, value: reference.title, path: ['references', index, 'title'] },
              { label: 'Context', value: reference.context ?? '', optional: true, path: ['references', index, 'context'] }]}
            copyText={[reference.title, reference.url, reference.context].filter(Boolean).join('\n')}
            read={actions => <div className="statement-line"><div className="statement-text">{reference.context && <Markdown text={reference.context}/>}</div>{actions}</div>} />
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
              <EditableCard cardKey={cardKey + ':impact:' + index} nodeId={node.id} label="impact" remove={() => ({ removeCard: ['impacts', index] })}
                fields={([{ label: 'Relationship', key: 'relationship' }, { label: 'Potential consequence', key: 'consequence' },
                  { label: 'Why', key: 'reason' }, { label: 'Evidence', key: 'evidence', optional: true },
                  { label: 'How to verify', key: 'verification', optional: true }] as const).map(field => ({
                  label: field.label, value: impact[field.key] ?? '', path: ['impacts', index, field.key], optional: 'optional' in field,
                }))}
                copyText={[impact.relationship, impact.consequence, impact.reason, impact.evidence, impact.verification].filter(Boolean).join('\n\n')}
                read={actions => <><div className="statement-line"><dl className="impact-details">
                  <div><dt>Relationship</dt><dd><Markdown text={impact.relationship}/></dd></div>
                  <div><dt>Potential consequence</dt><dd><Markdown text={impact.consequence}/></dd></div>
                  <div><dt>Why</dt><dd><Markdown text={impact.reason}/></dd></div>
                  <div><dt>AI assessment</dt><dd>{impact.status ?? 'Unspecified'}</dd></div>
                  {impact.evidence && <div><dt>Evidence</dt><dd><Markdown text={impact.evidence}/></dd></div>}
                  {impact.verification && <div><dt>How to verify</dt><dd><Markdown text={impact.verification}/></dd></div>}
                </dl>{actions}</div></>} />
            </details>
          ))}
        </section>
      )}

      {node.content?.map((block, index) => <BlockDetails key={index + ':' + block.type} block={block} nodeId={node.id} cardKey={cardKey + ':block:' + index}
        fields={[{ label: 'Title', title: true, value: block.title ?? '', path: ['content', index, 'title'], optional: true },
          { label: 'Content', value: block.text, path: ['content', index, 'text'], literal: block.type.toLowerCase() === 'code' }]}
        remove={() => ({ removeCard: ['content', index] })}
        action={block.type === 'action' ? { disabled: actionDisabled, onStatus: status => onActionStatus(index, status), onRefresh } : undefined} />)}
      <div className="inline-add-actions">
        <button className="button button-quiet" type="button" disabled={session.disabled} onClick={() => void session.start(cardKey + ':new:note')}>+ Statement</button>
        <button className="button button-quiet" type="button" disabled={session.disabled} onClick={() => void session.start(cardKey + ':new:action')}>+ Action</button>
        {node.kind === 'influencing' && !node.executionScenarios?.length && <button className="button button-quiet" type="button"
          disabled={session.disabled} onClick={() => void session.start(cardKey + ':new:scenarios')}>+ Execution scenarios</button>}
      </div>
      {(['note','action'] as const).map(type => <EditableCard key={type} cardKey={cardKey + ':new:' + type} nodeId={node.id}
        label={'new ' + type} newCard copyText="" read={() => null}
        fields={[{ label: 'Type', value: type, title: true }, { label: 'Title', value: '', title: true, optional: true }, { label: 'Content', value: '' }]}
        changes={values => ({ blocks: [...blockChanges(), { type: values[0], title: values[1], text: values[2] }] })} />)}
      {node.kind === 'influencing' && <EditableCard cardKey={cardKey + ':new:scenarios'} nodeId={node.id} label="new execution scenarios"
        newCard copyText="" read={() => null} fields={[{ label: 'Execution scenarios (one per line)', value: '' }]}
        changes={values => ({ executionScenarios: values[0].split('\n').filter(line => line.trim()) })} />}
      {report.relationships.filter(link => link.kind === 'implementation'
        && (link.source === node.id || link.target === node.id)).map(link => {
          const outgoing = link.source === node.id;
          const related = outgoing ? link.target : link.source;
          return (
            <div key={JSON.stringify([link.source, link.target])}>
              <button className="button button-quiet" type="button" onClick={() => onSelect(related)}>
                {outgoing ? 'Implementation' : 'Related from'} · {titleFor(related)}
              </button>
              {relationship(link)}
            </div>
          );
        })}
    </div>
  );
}
