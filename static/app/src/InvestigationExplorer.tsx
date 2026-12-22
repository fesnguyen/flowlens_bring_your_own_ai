import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Copy, Network, Target } from 'lucide-react';
import type { Investigation, InvestigationNode } from '../../../shared/inspection';
import type { InvestigationSummary, SavedInvestigation } from '../../../shared/workspace';
import { EditableCard, CardEditSession, useCardSession, type SaveCard } from './EditableCard';
import { CardContent } from './CardContent';
import { Markdown } from './Markdown';
import { ProseStatement } from './Statement';
import { StrategyLabel } from './StrategyControls';
import type { PromptStrategy } from '../../../shared/strategy';
import { nodeToMarkdown } from './inspection/report_markdown';
import { explorerSections, impactTargets } from './inspection/flow_collection';

type Group = 'influencing' | 'knowledge';
export type DiagramNavigation = { reportId: string; primaryId: string; nodeId: string };

function occurrence(primary: string, node: string) {
  return JSON.stringify([primary, node]);
}

function groupKey(primary: string, kind: Group) {
  return occurrence(primary, kind) + ':group';
}

function Toggle({ name, open, onToggle, children }: {
  name?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <button type="button" className="explorer-toggle" aria-label={name} aria-expanded={open} onClick={onToggle}>
      <Icon size={16} aria-hidden="true" />{children}
    </button>
  );
}

function SummaryDetails({ report }: { report: Investigation }) {
  if (!report.diagnostics?.length && !report.remainingQuestions?.length) return null;
  return <div className="investigation-summary summary-details">
    {report.diagnostics?.map((diagnostic, index) => <section className="statement-block" key={index}>
      <EditableCard cardKey={'diagnostic:' + index} nodeId={null} label={'diagnostic ' + (index + 1)}
        remove={() => ({ removeCard: ['diagnostics', index] })} empty={values => !values[0].trim()}
        copyText={[diagnostic.summary, diagnostic.evidence].filter(Boolean).join('\n\n')}
        fields={[
          { label: 'Diagnostic', value: diagnostic.summary, path: ['diagnostics', index, 'summary'] },
          { label: 'Evidence', value: diagnostic.evidence ?? '', optional: true, path: ['diagnostics', index, 'evidence'] },
        ]}
        read={actions => <><div className="statement-line"><div className="statement-text">
          <p className="statement-label">Diagnostic</p>
          {diagnostic.status && <p>AI assessment: {diagnostic.status}</p>}
          <Markdown text={diagnostic.summary}/>
          {diagnostic.evidence && <Markdown text={diagnostic.evidence}/>}
          {diagnostic.nodeIds?.map(id => <p key={id}>{report.nodes.find(node => node.id === id)?.title}</p>)}
        </div>{actions}</div></>} />
    </section>)}
    {!!report.remainingQuestions?.length && <details className="node-content-block">
      <summary>Remaining questions</summary>
      <ul>{report.remainingQuestions.map((question, index) => <li key={index}>
        <EditableCard cardKey={'question:' + index} nodeId={null} label={'question ' + (index + 1)} copyText={question} remove={() => ({ removeCard: ['remainingQuestions', index] })}
          fields={[{ label: 'Question', value: question, path: ['remainingQuestions', index] }]}
          read={actions => <div className="statement-line"><Markdown text={question}/>{actions}</div>} />
      </li>)}</ul>
    </details>}
  </div>;
}

type ExplorerProps = {
  saved: SavedInvestigation;
  strategies: PromptStrategy[];
  history: PromptStrategy[];
  attribution: InvestigationSummary;
  disabled: boolean;
  expansion?: { open: boolean };
  navigation?: DiagramNavigation;
  onNavigationHandled: () => void;
  onDirty: (dirty: boolean) => void;
  onSave: SaveCard;
  onCopyReport: () => void;
  onRefresh: () => Promise<SavedInvestigation | undefined>;
};
export function InvestigationExplorer(props: ExplorerProps) {
  return <CardEditSession saved={props.saved} disabled={props.disabled} onDirty={props.onDirty} onSave={props.onSave} onRefresh={props.onRefresh}>
    <Explorer {...props}/>
  </CardEditSession>;
}
function Explorer({ saved, strategies, history, attribution, disabled, expansion, navigation, onNavigationHandled, onSave, onRefresh, onCopyReport }: ExplorerProps) {
  const { report } = saved;
  const sections = useMemo(() => explorerSections(report), [report]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [expandDefault, setExpandDefault] = useState<boolean>();
  const [activeImpact, setActiveImpact] = useState<string>();
  const [focus, setFocus] = useState<{ key: string }>();
  const anchors = useRef(new Map<string, HTMLElement>());
  const session = useCardSession();
  const impacted = useMemo(() => impactTargets(report, activeImpact), [report, activeImpact]);

  function open(key: string, initial = false) {
    return expanded[key] ?? expandDefault ?? initial;
  }

  function toggle(key: string, initial = false) {
    setExpanded(current => ({ ...current, [key]: !open(key, initial) }));
  }

  const previousExpansion = useRef(expansion);
  useEffect(() => {
    if (!expansion || previousExpansion.current === expansion) return;
    previousExpansion.current = expansion;
    setExpanded({});
    setExpandDefault(expansion.open);
  }, [expansion]);

  const navigate = useCallback((nodeId: string, from: string) => {
    const contains = (section: typeof sections[number]) =>
      section.primary.id === nodeId || section.influencing.some(node => node.id === nodeId)
        || section.knowledge.some(node => node.id === nodeId);
    const section = sections.find(item => item.primary.id === from && contains(item)) ?? sections.find(contains);
    if (!section) return;
    const primary = section.primary.id;
    const key = occurrence(primary, nodeId);
    const group = section.influencing.some(node => node.id === nodeId) ? 'influencing' : 'knowledge';
    setExpanded(current => ({
      ...current, report: true, [occurrence(primary, primary)]: true,
      ...(nodeId !== primary && { [groupKey(primary, group)]: true }),
      [key + ':body']: true,
    }));
    setFocus({ key });
  }, [sections]);

  const previousNavigation = useRef<DiagramNavigation>();
  useEffect(() => {
    if (!navigation || navigation.reportId !== saved.id || navigation === previousNavigation.current) return;
    previousNavigation.current = navigation;
    navigate(navigation.nodeId, navigation.primaryId);
    onNavigationHandled();
  }, [navigation, saved.id, navigate, onNavigationHandled]);

  useEffect(() => {
    if (!focus) return;
    const anchor = anchors.current.get(focus.key);
    anchor?.focus({ preventScroll: true });
    anchor?.scrollIntoView({ block: 'nearest' });
  }, [focus]);

  function card(node: InvestigationNode, primary: string, isPrimary = false) {
    const key = occurrence(primary, node.id);
    const bodyKey = key + ':body';
    const bodyOpen = open(bodyKey);
    const editingThis = session.active === key;
    const checklist = node.content?.filter(block => block.type === 'action') ?? [];
    const resolved = checklist.filter(block => block.actionStatus === 'done' || block.actionStatus === 'rejected').length;

    return (
      <article key={node.id} className={'node-card card-' + node.kind + (editingThis ? ' card-editing' : '')} tabIndex={-1}
        ref={element => {
          if (element) anchors.current.set(key, element);
          else anchors.current.delete(key);
        }}>
        <EditableCard cardKey={key} nodeId={node.id} label={node.title}
          copyText={nodeToMarkdown(report, node)}
          fields={[
            { label: 'Title', value: node.title, path: ['title'], title: true },
            { label: 'Description', value: node.subheader ?? '', path: ['subheader'], optional: true },
            ...(node.kind === 'primary' ? [
              ...(!node.expectedBehavior ? [{ label: 'Expected behavior', value: '', path: ['expectedBehavior'], optional: true }] : []),
              ...(!node.observedBehavior ? [{ label: 'Observed behavior', value: '', path: ['observedBehavior'], optional: true }] : []),
            ] : node.kind === 'influencing' && !node.responsibility ? [{ label: 'Responsibility', value: '', path: ['responsibility'], optional: true }] : []),
          ]}
          onStart={() => setExpanded(current => ({ ...current, [bodyKey]: true }))}
          read={actions => <>
            <div className="node-card-header">
              <Toggle name={'Details for ' + node.title} open={bodyOpen} onToggle={() => {
                if (!bodyOpen) setActiveImpact(node.id);
                toggle(bodyKey);
              }}><strong><Markdown text={node.title} inline /></strong></Toggle>
              {!!checklist.length && <span className="action-count" title="Done or rejected actions">{resolved}/{checklist.length} resolved</span>}
              {impacted.has(node.id) && <span className="impact-label">Potential impact</span>}
              {actions}
            </div>
            <p className="card-description">{node.subheader ? <Markdown text={node.subheader} inline /> : <span className="description-missing">No description provided.</span>}</p>
          </>}
          edit={(fields, footer) => <><div className="node-card-header">{fields[0]}</div>
            <div className="inline-description">{fields.slice(1)}</div>{footer}</>} />
        <div hidden={!bodyOpen} className="node-card-body">
          {(bodyOpen || session.active?.startsWith(key + ':')) && <CardContent node={node} report={report} cardKey={key} actionDisabled={disabled || Boolean(session.active)}
            onActionStatus={(index, status) => onSave({ id: saved.id, nodeId: node.id, revision: saved.revision,
              changes: { actionProgress: { index, status } } })} onRefresh={onRefresh} onSelect={id => {
              setActiveImpact(node.id);
              navigate(id, primary);
            }} />}
        </div>
        {isPrimary && <span className="sr-only">Investigation target</span>}
      </article>
    );
  }

  function group(primary: string, kind: Group, nodes: InvestigationNode[]) {
    if (!nodes.length) return null;
    const key = groupKey(primary, kind);
    const groupOpen = open(key);
    return (
      <section className={'node-group group-' + kind}>
        <Toggle open={groupOpen} onToggle={() => toggle(key)}>
          {kind === 'influencing' ? <Network className="category-icon" size={16} aria-hidden="true" /> : <BookOpen className="category-icon" size={16} aria-hidden="true" />}
          <strong>{kind === 'influencing' ? 'Influencing Nodes' : 'Knowledge Nodes'}</strong>
          <span className="group-count" aria-label={nodes.length + ' nodes'}>{nodes.length}</span>
        </Toggle>
        <div className="group-cards" hidden={!groupOpen}>{nodes.map(node => card(node, primary))}</div>
      </section>
    );
  }

  const reportOpen = open('report', true);
  return (
    <section className="investigation" data-report-id={saved.id} tabIndex={-1}>
      <div className="report-copy-actions">
        <button type="button" className="button button-quiet report-copy-button" disabled={disabled}
          title="Copy the latest saved report as Markdown" onClick={onCopyReport}><Copy size={16} aria-hidden="true"/> Copy Markdown report</button>
      </div>
      <EditableCard cardKey="overview" nodeId={null} label="report overview" copyText={'# ' + report.investigation.name + '\n\n' + report.investigation.summary}
        fields={[
          { label: 'Report title', title: true, value: report.investigation.name, path: ['investigation', 'name'] },
          { label: 'Summary', value: report.investigation.summary, path: ['investigation', 'summary'] },
        ]}
        onStart={() => setExpanded(current => ({ ...current, report: true }))}
        read={actions => <>
          <header className="investigation-header">
            <div className="report-title-row">
              <h2><Toggle open={reportOpen} onToggle={() => toggle('report', true)}>{report.investigation.name}</Toggle></h2>
              {actions}

            </div>
            <div className="report-attribution">
              <StrategyLabel id={attribution.strategyId ?? attribution.method ?? saved.report.strategyId} strategies={strategies}
                history={history} name={attribution.strategyName ?? saved.strategyName} showMissing />
            </div>
          </header>
          <div className="investigation-summary overview-summary" hidden={!reportOpen}>
            <ProseStatement text={report.investigation.summary}/>
            {(report.investigation.repository || report.investigation.revision) && <p className="report-origin">
              {report.investigation.repository && <code>{report.investigation.repository}</code>}
              {report.investigation.repository && report.investigation.revision && ' / '}
              {report.investigation.revision && <code>{report.investigation.revision}</code>}
            </p>}
          </div>
        </>}
        edit={(fields, footer) => <><div className="report-title-row">{fields[0]}</div>
          <div className="investigation-summary overview-summary">{fields[1]}{footer}</div></>} />
      <div className="investigation-body" hidden={!reportOpen}>
        <SummaryDetails report={report}/>
        {sections.map(({ primary, influencing, knowledge }) => {
          const key = occurrence(primary.id, primary.id);
          const sectionOpen = open(key, true);
          return (
            <section key={primary.id} className="primary-section">
              <div className="primary-heading">
                <Toggle name={'Target section for ' + primary.title} open={sectionOpen} onToggle={() => toggle(key, true)}>
                  <Target className="category-icon" size={16} aria-hidden="true" />
                  <strong>Primary Nodes{sections.length > 1 ? ' · ' + primary.title : ''}</strong>
                  <span className="group-count" aria-label="1 node">1</span>
                </Toggle>
              </div>
              <div className="primary-body">
                <div className="primary-cards" hidden={!sectionOpen}>{card(primary, primary.id, true)}</div>
                {group(primary.id, 'influencing', influencing)}
                {group(primary.id, 'knowledge', knowledge)}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
