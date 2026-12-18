import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, ArrowDownToLine, Check, Copy, GitBranch, GitFork, LoaderCircle, Trash2, Upload, X,
} from 'lucide-react';
import { defaultResearchMethod } from '../../../shared/research_methods';
import { activePresetStrategies, presetStrategies, type PromptStrategy } from '../../../shared/strategy';
import type { InvestigationSummary } from '../../../shared/workspace';
import { InvestigationExplorer } from './InvestigationExplorer';
import { importDate, StrategyBuilderPanel, StrategyLabel, StrategyLibraryPanel } from './StrategyControls';
import { useInspectionActions, type InspectionAction } from './useInspectionActions';
import { useWorkspace } from './useWorkspace';

const inspectionActions = [
  { action: 'copy', label: 'Copy Investigation Prompt', compact: 'Copy prompt', busy: 'Copying…', icon: Copy },
  { action: 'export', label: 'Export Package', compact: 'Export package', busy: 'Exporting…', icon: ArrowDownToLine },
] as const;

function InvestigationRow({ flow, strategies, checked, disabled, onToggle, onRemove }: {
  flow: InvestigationSummary;
  strategies: PromptStrategy[];
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
  onRemove: () => void;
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
          <StrategyLabel id={flow.strategyId ?? flow.method} strategies={strategies} />
          <small>{date}</small>
        </span>
      </label>
      <button className="button icon-button button-quiet" type="button" aria-label={'Remove ' + flow.name}
        disabled={disabled} onClick={onRemove}><Trash2 size={15} aria-hidden="true" /></button>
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
  const { loading, listError, issueKey, details, selected, flows, library, mutation } = workspace;
  const { busy, feedback, run, dismissFeedback } = useInspectionActions();
  const [strategyId, setStrategyId] = useState<string>(defaultResearchMethod);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [pendingImport, setPendingImport] = useState<File>();
  const [confirmRemoval, setConfirmRemoval] = useState<string>();
  const [removalError, setRemovalError] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
    if (feedback?.prompt) {
      promptField.current?.focus();
      promptField.current?.select();
    }
  }, [feedback?.prompt]);

  useEffect(() => {
    const confirmLeave = (event: BeforeUnloadEvent) => {
      if (!dirtyReports.current.size) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', confirmLeave);
    return () => window.removeEventListener('beforeunload', confirmLeave);
  }, []);

  function confirmDiscard(id?: string) {
    const dirty = id === undefined ? dirtyReports.current.size : dirtyReports.current.has(id);
    return !dirty || window.confirm('Discard unsaved card changes?');
  }

  function prepare(action: InspectionAction, button: HTMLElement) {
    actionTrigger.current = button;
    void run(action, strategy);
  }

  const activeNotice = workspace.notice;
  return (
    <main className="flowlens">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark"><GitFork size={19} aria-hidden="true" /></span>
          <h1>FlowLens</h1>
          {issueKey && <span className="issue-key">{issueKey}</span>}
          {preview && <span className="sample-label">Preview</span>}
        </div>
        <label className="method-picker">
          Strategy
          <select value={strategy.id} disabled={Boolean(busy)} onChange={event => setStrategyId(event.currentTarget.value)}>
            <optgroup label="Presets">{activePresetStrategies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>
            {!!customStrategies.length && <optgroup label="My strategies">
              {customStrategies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </optgroup>}
          </select>
        </label>
        <div className="header-actions" aria-label="Investigation actions">
          {inspectionActions.map(({ action, label, compact, busy: busyLabel, icon: Icon }) => (
            <button key={action} type="button" className="button button-quiet" aria-label={label}
              disabled={!canInspect} onClick={event => prepare(action, event.currentTarget)}>
              <Icon size={15} aria-hidden="true" />
              {busy === action ? busyLabel : <><span className="full-label">{label}</span><span className="short-label">{compact}</span></>}
            </button>
          ))}
          <button type="button" className="button button-quiet" aria-expanded={showBuilder}
            disabled={Boolean(busy)} onClick={event => {
              actionTrigger.current = event.currentTarget;
              setShowBuilder(open => !open);
            }}>Strategy Builder</button>
          <button type="button" className="button button-primary" disabled={!canImport} onClick={() => importInput.current?.click()}>
            <Upload size={15} aria-hidden="true" /> {mutation === 'import' ? 'Saving…' : 'Import JSON'}
          </button>
        </div>
        <div className="instruction-settings">
          <button type="button" className="button button-quiet" aria-expanded={showLibrary}
            onClick={() => setShowLibrary(open => !open)}>Manage Strategies</button>
          {showLibrary && <StrategyLibraryPanel all={[...availableStrategies, ...removedStrategies]} library={library}
            loading={workspace.libraryLoading}
            loadError={workspace.libraryError} onReload={workspace.retryLibrary}
            onAdd={async input => {
              const id = await workspace.addStrategy(input);
              if (id) setStrategyId(id);
            }} onRemove={workspace.removeStrategy} onClose={() => setShowLibrary(false)} />}
        </div>
      </header>
      {showBuilder && <div className="builder-panel">
        <StrategyBuilderPanel flows={flows} strategies={availableStrategies} history={historicalStrategies}
          busy={Boolean(busy)} preview={preview}
          onClose={() => { setShowBuilder(false); actionTrigger.current?.focus(); }}
          onCopy={(goal, starting, reportId) => void run('builder', { goal, starting, reportId, strategies: historicalStrategies })} />
      </div>}

      <input ref={importInput} type="file" accept=".json,application/json" hidden aria-label="Import FlowLens analysis JSON"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file && canImport) setPendingImport(file);
        }} />

      {pendingImport && (
        <section className="import-confirmation" aria-label="Confirm investigation import">
          <strong>{pendingImport.name}</strong>
          <button type="button" className="button" disabled={Boolean(mutation)} onClick={() => setPendingImport(undefined)}>Cancel</button>
          <button type="button" className="button button-primary" disabled={Boolean(mutation)} onClick={async () => {
            await workspace.importFile(pendingImport);
            setPendingImport(undefined);
          }}>{mutation === 'import' ? 'Saving…' : 'Confirm import'}</button>
        </section>
      )}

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
              onClick={() => {
                if (!confirmDiscard()) return;
                dirtyReports.current.clear();
                setConfirmRemoval(undefined);
                void workspace.reload();
              }}>Reload saved investigations</button>
          )}
          <button className="button icon-button button-quiet feedback-dismiss" type="button" aria-label="Dismiss flow message"
            onClick={workspace.dismissNotice}><X size={15} aria-hidden="true" /></button>
        </div>
      )}
      {(feedback || busy) && (
        <div className={`feedback ${feedback?.error ? 'feedback-error' : feedback ? 'feedback-success' : ''}`}
          role={feedback?.error ? 'alert' : 'status'}>
          <span>{feedback?.message ?? (busy === 'builder' ? 'Preparing strategy builder prompt…' : busy === 'copy' ? 'Preparing investigation prompt…' : 'Preparing package…')}</span>
          {feedback?.download && <a href={feedback.download.url} download={feedback.download.filename}>Download ZIP</a>}
          {feedback && <button type="button" className="button icon-button button-quiet feedback-dismiss"
            aria-label="Dismiss inspection message" onClick={() => {
              dismissFeedback();
              actionTrigger.current?.focus();
            }}><X size={15} aria-hidden="true" /></button>}
        </div>
      )}
      {feedback?.prompt && (
        <div className="inspection-prompt-fallback">
          <label htmlFor="inspection-prompt">Prompt</label>
          <textarea id="inspection-prompt" ref={promptField} readOnly rows={5} value={feedback.prompt} />
        </div>
      )}

      {/* Use the empty state only after the resolver has confirmed the issue has no saved investigations. */}
      {loading ? <LoadingState message="Loading saved investigations…" />
        : listError ? <ErrorState message={listError} onRetry={() => void workspace.reload()} />
          : !flows.length ? (
            <section className="empty-workspace" aria-labelledby="empty-heading">
              <span className="empty-icon"><GitBranch size={24} aria-hidden="true" /></span>
              <h2 id="empty-heading">Start an investigation</h2>
              <p>Give your AI the Jira issue context, then import its analysis to explore execution paths and potential impact.</p>
              <div className="empty-actions">
                <button type="button" className="button button-primary" disabled={!canInspect}
                  onClick={event => prepare('copy', event.currentTarget)}><Copy size={15} aria-hidden="true" /> Copy prompt</button>
                <button type="button" className="button" disabled={!canImport}
                  onClick={() => importInput.current?.click()}><Upload size={15} aria-hidden="true" /> Import JSON</button>
              </div>
            </section>
          ) : (
            <div className="workspace">
              <aside className="flow-selector" aria-label="Saved investigations">
                <div className="flow-sidebar-heading"><h2>Saved investigations</h2><span>{flows.length}</span></div>
                <button type="button" className="button sidebar-toggle" aria-controls="saved-investigation-list"
                  aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(open => !open)}>
                  Saved investigations ({flows.length})
                </button>
                <div id="saved-investigation-list" className={'sidebar-body' + (sidebarOpen ? ' sidebar-open' : '')}>
                  <ul className="flow-list">
                    {flows.map(flow => (
                      <InvestigationRow key={flow.id} flow={flow} strategies={historicalStrategies} checked={selected.includes(flow.id)}
                        disabled={Boolean(mutation)} onToggle={() => {
                          if (!selected.includes(flow.id) || confirmDiscard(flow.id)) {
                            dirtyReports.current.delete(flow.id);
                            workspace.toggleFlow(flow.id);
                          }
                        }}
                        onRemove={() => { setRemovalError(false); setConfirmRemoval(flow.id); }} />
                    ))}
                  </ul>
                  {confirmRemoval && (
                    <div className="remove-confirmation">
                      <p>Remove {flows.find(flow => flow.id === confirmRemoval)?.name} from this issue?</p>
                      {removalError && <p className="error-text">Reload saved investigations before retrying.</p>}
                      <div>
                        <button type="button" className="button" disabled={Boolean(mutation)}
                          onClick={() => setConfirmRemoval(undefined)}>Cancel</button>
                        <button type="button" className="button button-danger" disabled={Boolean(mutation) || removalError}
                          onClick={async () => {
                            if (!confirmDiscard(confirmRemoval)) return;
                            if (await workspace.removeFlow(confirmRemoval)) {
                              dirtyReports.current.delete(confirmRemoval);
                              setConfirmRemoval(undefined);
                            } else setRemovalError(true);
                          }}>{mutation === 'remove' ? 'Removing…' : 'Remove'}</button>
                      </div>
                    </div>
                  )}
                </div>
              </aside>
              <section className="explorer-workspace" aria-label="Investigation Explorer">
                {selected.length ? <div className="explorer-heading">
                  <h2>Investigation Explorer</h2>
                  <div className="expansion-actions">
                    <button type="button" className="button button-quiet" onClick={() => setExpansion({ open: true })}>Expand All</button>
                    <button type="button" className="button button-quiet" onClick={() => setExpansion({ open: false })}>Collapse All</button>
                  </div>
                </div> : <p className="panel-state">Select a saved investigation to open it.</p>}
                {flows.filter(flow => selected.includes(flow.id)).map(flow => {
                  const detail = details[flow.id];
                  if (detail?.saved) return (
                    <InvestigationExplorer key={flow.id} saved={detail.saved} disabled={Boolean(mutation)} expansion={expansion}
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
          )}
    </main>
  );
}
