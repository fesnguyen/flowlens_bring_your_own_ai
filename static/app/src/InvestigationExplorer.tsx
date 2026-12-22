import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Download, Network, Pencil, Target } from 'lucide-react';
import type { Investigation, InvestigationNode } from '../../../shared/inspection';
import type { InvestigationSummary, SavedInvestigation } from '../../../shared/workspace';
import { CardEditor, type SaveCard } from './CardEditor';
import { CardContent } from './CardContent';
import { Markdown } from './Markdown';
import { CopyStatement, ProseStatement } from './Statement';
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

function Summary({ report }: { report: Investigation }) {
  const { summary, repository, revision } = report.investigation;
  return (
    <div className="investigation-summary">
      <ProseStatement text={summary} />
      {(repository || revision) && <p className="report-origin">
        {repository && <code>{repository}</code>}{repository && revision && ' / '}{revision && <code>{revision}</code>}
      </p>}
      {report.diagnostics?.map((diagnostic, index) => (
        <section className="statement-block" key={index}>
          <p className="statement-label">Diagnostic</p>
          {diagnostic.status && <p>AI assessment: {diagnostic.status}</p>}
          <ProseStatement text={diagnostic.summary} />
          {diagnostic.evidence && <ProseStatement text={diagnostic.evidence} />}
          {diagnostic.nodeIds?.map(id => <p key={id}>{report.nodes.find(node => node.id === id)?.title}</p>)}
        </section>
      ))}
      {!!report.remainingQuestions?.length && <details className="node-content-block">
        <summary>Remaining questions</summary>
        <ul>{report.remainingQuestions.map((question, index) => <li key={index}><ProseStatement text={question} /></li>)}</ul>
      </details>}
    </div>
  );
}

export function InvestigationExplorer({ saved, strategies, history, attribution, disabled, expansion, navigation, onNavigationHandled, onDirty, onSave, onRefresh, onExport }: {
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
  onExport: () => void;
  onRefresh: () => Promise<SavedInvestigation | undefined>;
}) {
  const { report } = saved;
  const sections = useMemo(() => explorerSections(report), [report]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [expandDefault, setExpandDefault] = useState<boolean>();
  const [activeImpact, setActiveImpact] = useState<string>();
  const [focus, setFocus] = useState<{ key: string }>();
  const anchors = useRef(new Map<string, HTMLElement>());
  const [editing, setEditing] = useState<string>();
  const dirty = useRef(false);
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
    const editingThis = editing === key;
    const actions = node.content?.filter(block => block.type === 'action') ?? [];
    const resolved = actions.filter(block => block.actionStatus === 'done' || block.actionStatus === 'rejected').length;

    return (
      <article key={node.id} className={'node-card card-' + node.kind + (editingThis ? ' card-editing' : '')} tabIndex={-1}
        ref={element => {
          if (element) anchors.current.set(key, element);
          else anchors.current.delete(key);
        }}>
        {editingThis ? <>
          <div className="node-card-header editing-header">
            <Pencil size={16} aria-hidden="true" /><strong>Edit card</strong>
            <span className="editing-category">{node.kind}</span>
          </div>
          <CardEditor saved={saved} node={node} disabled={disabled}
            onRefresh={onRefresh} onSave={onSave}
            onDirty={value => { dirty.current = value; onDirty(value); }} onClose={() => {
              dirty.current = false;
              onDirty(false);
              setEditing(undefined);
              setFocus({ key });
            }} />
        </> : <>
          <div className="node-card-header">
            <Toggle name={'Details for ' + node.title} open={bodyOpen} onToggle={() => {
              if (!bodyOpen) setActiveImpact(node.id);
              toggle(bodyKey);
            }}>
              <strong><Markdown text={node.title} inline /></strong>
            </Toggle>
            {!!actions.length && <span className="action-count" title="Done or rejected actions">{resolved}/{actions.length} resolved</span>}
            {impacted.has(node.id) && <span className="impact-label">Potential impact</span>}
            <div className="card-header-actions">
              <CopyStatement text={nodeToMarkdown(report, node)} label={'Copy card: ' + node.title} />
              <button className="button button-quiet icon-button edit-card" type="button" disabled={disabled}
                aria-label={'Edit ' + node.title} onClick={() => {
                  if (dirty.current && !window.confirm('Discard unsaved card changes?')) return;
                  dirty.current = false;
                  onDirty(false);
                  setExpanded(current => ({ ...current, [bodyKey]: true }));
                  setEditing(key);
                }} title={'Edit ' + node.title}><Pencil size={15} aria-hidden="true" /></button>
            </div>
          </div>
          <p className="card-description">{node.subheader ? <Markdown text={node.subheader} inline /> : <span className="description-missing">No description provided.</span>}</p>
          <div hidden={!bodyOpen} className="node-card-body">
            {bodyOpen && <CardContent node={node} report={report} actionDisabled={disabled || Boolean(editing)}
              onActionStatus={(index, status) => onSave({ id: saved.id, nodeId: node.id, revision: saved.revision,
                changes: { actionProgress: { index, status } } })} onRefresh={onRefresh} onSelect={id => {
                setActiveImpact(node.id);
                navigate(id, primary);
              }} />}
          </div>
        </>}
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
      <header className="investigation-header">
        <div className="report-title-row">
          <h2><Toggle open={reportOpen} onToggle={() => toggle('report', true)}>{report.investigation.name}</Toggle></h2>
          <button type="button" className="button button-quiet report-export-button" disabled={disabled}
            title="Download the latest saved report as Markdown" onClick={onExport}>
            <Download size={16} aria-hidden="true" /> Export report
          </button>
        </div>
        <div className="report-attribution">
          <StrategyLabel id={attribution.strategyId ?? attribution.method ?? saved.report.strategyId} strategies={strategies}
            history={history} name={attribution.strategyName ?? saved.strategyName} showMissing />
        </div>
      </header>
      <div className="investigation-body" hidden={!reportOpen}>
        <Summary report={report} />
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
