import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, ArrowDownToLine, Check, Copy, GitBranch, GitFork, LoaderCircle, Trash2, Upload, X,
} from 'lucide-react';
import { defaultResearchMethod, researchMethods, type ResearchMethodId } from '../../../shared/research_methods';
import type { InvestigationSummary } from '../../../shared/workspace';
import { InvestigationExplorer } from './InvestigationExplorer';
import { InstructionSettings } from './InstructionSettings';
import { useInspectionActions, type InspectionAction } from './useInspectionActions';
import { useWorkspace } from './useWorkspace';

const inspectionActions = [
  { action: 'copy', label: 'Copy Inspection Prompt', compact: 'Copy prompt', busy: 'Copying…', icon: Copy },
  { action: 'export', label: 'Export Inspection Package', compact: 'Export package', busy: 'Exporting…', icon: ArrowDownToLine },
] as const;

function MethodPicker({ method, onChange, disabled }: {
  method: ResearchMethodId;
  onChange: (method: ResearchMethodId) => void;
  disabled?: boolean;
}) {
  return (
    <label className="method-picker">
      Research method
      <select value={method} disabled={disabled} onChange={event => onChange(event.currentTarget.value as ResearchMethodId)}>
        {Object.entries(researchMethods).map(([id, { displayName }]) => <option key={id} value={id}>{displayName}</option>)}
      </select>
    </label>
  );
}

const importDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function InvestigationRow({ flow, checked, disabled, onToggle, onRemove }: {
  flow: InvestigationSummary;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const name = (flow.method && researchMethods[flow.method]?.displayName) || 'Unknown method';
  const date = flow.importedAt && Number.isFinite(Date.parse(flow.importedAt))
    ? importDate.format(new Date(flow.importedAt))
    : 'Unknown import date';

  return (
    <li className="investigation-row">
      <label className="investigation-choice" title={name + ' · ' + date + ' · ' + flow.name}>
        <input type="checkbox" checked={checked} onChange={onToggle} disabled={disabled} />
        <span className="investigation-label">
          <strong>{name}</strong>
          <small>{date}</small>
          <span className="sr-only">{flow.name}</span>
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
  const { loading, listError, issueKey, details, selected, flows, preference, mutation } = workspace;
  const { busy, feedback, run, dismissFeedback } = useInspectionActions();
  const [method, setMethod] = useState<ResearchMethodId>(defaultResearchMethod);
  const [pendingImport, setPendingImport] = useState<{ file: File; method: ResearchMethodId }>();
  const [confirmRemoval, setConfirmRemoval] = useState<string>();
  const [removalError, setRemovalError] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expansion, setExpansion] = useState<{ open: boolean }>();
  const dirtyReports = useRef(new Set<string>());
  const importInput = useRef<HTMLInputElement>(null);
  const promptField = useRef<HTMLTextAreaElement>(null);
  const actionTrigger = useRef<HTMLElement>();

  const canInspect = Boolean(!preview && issueKey && preference && !workspace.preferenceLoading && !loading && !busy);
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
    void run(action, method, preference?.text);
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
        <MethodPicker method={method} onChange={setMethod} disabled={Boolean(busy)} />
        <div className="header-actions" aria-label="Investigation actions">
          {inspectionActions.map(({ action, label, compact, busy: busyLabel, icon: Icon }) => (
            <button key={action} type="button" className="button button-quiet" aria-label={label}
              disabled={!canInspect} onClick={event => prepare(action, event.currentTarget)}>
              <Icon size={15} aria-hidden="true" />
              {busy === action ? busyLabel : <><span className="full-label">{label}</span><span className="short-label">{compact}</span></>}
            </button>
          ))}
          <button type="button" className="button button-primary" disabled={!canImport} onClick={() => importInput.current?.click()}>
            <Upload size={15} aria-hidden="true" /> {mutation === 'import' ? 'Saving…' : 'Import JSON'}
          </button>
        </div>
        <InstructionSettings preference={preference} loading={workspace.preferenceLoading} loadError={workspace.preferenceError}
          onSave={workspace.savePreference} onReload={workspace.retryPreference} />
      </header>

      <input ref={importInput} type="file" accept=".json,application/json" hidden aria-label="Import FlowLens analysis JSON"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file && canImport) setPendingImport({ file, method });
        }} />

      {pendingImport && (
        <section className="import-confirmation" aria-label="Confirm investigation import">
          <strong>{pendingImport.file.name}</strong>
          <MethodPicker method={pendingImport.method} disabled={Boolean(mutation)}
            onChange={chosen => setPendingImport(current => current && { ...current, method: chosen })} />
          <button type="button" className="button" disabled={Boolean(mutation)} onClick={() => setPendingImport(undefined)}>Cancel</button>
          <button type="button" className="button button-primary" disabled={Boolean(mutation)} onClick={async () => {
            await workspace.importFile(pendingImport.file, pendingImport.method);
            setPendingImport(undefined);
          }}>{mutation === 'import' ? 'Saving…' : 'Confirm import'}</button>
        </section>
      )}

      {workspace.preferenceError && issueKey && (
        <div className="feedback feedback-error" role="alert">
          <AlertCircle size={15} aria-hidden="true" />{workspace.preferenceError}
          <button className="button button-quiet" type="button" onClick={() => void workspace.retryPreference()}>Retry</button>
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
          <span>{feedback?.message ?? (busy === 'copy' ? 'Preparing inspection prompt…' : 'Preparing inspection package…')}</span>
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
          <label htmlFor="inspection-prompt">Inspection prompt</label>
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
                      <InvestigationRow key={flow.id} flow={flow} checked={selected.includes(flow.id)}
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
