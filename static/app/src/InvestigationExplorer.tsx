import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReviewControls, ReviewProgress, ReviewSyncIndicator } from './Review';
import type { ReviewSyncState } from './review_sync';
import { overviewTargetId, nodeTargetId, blockTargetId, reviewTargets, type ReviewTarget } from '../../../shared/review';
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
  onReview: (update: import('../../../shared/review').ReviewUpdate) => boolean;
  reviewPending: boolean;
  reviewSync?: ReviewSyncState;
  onRetryReviews: () => void;
  onDiscardReviews: () => void;
  onCopyReport: () => void;
  onRefinePrompt: () => void;
  onRefineImport: (file: File) => void;
  onCopyHistory: (revision: string) => void;
  refinementDisabled: boolean;
  onRefresh: () => Promise<SavedInvestigation | undefined>;
};
export function InvestigationExplorer(props: ExplorerProps) {
  return <CardEditSession saved={props.saved} disabled={props.disabled || props.reviewPending} onDirty={props.onDirty} onSave={props.onSave} onRefresh={props.onRefresh}>
    <Explorer {...props}/>
  </CardEditSession>;
}
function Explorer({ saved, strategies, history, attribution, disabled, expansion, navigation, onNavigationHandled, onReview, reviewPending, reviewSync, onRetryReviews, onDiscardReviews, onCopyReport, onRefinePrompt, onRefineImport, onCopyHistory, refinementDisabled }: ExplorerProps) {
  const { report } = saved;
  const targets = useMemo(() => reviewTargets(report), [report]);
  const assessments = saved.assessments ?? [];
  const revisionInput = useRef<HTMLInputElement>(null);
  const [reviewFocus, setReviewFocus] = useState<string>();
  const reportRoot = useRef<HTMLElement>(null);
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

  function navigateReview(target: ReviewTarget) {
    if (target.nodeId) {
      const section = sections.find(s => s.primary.id === target.nodeId || s.influencing.some(n => n.id === target.nodeId) || s.knowledge.some(n => n.id === target.nodeId));
      if (section) navigate(target.nodeId, section.primary.id);
    } else setExpanded(current => ({ ...current, report: true }));
    setReviewFocus(target.id);
  }
  useEffect(() => {
    if (!reviewFocus) return;
    const target = [...(reportRoot.current?.querySelectorAll<HTMLElement>('[data-review-target]') ?? [])].find(e => e.dataset.reviewTarget === reviewFocus && e.getClientRects().length);
    if (target) { target.focus({ preventScroll: true }); target.scrollIntoView({ block: 'nearest' }); }
    setReviewFocus(undefined);
  }, [reviewFocus, expanded]);

  const renderReview = (targetId: string) => <ReviewControls key={targetId + JSON.stringify(targets.find(t => t.id === targetId)?.value)} targetId={targetId} assessment={assessments.find(a => a.targetId === targetId)}
    disabled={disabled || Boolean(session.active)} onApply={onReview}
    sync={reviewSync?.targetIds.includes(targetId) ? reviewSync : undefined} onRetry={onRetryReviews} onDiscard={onDiscardReviews}/>;

  function card(node: InvestigationNode, primary: string, isPrimary = false) {
    const key = occurrence(primary, node.id);
    const bodyKey = key + ':body';
    const bodyOpen = open(bodyKey);
    const editingThis = session.active === key;
    const nodeTargets = targets.filter(t => t.nodeId === node.id);
    const reviewed = nodeTargets.filter(t => assessments.some(a => a.targetId === t.id)).length;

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
            <div className="node-card-header reviewable-card-header">
              <div className="node-header-title">
                <Toggle name={'Details for ' + node.title} open={bodyOpen} onToggle={() => {
                  if (!bodyOpen) setActiveImpact(node.id);
                  toggle(bodyKey);
                }}><strong><Markdown text={node.title} inline /></strong></Toggle>
                <div className="node-header-meta">
                  <span className="review-node-count" title="Reviewed sections">{reviewed}/{nodeTargets.length} reviewed</span>
                  {impacted.has(node.id) && <span className="impact-label">Potential impact</span>}
                </div>
              </div>
              <div className="review-header-actions">{actions}{renderReview(nodeTargetId(node.id))}</div>
            </div>
            <p className="card-description">{node.subheader ? <Markdown text={node.subheader} inline /> : <span className="description-missing">No description provided.</span>}</p>
          </>}
          edit={(fields, footer) => <><div className="node-card-header">{fields[0]}</div>
            <div className="inline-description">{fields.slice(1)}</div>{footer}</>} />
        <div hidden={!bodyOpen} className="node-card-body">
          {(bodyOpen || session.active?.startsWith(key + ':')) && <CardContent node={node} report={report} cardKey={key} renderReview={id => renderReview(blockTargetId(id))} onSelect={id => {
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
    <section className="investigation" ref={reportRoot} data-report-id={saved.id} tabIndex={-1}>
      <div className="report-copy-actions">
        <button type="button" className="button button-quiet report-copy-button" disabled={disabled || reviewPending}
          title="Copy the latest saved report as Markdown" onClick={onCopyReport}><Copy size={16} aria-hidden="true"/> Copy Markdown report</button>
        <button type="button" className="button button-quiet" disabled={disabled || reviewPending || refinementDisabled || Boolean(session.active)} onClick={onRefinePrompt}>Copy Refinement Prompt</button>
        <button type="button" className="button button-quiet" disabled={disabled || reviewPending || Boolean(session.active)} onClick={() => revisionInput.current?.click()}>Import Revision</button>
        <input ref={revisionInput} type="file" accept=".json,application/json" hidden onChange={e => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (file) onRefineImport(file); }}/>
        {!!saved.history?.length && <details><summary>History ({saved.history.length})</summary>
          {saved.history.map((entry, index) => <button key={entry.id} className="button button-quiet" disabled={disabled} onClick={() => onCopyHistory(entry.id)}>Copy revision {index + 1} · {new Date(entry.archivedAt).toLocaleString()}</button>)}
        </details>}
        <ReviewSyncIndicator state={reviewSync?.status === 'error' ? reviewSync : undefined} onRetry={onRetryReviews} onDiscard={onDiscardReviews} label="Report review sync"/>
      </div>
      <EditableCard cardKey="overview" nodeId={null} label="report overview" copyText={'# ' + report.investigation.name + '\n\n' + report.investigation.summary}
        fields={[
          { label: 'Report title', title: true, value: report.investigation.name, path: ['investigation', 'name'] },
          { label: 'Summary', value: report.investigation.summary, path: ['investigation', 'summary'] },
        ]}
        onStart={() => setExpanded(current => ({ ...current, report: true }))}
        read={actions => <>
          <header className="investigation-header">
            <div className="report-title-row reviewable-card-header">
              <h2><Toggle open={reportOpen} onToggle={() => toggle('report', true)}>{report.investigation.name}</Toggle></h2>
              <div className="review-header-actions">{actions}{renderReview(overviewTargetId)}</div>
            </div>
            <div className="report-attribution">
              <StrategyLabel id={attribution.strategyId ?? attribution.method ?? saved.report.strategyId} strategies={strategies}
                history={history} name={attribution.strategyName ?? saved.strategyName} showMissing />
            </div>
          </header>
          <ReviewProgress targets={targets} assessments={assessments} onNavigate={navigateReview}/>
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
          <ReviewProgress targets={targets} assessments={assessments} onNavigate={navigateReview}/>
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
