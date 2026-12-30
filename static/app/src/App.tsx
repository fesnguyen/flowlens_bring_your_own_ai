import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, Check, ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Copy, FoldVertical, UnfoldVertical, GitBranch, GitFork, LoaderCircle, MoreHorizontal, Moon, Network, Paperclip, Settings2, Sun, Trash2, Upload, X,
} from 'lucide-react';
import { defaultResearchMethod } from '../../../shared/research_methods';
import { activePresetStrategies, presetStrategies, type PromptStrategy } from '../../../shared/strategy';
import { availableInvestigationName, type InvestigationSummary } from '../../../shared/workspace';
import type { Investigation } from '../../../shared/inspection';
import { InvestigationExplorer, type DiagramNavigation } from './InvestigationExplorer';
import { ReferenceDiagramPanel } from './ReferenceDiagram';
import { importDate, StrategyBuilderPanel, StrategyLabel, StrategyLibraryPanel, StrategyPicker } from './StrategyControls';
import { defaultReportDetail, reportDetailLevels, type ReportDetail } from './inspection/context/report_detail';
import { useInspectionActions, type InspectionAction } from './useInspectionActions';
import { useWorkspace } from './useWorkspace';
import { useTheme } from './useTheme';
import { Popover } from './Popover';
import type { ReviewSyncState } from './review_sync';
import { discardWarning, useConfirmation } from './Confirmation';

const inspectionActions = [
  { action: 'copy', label: 'Copy Investigation Prompt', compact: 'Copy Prompt', busy: 'Copying…', icon: Copy },
  { action: 'export', label: 'Export prompt with attachments', compact: 'Export prompt with attachments', busy: 'Exporting…', icon: Paperclip },
] as const;

function InvestigationRow({ flow, strategies, history, checked, disabled, onToggle, onRemove, onCopyReport, sync, onRetryReviews, onDiscardReviews }: {
  flow: InvestigationSummary;
  strategies: PromptStrategy[];
  history: PromptStrategy[];
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
  onRemove: () => void;
  onCopyReport: () => void;
  sync?: ReviewSyncState;
  onRetryReviews: () => void;
  onDiscardReviews: () => void;
}) {
  const date = flow.importedAt && Number.isFinite(Date.parse(flow.importedAt))
    ? importDate.format(new Date(flow.importedAt))
    : 'Unknown import date';

  return (
    <li className="investigation-row">
      <label className="investigation-choice" title={flow.name + ' · ' + date}>
        <input type="checkbox" checked={checked} onChange={onToggle} disabled={disabled} />
        <span className="investigation-label">
          <strong>{flow.name}</strong>
          <StrategyLabel id={flow.strategyId ?? flow.method} strategies={strategies} history={history} name={flow.strategyName} showMissing />
          <small>{date}</small>
        </span>
      </label>
      <Popover label={'Actions for ' + flow.name} disabled={disabled} className="row-actions" trigger={sync?.status === 'error' ? <AlertCircle size={16} className="review-error-icon" aria-hidden="true"/> : <MoreHorizontal size={16} aria-hidden="true" />} >
        {close => <>
          {sync?.status === 'error' && <>
            <p className="review-row-error">{sync.message}</p>
            <button type="button" className="menu-action" onClick={() => { close(); onRetryReviews(); }}>Retry pending reviews</button>
            <button type="button" className="menu-action menu-danger" onClick={() => { close(); onDiscardReviews(); }}>Discard pending reviews</button>
          </>}
          <button className="menu-action" type="button" onClick={() => { close(); onCopyReport(); }}>
            <Copy size={16} aria-hidden="true" /> Copy Markdown report
          </button>
          <button className="menu-action menu-danger" type="button" onClick={() => { close(); onRemove(); }}>
            <Trash2 size={16} aria-hidden="true" /> Remove
          </button>
        </>}
      </Popover>
    </li>
  );
}

function LoadingState({ message }: { message: string }) {
  return <div className="panel-state loading-state" role="status"><LoaderCircle size={18} aria-hidden="true" />{message}</div>;
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="panel-state" role="alert">
      <AlertCircle size={21} aria-hidden="true" />
      <p>{message}</p>
      <button className="button" type="button" onClick={onRetry}>Try again</button>
    </div>
  );
}

/** Coordinate Jira workspace requests, report selection and inspection actions. */
export default function App() {
  const preview = window.self === window.top;
  const workspace = useWorkspace(preview);
  const appearance = useTheme(preview);
  const { loading, listError, issueKey, details, selected, flows, library, mutation, reviewSync } = workspace;
  const { busy, feedback, run, dismissFeedback } = useInspectionActions();
  const [reportDetail, setReportDetail] = useState<ReportDetail>(defaultReportDetail);
  const [strategyId, setStrategyId] = useState<string>(defaultResearchMethod);
  const [minimized, setMinimized] = useState(false);
  const [compactTarget, setCompactTarget] = useState<string>();
  const [showLibrary, setShowLibrary] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ fileName: string; report: Investigation; name: string }>();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showDiagrams, setShowDiagrams] = useState(false);
  const [diagramNavigation, setDiagramNavigation] = useState<DiagramNavigation>();
  const diagramTrigger = useRef<HTMLButtonElement>(null);
  const [expansion, setExpansion] = useState<{ open: boolean }>();
  const dirtyReports = useRef(new Set<string>());
  const importInput = useRef<HTMLInputElement>(null);
  const promptField = useRef<HTMLTextAreaElement>(null);
  const actionTrigger = useRef<HTMLElement>();

  const customStrategies = library?.strategies ?? [];
  const removedStrategies = library?.removedStrategies ?? [];
  const availableStrategies = [...activePresetStrategies, ...customStrategies];
  const historicalStrategies = [...presetStrategies, ...customStrategies, ...removedStrategies];
  const strategy = availableStrategies.find(item => item.id === strategyId) ?? activePresetStrategies[0]!;
  const canInspect = Boolean(!preview && issueKey && !loading && !busy);
  useEffect(() => {
    if (library && strategy.id !== strategyId) {
      setStrategyId(defaultResearchMethod);
    }
  }, [library, strategy.id, strategyId]);
  const canImport = Boolean(issueKey && !loading && !mutation && !pendingImport);

  useEffect(() => {
    if (feedback?.prompt && !showBuilder) {
      promptField.current?.focus();
      promptField.current?.select();
    }
  }, [feedback?.prompt, showBuilder]);

  useEffect(() => {
    if (minimized || !compactTarget) return;
    const target = [...document.querySelectorAll<HTMLElement>('[data-report-id]')]
      .find(element => element.dataset.reportId === compactTarget);
    if (!target) {
      if (details[compactTarget]?.error || !selected.includes(compactTarget)) setCompactTarget(undefined);
      return;
    }
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest' });
    setCompactTarget(undefined);
  }, [compactTarget, details, minimized, selected]);

  useEffect(() => {
    if (!selected.length) setShowDiagrams(false);
  }, [selected.length]);

  useEffect(() => {
    const confirmLeave = (event: BeforeUnloadEvent) => {
      if (!dirtyReports.current.size) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', confirmLeave);
    return () => window.removeEventListener('beforeunload', confirmLeave);
  }, []);

  const ask = useConfirmation();
  async function discardPendingReviews(id: string) {
    if (await ask({ title: 'Discard unsynchronized reviews?', message: 'These local review changes will be lost. The saved investigation will be reloaded.', confirmLabel: 'Discard' })) void workspace.discardReviews(id);
  }
  async function confirmDiscard(id?: string) {
    const dirty = id === undefined ? dirtyReports.current.size : dirtyReports.current.has(id);
    return !dirty || await ask(discardWarning);
  }

  function prepare(action: InspectionAction, button: HTMLElement) {
    actionTrigger.current = button;
    void run(action, strategy, reportDetail);
  }

  const activeNotice = workspace.notice;
  return (
    <main className={'flowlens' + (minimized ? ' flowlens-minimized' : '')}>
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark"><GitFork size={19} aria-hidden="true" /></span>
          <h1>FlowLens</h1>
          {issueKey && <span className="issue-key">{issueKey}</span>}
          {preview && <span className="sample-label">Preview</span>}
        </div>
        <div className="header-actions" aria-label="Investigation actions">
          <div className="prompt-actions">
            <StrategyPicker strategies={availableStrategies} value={strategy.id} disabled={Boolean(busy)} onChange={setStrategyId} />
            <select className="report-detail-picker" aria-label="Report detail" title="Report detail — controls report verbosity, not research depth" value={reportDetail} disabled={Boolean(busy)} onChange={event => setReportDetail(event.currentTarget.value as ReportDetail)}>
              {reportDetailLevels.map(level => <option key={level} value={level}>{level[0]!.toUpperCase() + level.slice(1)}</option>)}
            </select>
          {inspectionActions.map(({ action, label, compact, busy: busyLabel, icon: Icon }) => (
            <button key={action} type="button" className="button button-quiet secondary-action" aria-label={label} title={label}
              disabled={!canInspect} onClick={event => prepare(action, event.currentTarget)}>
              <Icon size={16} aria-hidden="true" />
              <span className="action-label">{busy === action ? busyLabel : compact}</span>
            </button>
          ))}
          </div>
          <button type="button" className="button button-primary import-action" disabled={!canImport} onClick={() => importInput.current?.click()}>
            <Upload size={16} aria-hidden="true" /> {mutation === 'import' ? 'Saving…' : 'Import Report'}
          </button>
          <button type="button" className="button button-quiet secondary-action manage-action" aria-expanded={showLibrary}
            title="Manage Strategies" aria-label="Manage Strategies" onClick={() => setShowLibrary(open => !open)}>
            <Settings2 size={16} aria-hidden="true" /><span className="action-label">Manage Strategies</span>
          </button>
          <Popover label="More actions and appearance" className="header-menu" trigger={<MoreHorizontal size={18} aria-hidden="true" />}>
            {close => <>
              <div className="menu-heading">Appearance</div>
              {(['light', 'dark'] as const).map(theme => {
                const Icon = theme === 'light' ? Sun : Moon;
                return <button key={theme} type="button" className="menu-action" aria-pressed={appearance.theme === theme}
                  disabled={appearance.saving} onClick={() => { void appearance.choose(theme); close(); }}>
                  <Icon size={16} aria-hidden="true" />{theme === 'light' ? 'Light theme' : 'Dark theme'}
                  {appearance.theme === theme && <Check size={16} className="menu-check" aria-hidden="true" />}
                </button>;
              })}
            </>}
          </Popover>
        </div>
        <button type="button" className="button button-quiet icon-button minimize-toggle"
          aria-label={minimized ? 'Expand FlowLens' : 'Minimize FlowLens'} title={minimized ? 'Expand FlowLens' : 'Minimize FlowLens'}
          aria-expanded={!minimized} aria-controls="flowlens-workspace" disabled={Boolean(busy || mutation || pendingImport)}
          onClick={() => {
            if (!minimized) { setShowLibrary(false); setShowDiagrams(false); }
            setMinimized(value => !value);
          }}>{minimized ? <ChevronsUpDown size={18} aria-hidden="true" /> : <ChevronsDownUp size={18} aria-hidden="true" />}</button>
        {showLibrary && <StrategyLibraryPanel all={availableStrategies} library={library}
          builderBusy={Boolean(busy)} onOpenBuilder={button => {
            actionTrigger.current = button;
            dismissFeedback();
            setShowBuilder(true);
          }}
          loading={workspace.libraryLoading}
          loadError={workspace.libraryError} onReload={workspace.retryLibrary}
          onAdd={async input => {
            const id = await workspace.addStrategy(input);
            if (id) setStrategyId(id);
          }} onRemove={workspace.removeStrategy} onClose={() => setShowLibrary(false)} />}
      </header>
      {showBuilder && <StrategyBuilderPanel flows={flows} strategies={availableStrategies} history={historicalStrategies}
          busy={Boolean(busy)} preview={preview} feedback={feedback}
          onClose={() => setShowBuilder(false)}
          onCopy={(goal, starting, reportId) => void run('builder', { goal, starting, reportId, strategies: historicalStrategies })} />}

      <input ref={importInput} type="file" accept=".json,application/json" hidden aria-label="Import FlowLens analysis JSON"
        onChange={async event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (!file || !canImport) return;
          const report = await workspace.prepareImport(file);
          if (report) setPendingImport({ fileName: file.name, report, name: report.investigation.name });
        }} />

      {pendingImport && (
        <form className="import-confirmation" aria-label="Confirm report import" onSubmit={async event => {
          event.preventDefault();
          if (mutation || !pendingImport.name.trim()) return;
          await workspace.importReport(pendingImport.report, pendingImport.name);
          setPendingImport(undefined);
        }}>
          <div className="import-file-name"><strong>Import Report</strong><small>{pendingImport.fileName}</small></div>
          <div className="import-name-field">
            <label htmlFor="import-report-name">Report name</label>
            <input id="import-report-name" autoFocus required value={pendingImport.name} disabled={Boolean(mutation)}
              onFocus={event => event.currentTarget.select()}
              onChange={event => setPendingImport({ ...pendingImport, name: event.currentTarget.value })} />
            {pendingImport.name.trim() && availableInvestigationName(pendingImport.name.trim(), flows) !== pendingImport.name.trim() &&
              <small>Will be saved as {availableInvestigationName(pendingImport.name.trim(), flows)}</small>}
          </div>
          <div className="import-confirmation-actions">
            <button type="button" className="button" disabled={Boolean(mutation)} onClick={() => setPendingImport(undefined)}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={Boolean(mutation) || !pendingImport.name.trim()}>
              {mutation === 'import' ? 'Saving…' : 'Save report'}
            </button>
          </div>
        </form>
      )}

      {appearance.error && <div className="feedback feedback-error" role="alert">
        <AlertCircle size={15} aria-hidden="true" />{appearance.error}
        <button className="button icon-button button-quiet feedback-dismiss" type="button" aria-label="Dismiss appearance message"
          onClick={appearance.dismissError}><X size={15} aria-hidden="true" /></button>
      </div>}
      {workspace.libraryError && issueKey && (
        <div className="feedback feedback-error" role="alert">
          <AlertCircle size={15} aria-hidden="true" />{workspace.libraryError}
          <button className="button button-quiet" type="button" onClick={() => void workspace.retryLibrary()}>Retry</button>
        </div>
      )}
      {activeNotice && (
        <div className={`feedback ${activeNotice.error ? 'feedback-error' : 'feedback-success'}`}
          role={activeNotice.error ? 'alert' : 'status'}>
          {activeNotice.error ? <AlertCircle size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
          <span>{activeNotice.message}</span>
          {activeNotice.reload && (
            <button className="button button-quiet" type="button" disabled={Boolean(mutation)}
              onClick={async () => {
                if (!await confirmDiscard()) return;
                dirtyReports.current.clear();
                void workspace.reload();
              }}>Reload saved investigations</button>
          )}
          <button className="button icon-button button-quiet feedback-dismiss" type="button" aria-label="Dismiss flow message"
            onClick={workspace.dismissNotice}><X size={15} aria-hidden="true" /></button>
        </div>
      )}
      {!showBuilder && (feedback || busy) && (
        <div className={`feedback ${feedback?.error ? 'feedback-error' : feedback?.message ? 'feedback-success' : ''}`}
          role={feedback?.error ? 'alert' : 'status'}>
          <span>{feedback?.message ?? (busy ? (busy === 'builder' ? 'Preparing strategy builder prompt…' : busy === 'copy' ? 'Preparing investigation prompt…' : 'Preparing package…') : '')}</span>
          {feedback?.download && <a href={feedback.download.url} download={feedback.download.filename}>Download ZIP</a>}
          {feedback && <button type="button" className="button icon-button button-quiet feedback-dismiss"
            aria-label="Dismiss inspection message" onClick={() => {
              dismissFeedback();
              actionTrigger.current?.focus();
            }}><X size={15} aria-hidden="true" /></button>}
        </div>
      )}
      {workspace.reportCopyFallback && (
        <div className="inspection-prompt-fallback">
          <div className="report-copy-actions">
            <label htmlFor="markdown-report">Clipboard unavailable — copy the text manually</label>
            <button type="button" className="button button-quiet icon-button" aria-label="Close copy fallback" onClick={workspace.dismissReportCopyFallback}><X size={15}/></button>
          </div>
          <textarea id="markdown-report" readOnly rows={6} value={workspace.reportCopyFallback} onFocus={event => event.currentTarget.select()}/>
        </div>
      )}
      {!showBuilder && feedback?.prompt && (
        <div className="inspection-prompt-fallback">
          <label htmlFor="inspection-prompt">Prompt</label>
          <textarea id="inspection-prompt" ref={promptField} readOnly rows={5} value={feedback.prompt} />
        </div>
      )}

      {minimized && <section className="compact-reports" aria-label="Saved reports">
        {loading ? <p role="status">Loading reports…</p> : listError ? <div role="alert" className="compact-list-error"><p>{listError}</p><button type="button" className="button" onClick={() => void workspace.reload()}>Try again</button></div>
          : !flows.length ? <p>No reports yet.</p> : <ul className="compact-report-list">
          {flows.map(flow => <li key={flow.id}>
            <button type="button" className="compact-report" onClick={() => {
              if (!selected.includes(flow.id)) workspace.toggleFlow(flow.id);
              setCompactTarget(flow.id);
              setMinimized(false);
            }}>
              <span className="compact-report-name">{flow.name}</span>
              <StrategyLabel id={flow.strategyId ?? flow.method} strategies={availableStrategies}
                history={historicalStrategies} name={flow.strategyName} />
              <small>{flow.importedAt && Number.isFinite(Date.parse(flow.importedAt))
                ? importDate.format(new Date(flow.importedAt)) : 'Unknown import date'}</small>
              {reviewSync[flow.id]?.status === 'error' ? <AlertCircle size={15} className="review-error-icon" aria-label="Review sync failed"/> : <ChevronRight size={15} aria-hidden="true" />}
            </button>
          </li>)}
        </ul>}
      </section>}
      <div id="flowlens-workspace" hidden={minimized}>
      {/* Use the empty state only after the resolver has confirmed the issue has no saved investigations. */}
      {loading ? <LoadingState message="Loading saved investigations…" />
        : listError ? <ErrorState message={listError} onRetry={() => void workspace.reload()} />
          : !flows.length ? (
            <section className="empty-workspace" aria-labelledby="empty-heading">
              <span className="empty-icon"><GitBranch size={24} aria-hidden="true" /></span>
              <h2 id="empty-heading">Start an investigation</h2>
              <p>Give your AI the Jira issue context, then import its analysis to explore execution paths and potential impact.</p>
              <div className="empty-actions">
                <button type="button" className="button" disabled={!canInspect}
                  onClick={event => prepare('copy', event.currentTarget)}><Copy size={15} aria-hidden="true" /> Copy prompt</button>
                <button type="button" className="button" disabled={!canImport}
                  onClick={() => importInput.current?.click()}><Upload size={15} aria-hidden="true" /> Import Report</button>
              </div>
            </section>
          ) : (
            <div className="workspace">
              <aside className="flow-selector" aria-label="Saved investigations">
                <div className="flow-sidebar-heading"><h2>Saved Investigations</h2><span>{flows.length}</span></div>
                <button type="button" className="button sidebar-toggle" aria-controls="saved-investigation-list"
                  aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(open => !open)}>
                  {sidebarOpen ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                  Saved Investigations <span>{flows.length}</span>
                </button>
                <div id="saved-investigation-list" className={'sidebar-body' + (sidebarOpen ? ' sidebar-open' : '')}>
                  <ul className="flow-list">
                    {flows.map(flow => (
                      <InvestigationRow key={flow.id} flow={flow} strategies={availableStrategies} history={historicalStrategies} checked={selected.includes(flow.id)}
                        sync={reviewSync[flow.id]} onRetryReviews={() => void workspace.retryReviews(flow.id)} onDiscardReviews={() => void discardPendingReviews(flow.id)}
                        disabled={Boolean(mutation)} onToggle={async () => {
                          if (!selected.includes(flow.id) || await confirmDiscard(flow.id)) {
                            dirtyReports.current.delete(flow.id);
                            workspace.toggleFlow(flow.id);
                          }
                        }}
                        onCopyReport={() => void workspace.copyReport(flow.id)}
                        onRemove={async () => {
                          if (!await ask({ title: 'Remove report?', message: 'Remove “' + flow.name + '” from this issue? Saved report data will be deleted' + (dirtyReports.current.has(flow.id) ? ', including unsaved changes.' : '.'), confirmLabel: 'Remove' })) return;
                          if (await workspace.removeFlow(flow.id)) dirtyReports.current.delete(flow.id);
                        }} />
                    ))}
                  </ul>

                </div>
              </aside>
              <div className="explorer-shell">
                <div className="explorer-toolbar-shell">
                <header className="explorer-heading">
                  <h2>Investigation Explorer</h2>
                  <div className="expansion-actions" role="group" aria-label="Explorer controls">
                    <button type="button" className="button explorer-action" disabled={!selected.length} onClick={() => setExpansion({ open: true })}><UnfoldVertical size={15} aria-hidden="true"/> Expand All</button>
                    <button type="button" className="button explorer-action" disabled={!selected.length} onClick={() => setExpansion({ open: false })}><FoldVertical size={15} aria-hidden="true"/> Collapse All</button>
                    <button ref={diagramTrigger} type="button" className="button explorer-action diagram-toggle" disabled={!selected.length} aria-expanded={showDiagrams}
                      aria-pressed={showDiagrams} aria-controls={showDiagrams ? 'reference-diagram-panel' : undefined}
                      onClick={() => setShowDiagrams(open => !open)}>
                      <Network size={15} aria-hidden="true" /> {showDiagrams ? 'Hide Diagram' : 'Show Diagram'}
                    </button>
                  </div>
                </header>
              {showDiagrams && selected.length > 0 && <ReferenceDiagramPanel
                reports={flows.filter(flow => selected.includes(flow.id)).map(flow => ({
                  id: flow.id, name: flow.name, saved: details[flow.id]?.saved, error: details[flow.id]?.error,
                }))}
                onClose={() => { setShowDiagrams(false); diagramTrigger.current?.focus({ preventScroll: true }); }}
                onNavigate={(reportId, primaryId, nodeId) => {
                  setShowDiagrams(false);
                  setDiagramNavigation({ reportId, primaryId, nodeId });
                }} />}
                </div>
                <div className="explorer-content-shell">
                <section className="explorer-workspace" aria-label="Investigation Explorer reports">
                  {!selected.length && <p className="panel-state">Select a saved investigation to open it.</p>}
                  {flows.filter(flow => selected.includes(flow.id)).map(flow => {
                    const detail = details[flow.id];
                    if (detail?.saved) return (
                      <InvestigationExplorer key={flow.id} saved={detail.saved} strategies={availableStrategies} history={historicalStrategies} attribution={flow} disabled={Boolean(mutation)} expansion={expansion} navigation={diagramNavigation} onNavigationHandled={() => setDiagramNavigation(undefined)}
                        onCopyReport={() => void workspace.copyReport(flow.id)}
                        onRefinePrompt={() => void workspace.copyRefinement(flow.id, detail.saved!.revision)}
                        onRefineImport={async file => { if (await ask({ title: 'Import revised report?', message: 'The current reviewed report will be archived. Changed findings will require review again.', confirmLabel: 'Import revision' })) void workspace.importRefinement(flow.id, detail.saved!.revision, file); }}
                        onCopyHistory={revision => void workspace.copyHistory(flow.id, revision)}
                        refinementDisabled={Boolean(busy || workspace.libraryLoading)}
                        onReview={update => workspace.queueReview(flow.id, update)} reviewPending={Boolean(reviewSync[flow.id])} reviewSync={reviewSync[flow.id]}
                        onRetryReviews={() => void workspace.retryReviews(flow.id)} onDiscardReviews={() => void discardPendingReviews(flow.id)}
                        onSave={workspace.saveCard} onRefresh={() => workspace.loadFlow(flow.id, true)}
                        onDirty={dirty => {
                          if (dirty) dirtyReports.current.add(flow.id);
                          else dirtyReports.current.delete(flow.id);
                        }} />
                    );
                    return detail?.error
                      ? <ErrorState key={flow.id} message={flow.name + ' · ' + detail.error} onRetry={() => void workspace.loadFlow(flow.id)} />
                      : <LoadingState key={flow.id} message={'Loading ' + flow.name + '…'} />;
                  })}
                </section>
                </div>
              </div>
            </div>
          )}
      </div>
    </main>
  );
}
