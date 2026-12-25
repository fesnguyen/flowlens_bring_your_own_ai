import { useCallback, useEffect, useRef, useState } from 'react';
import { applyCardChanges, type CardSave } from '../../../shared/card_edit';
import { applyReviewUpdates, maxReviewBatch, carryAssessments, parseRefinement, type ReviewUpdate } from '../../../shared/review';
import { validateInspection } from '../../../shared/import_inspection';
import schemaText from '../../../shared/flowlens.schema.json?raw';
import { buildRefinementContext } from './inspection/context_builder';
import { defaultResearchMethod } from '../../../shared/research_methods';
import {
  emptyStrategyLibrary, presetStrategies, importStrategy, removeStrategy as markStrategyRemoved, strategyIdentity,
  type StrategyInput, type StrategyLibrary,
} from '../../../shared/strategy';
import type { ResolverDefinitions, WorkspaceResult } from '../../../src/definitions';
import {
  availableInvestigationName, jsonBytes, maxImportPayloadBytes, summarizeInvestigation,
  type InvestigationSummary, type SavedInvestigation,
} from '../../../shared/workspace';
import { nameImportedReport, parseInspection } from '../../../shared/import_inspection';
import type { Investigation } from '../../../shared/inspection';
import { reportToMarkdown } from './inspection/report_markdown';
import { copyPrompt } from './inspection/inspection_actions';
import { mockInspection, mockWorkspaceInspection } from './mockInspection';
import { ReviewSyncQueue, type ReviewSyncState } from './review_sync';

type WorkspaceApi = {
  [Key in Exclude<keyof ResolverDefinitions, 'getInspectionIssue' | 'getInspectionAttachment' | 'getCustomInstruction' | 'saveCustomInstruction' | 'getTheme' | 'saveTheme'>]:
    (...args: Parameters<ResolverDefinitions[Key]>) => Promise<ReturnType<ResolverDefinitions[Key]>>;
};

const ok = <T,>(value: T): WorkspaceResult<T> => ({ ok: true, value });

function unwrap<T>(result: WorkspaceResult<T>): T {
  if (!result.ok) throw new Error(result.message);
  return result.value;
}

/** The standalone preview exercises the viewer using fictional data and in-memory edits. */
function previewApi(): WorkspaceApi {
  let savedReports: SavedInvestigation[] = [
    { id: '0', report: mockWorkspaceInspection, revision: 'preview-0', method: defaultResearchMethod, importedAt: '2026-12-16T03:24:00Z' },
    { id: '1', report: {
      ...mockInspection, investigation: { ...mockInspection.investigation, name: 'Audio workflow refactor' },
    }, revision: 'preview-1', strategyId: 'root-cause-analysis', importedAt: '2026-12-15T09:40:00Z' },
    { id: '2', report: {
      ...mockInspection, investigation: { ...mockInspection.investigation, name: 'Offline playback investigation' },
    }, revision: 'preview-2', strategyId: 'custom:preview-legacy', strategyName: 'Legacy debugging',
      importedAt: '2026-12-14T02:12:00Z' },
  ];
  let nextKey = 3;
  const archives = new Map<string, SavedInvestigation>();
  let library = emptyStrategyLibrary;
  const list = () => savedReports.map(summarizeInvestigation);
  return {
    listIssueFlows: async () => ok({ issueKey: mockInspection.issue.key, flows: list() }),
    getIssueFlow: async ({ id }) => {
      const entry = savedReports.find(item => item.id === id);
      return entry ? ok(entry) : { ok: false, message: 'This investigation is no longer available.' };
    },
    importIssueAnalysis: async ({ text }) => {
      try {
        const report = parseInspection(text, mockInspection.issue.key);
        const name = availableInvestigationName(report.investigation.name, list());
        const id = String(nextKey++);
        const strategyName = [...presetStrategies, ...library.strategies, ...library.removedStrategies].find(item => item.id === report.strategyId)?.name;
        const saved: SavedInvestigation = { id, importedAt: new Date().toISOString(), revision: id, strategyName,
          report: { ...report, investigation: { ...report.investigation, name } } };
        savedReports = [...savedReports, saved];
        return ok({ flows: list(), saved });
      } catch (error) {
        return { ok: false, message: errorMessage(error, 'Could not read this report.') };
      }
    },
    saveInvestigationCard: async ({ id, nodeId, revision, changes }) => {
      const entry = savedReports.find(item => item.id === id);
      if (!entry || entry.revision !== revision) return { ok: false, message: 'Reload the saved investigation.', reload: true };
      try {
        const reviewing = changes.review !== undefined || changes.reviews !== undefined;
        const updates = changes.reviews ?? (changes.review ? [changes.review] : []);
        if (reviewing && (nodeId !== null || Object.keys(changes).length !== 1 || updates.length > maxReviewBatch)) throw new Error('Invalid review batch.');
        const report = reviewing ? entry.report : applyCardChanges(entry.report, nodeId, changes);
        const assessments = reviewing ? applyReviewUpdates(report, entry.assessments ?? [], updates) : carryAssessments(entry.report, report, entry.assessments ?? []);
        const saved = { ...entry, report, assessments, revision: String(nextKey++) };
        if (saved.report.investigation.name !== entry.report.investigation.name) saved.report = { ...saved.report, investigation: { ...saved.report.investigation, name: availableInvestigationName(saved.report.investigation.name, list().filter(flow => flow.id !== id)) } };
        savedReports = savedReports.map(item => item.id === id ? saved : item);
        return ok(saved);
      } catch (error) {
        return { ok: false, message: errorMessage(error, 'Could not save this card.') };
      }
    },
    refineIssueAnalysis: async ({ id, revision, text }) => {
      const entry = savedReports.find(item => item.id === id);
      if (!entry || entry.revision !== revision) return { ok: false, message: 'Report changed.', reload: true };
      try {
        const report = parseRefinement(JSON.parse(text), entry.report, revision);
        validateInspection(report);
        report.investigation.name = entry.report.investigation.name;
        const saved = { ...entry, report, revision: String(nextKey++), assessments: carryAssessments(entry.report, report, entry.assessments ?? []),
          history: [...(entry.history ?? []), { id: revision, archivedAt: new Date().toISOString() }] };
        archives.set(id + ':' + revision, entry);
        savedReports = savedReports.map(item => item.id === id ? saved : item);
        return ok(saved);
      } catch (error) { return { ok: false, message: errorMessage(error, 'Invalid refinement.') }; }
    },
    getInvestigationHistory: async ({ id, revision }) => {
      const entry = archives.get(id + ':' + revision);
      return entry ? ok(entry) : { ok: false, message: 'Archived revision not found.' };
    },
    deleteIssueFlow: async ({ id }) => {
      savedReports = savedReports.filter(item => item.id !== id);
      return ok(list());
    },
    getStrategies: async () => ok(library),
    addStrategy: async ({ strategy }) => {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(strategyIdentity(strategy)));
      const id = 'custom:' + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      const next = importStrategy(library, { ...strategy, id });
      if (next) library = { ...next, revision: String(nextKey++) };
      return ok(library);
    },
    removeStrategy: async ({ id }) => {
      const next = markStrategyRemoved(library, id);
      if (next) library = { ...next, revision: String(nextKey++) };
      return ok(library);
    },
  };
}

async function connect(preview: boolean): Promise<WorkspaceApi> {
  if (preview) return previewApi();
  const { makeInvoke } = await import('@forge/bridge');
  const invoke = makeInvoke<ResolverDefinitions>();
  return {
    listIssueFlows: () => invoke('listIssueFlows'),
    getIssueFlow: args => invoke('getIssueFlow', args),
    importIssueAnalysis: args => invoke('importIssueAnalysis', args),
    refineIssueAnalysis: args => invoke('refineIssueAnalysis', args),
    getInvestigationHistory: args => invoke('getInvestigationHistory', args),
    saveInvestigationCard: args => invoke('saveInvestigationCard', args),
    deleteIssueFlow: args => invoke('deleteIssueFlow', args),
    getStrategies: () => invoke('getStrategies'),
    addStrategy: args => invoke('addStrategy', args),
    removeStrategy: args => invoke('removeStrategy', args),
  };
}

type Detail = { id: string; saved?: SavedInvestigation; error?: string };
type Notice = { message: string; error?: boolean; reload?: boolean };

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Coordinate panel requests. Review decisions use an optimistic, revision-checked background queue. */
export function useWorkspace(preview: boolean) {
  const [api, setApi] = useState<WorkspaceApi>();
  const [connectionAttempt, setConnectionAttempt] = useState(0);
  const [issueKey, setIssueKey] = useState<string>();
  const [flows, setFlows] = useState<InvestigationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string>();
  const [details, setDetails] = useState<Record<string, Detail>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const selectedIds = useRef<string[]>([]);
  const initialized = useRef(false);
  const requests = useRef(new Map<string, symbol>());
  const [library, setLibrary] = useState<StrategyLibrary>();
  const [libraryError, setLibraryError] = useState<string>();
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [mutation, setMutation] = useState<'import' | 'remove' | 'save' | 'copy-report'>();
  const lock = useRef(false);
  const reviewQueues = useRef(new Map<string, ReviewSyncQueue>());
  const [reviewSync, setReviewSync] = useState<Record<string, ReviewSyncState>>({});
  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (!reviewQueues.current.size) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, []);
  const [reportCopyFallback, setReportCopyFallback] = useState<string>();
  const [notice, setNotice] = useState<Notice>();
  useEffect(() => {
    if (!notice || notice.reload) return;
    const timer = window.setTimeout(() => setNotice(undefined), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    let active = true;
    void connect(preview).then(client => {
      if (active) setApi(client);
    }, () => {
      if (!active) return;
      setLoading(false);
      setLibraryLoading(false);
      setListError('Could not connect to Jira. Reopen FlowLens or try again.');
      setLibraryError('Could not connect to Jira.');
    });
    return () => { active = false; };
  }, [preview, connectionAttempt]);

  const setSelection = useCallback((ids: string[]) => {
    selectedIds.current = ids;
    setSelected(ids);
    for (const id of requests.current.keys()) {
      if (!ids.includes(id)) requests.current.delete(id);
    }
    setDetails(current => Object.fromEntries(Object.entries(current).filter(([id]) => ids.includes(id))));
  }, []);

  const loadFlow = useCallback(async (id: string, keepContent = false) => {
    if (!api) return;
    const pending = reviewQueues.current.get(id);
    if (pending) {
      const saved = pending.snapshot;
      setDetails(current => ({ ...current, [id]: { id, saved } }));
      return saved;
    }
    const request = Symbol();
    requests.current.set(id, request);
    if (!keepContent) setDetails(current => ({ ...current, [id]: { id } }));
    try {
      const saved = unwrap(await api.getIssueFlow({ id }));
      if (requests.current.get(id) === request) {
        setDetails(current => ({ ...current, [id]: { id, saved } }));
      }
      return saved;
    } catch (error) {
      if (keepContent) throw error;
      if (requests.current.get(id) === request) {
        setDetails(current => ({ ...current, [id]: { id, error: errorMessage(error, 'Could not load this investigation.') } }));
      }
    }
  }, [api]);

  function toggleFlow(id: string) {
    if (selectedIds.current.includes(id)) {
      setSelection(selectedIds.current.filter(item => item !== id));
    } else {
      setSelection([...selectedIds.current, id]);
      void loadFlow(id);
    }
  }

  const reload = useCallback(async () => {
    if (reviewQueues.current.size) {
      setNotice({ message: 'Review changes are not yet synchronized. Retry or discard failed reviews before reloading.', error: true });
      return;
    }
    setLoading(true);
    setListError(undefined);
    setNotice(undefined);
    if (!api) {
      setConnectionAttempt(previous => previous + 1);
      return;
    }
    try {
      const next = unwrap(await api.listIssueFlows());
      setIssueKey(next.issueKey);
      setFlows(next.flows);
      const available = new Set(next.flows.map(item => item.id));
      const ids = initialized.current
        ? selectedIds.current.filter(id => available.has(id))
        : next.flows.slice(0, 1).map(item => item.id);
      initialized.current = true;
      setSelection(ids);
      for (const id of ids) void loadFlow(id);
    } catch (error) {
      setIssueKey(undefined);
      setFlows([]);
      setSelection([]);
      setListError(errorMessage(error, 'Could not load saved investigations. Try again.'));
    } finally {
      setLoading(false);
    }
  }, [api, loadFlow, setSelection]);

  const reloadLibrary = useCallback(async () => {
    if (!api) return;
    setLibraryLoading(true);
    setLibraryError(undefined);
    try {
      setLibrary(unwrap(await api.getStrategies()));
    } catch (error) {
      setLibrary(undefined);
      setLibraryError(errorMessage(error, 'Could not load your strategies. Try again.'));
    } finally {
      setLibraryLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (api) {
      void reload();
      void reloadLibrary();
    }
  }, [api, reload, reloadLibrary]);

  async function addStrategy(strategy: StrategyInput) {
    if (!api || !library) throw new Error('Reload your strategies before importing.');
    const next = unwrap(await api.addStrategy({ strategy, revision: library.revision }));
    setLibrary(next);
    return next.strategies.find(item => strategyIdentity(item) === strategyIdentity(strategy))?.id;
  }

  async function removeStrategy(id: string) {
    if (!api || !library) throw new Error('Reload your strategies before removing one.');
    const next = unwrap(await api.removeStrategy({ id, revision: library.revision }));
    setLibrary(next);
  }

  async function prepareImport(file: File) {
    if (!api || lock.current) return;
    lock.current = true;
    setMutation('import');
    setNotice(undefined);
    try {
      if (file.size > maxImportPayloadBytes) throw new Error('The file exceeds 450 KB. Reduce the report size.');
      const text = await file.text();
      if (jsonBytes({ text }) > maxImportPayloadBytes) {
        throw new Error('The report exceeds the 450 KB request limit. Reduce the report size.');
      }
      return parseInspection(text, issueKey);
    } catch (error) {
      setNotice({ message: errorMessage(error, 'Could not read this file. Try selecting it again.'), error: true });
    } finally {
      lock.current = false;
      setMutation(undefined);
    }
  }

  async function importReport(report: Investigation, name: string) {
    if (!api || lock.current) return;
    lock.current = true;
    setMutation('import');
    setNotice(undefined);
    try {
      const text = JSON.stringify(nameImportedReport(report, name));
      if (jsonBytes({ text }) > maxImportPayloadBytes) {
        throw new Error('The report exceeds the 450 KB request limit. Reduce the report size.');
      }
      let response;
      try {
        response = await api.importIssueAnalysis({ text });
      } catch {
        setNotice({ message: 'Could not confirm the import. Reload saved investigations before trying again.', error: true, reload: true });
        return;
      }
      if (!response.ok) {
        setNotice({ message: response.message, error: true, reload: response.reload });
        return;
      }
      const next = response.value;
      setFlows(next.flows);
      setSelection([...selectedIds.current, next.saved.id]);
      setDetails(current => ({ ...current, [next.saved.id]: { id: next.saved.id, saved: next.saved } }));
      setNotice({ message: 'Investigation saved to this issue.' });
      return true;
    } catch (error) {
      setNotice({ message: errorMessage(error, 'Could not prepare the report for import.'), error: true });
    } finally {
      lock.current = false;
      setMutation(undefined);
    }
  }

  async function copyReport(id: string) {
    if (!api || lock.current || pendingReviewBlocked(id)) return;
    lock.current = true;
    setMutation('copy-report');
    setNotice(undefined);
    setReportCopyFallback(undefined);
    try {
      // Begin the clipboard write within the click, using the latest authorized saved revision.
      const markdown = api.getIssueFlow({ id }).then(response => {
        const saved = unwrap(response);
        const strategyId = saved.report.strategyId ?? saved.strategyId ?? saved.method;
        const strategyName = saved.strategyName ?? [...presetStrategies, ...(library?.strategies ?? []), ...(library?.removedStrategies ?? [])]
          .find(strategy => strategy.id === strategyId)?.name;
        return reportToMarkdown(saved, issueKey ?? saved.report.issue.key, strategyName);
      });
      const result = await copyPrompt(markdown, navigator.clipboard);
      if (result.copied) setNotice({ message: 'Markdown report copied.' });
      else setReportCopyFallback(result.text);
    } catch (error) {
      setNotice({ message: errorMessage(error, 'Could not copy the report.'), error: true });
    } finally {
      lock.current = false;
      setMutation(undefined);
    }
  }

  async function copyRefinement(id: string, revision: string) {
    if (!api || lock.current || pendingReviewBlocked(id)) return;
    lock.current = true; setMutation('copy-report'); setNotice(undefined); setReportCopyFallback(undefined);
    try {
      const prompt = (async () => {
        const saved = unwrap(await api.getIssueFlow({ id }));
        if (saved.revision !== revision) throw new Error('Report changed. Reload it before copying a refinement prompt.');
        const issue = preview ? { issueId: 'preview', key: saved.report.issue.key, title: 'Preview investigation' } : await (async () => {
          const { makeInvoke } = await import('@forge/bridge');
          const result = await makeInvoke<ResolverDefinitions>()('getInspectionIssue', { includeAttachments: false });
          if (!result.ok) throw new Error(result.message);
          return result.issue;
        })();
        return buildRefinementContext(schemaText, saved, issue, [...presetStrategies, ...(library?.strategies ?? []), ...(library?.removedStrategies ?? [])]);
      })();
      const result = await copyPrompt(prompt, navigator.clipboard);
      if (result.copied) setNotice({ message: 'Refinement prompt copied.' });
      else setReportCopyFallback(result.text);
    } catch (error) { setNotice({ message: errorMessage(error, 'Could not copy the refinement prompt.'), error: true }); }
    finally { lock.current = false; setMutation(undefined); }
  }

  async function importRefinement(id: string, revision: string, file: File) {
    if (!api || lock.current || pendingReviewBlocked(id)) return;
    lock.current = true; setMutation('import'); setNotice(undefined);
    try {
      if (file.size > maxImportPayloadBytes) throw new Error('The file exceeds 450 KB.');
      const text = await file.text();
      const current = details[id]?.saved;
      if (!current) throw new Error('Reload the report before refining.');
      const refined = parseRefinement(JSON.parse(text), current.report, revision);
      validateInspection(refined);
      if (jsonBytes({ id, revision, text }) > maxImportPayloadBytes) throw new Error('The refinement exceeds 450 KB.');
      const result = await api.refineIssueAnalysis({ id, revision, text });
      if (!result.ok) { setNotice({ message: result.message, error: true, reload: result.reload }); return; }
      requests.current.delete(id);
      setFlows(current => current.map(flow => flow.id === id ? summarizeInvestigation(result.value) : flow));
      setDetails(current => ({ ...current, [id]: { id, saved: result.value } }));
      setNotice({ message: 'Refined report saved. Changed findings are unreviewed.' });
    } catch (error) { setNotice({ message: errorMessage(error, 'Could not import the refinement. Reload before retrying.'), error: true, reload: true }); }
    finally { lock.current = false; setMutation(undefined); }
  }

  async function copyHistory(id: string, revision: string) {
    if (!api || lock.current) return;
    lock.current = true; setMutation('copy-report'); setNotice(undefined); setReportCopyFallback(undefined);
    try {
      const result = await copyPrompt(api.getInvestigationHistory({ id, revision }).then(unwrap).then(saved => reportToMarkdown(saved)), navigator.clipboard);
      if (result.copied) setNotice({ message: 'Archived report copied.' });
      else setReportCopyFallback(result.text);
    } catch (error) { setNotice({ message: errorMessage(error, 'Could not copy archived report.'), error: true }); }
    finally { lock.current = false; setMutation(undefined); }
  }

  async function removeFlow(id: string) {
    if (!api || lock.current || pendingReviewBlocked(id)) return false;
    lock.current = true;
    setMutation('remove');
    setNotice(undefined);
    try {
      const next = unwrap(await api.deleteIssueFlow({ id }));
      setFlows(next);
      setSelection(selectedIds.current.filter(selectedId => next.some(item => item.id === selectedId)));
      setNotice({ message: 'Investigation removed from this issue.' });
      return true;
    } catch (error) {
      setNotice({
        message: errorMessage(error, 'Could not confirm removal. Reload saved investigations and try again.'),
        error: true, reload: true,
      });
      return false;
    } finally {
      lock.current = false;
      setMutation(undefined);
    }
  }

  function pendingReviewBlocked(id: string) {
    if (!reviewQueues.current.has(id)) return false;
    setNotice({ message: 'Synchronize pending reviews before changing or exporting this report.', error: true });
    return true;
  }

  function queueReview(id: string, update: ReviewUpdate): boolean {
    if (!api || lock.current) return false;
    let queue = reviewQueues.current.get(id);
    const saved = details[id]?.saved;
    if (!queue && !saved) return false;
    if (!queue) {
      queue = new ReviewSyncQueue(saved!,
        (revision, reviews) => api.saveInvestigationCard({ id, nodeId: null, revision, changes: { reviews } }),
        async () => unwrap(await api.getIssueFlow({ id })),
        (visible, state) => {
          requests.current.delete(id);
          if (!state) reviewQueues.current.delete(id);
          setReviewSync(current => {
            const next = { ...current };
            if (state) next[id] = state;
            else delete next[id];
            return next;
          });
          if (selectedIds.current.includes(id)) setDetails(current => ({ ...current, [id]: { id, saved: visible } }));
        });
      reviewQueues.current.set(id, queue);
    }
    try {
      queue.enqueue(update);
      return true;
    } catch (error) {
      if (!queue.hasPending) reviewQueues.current.delete(id);
      setNotice({ message: errorMessage(error, 'Invalid review.'), error: true });
      return false;
    }
  }

  async function discardReviews(id: string) {
    if (!reviewQueues.current.get(id)?.discard()) return;
    if (selectedIds.current.includes(id)) await loadFlow(id);
  }

  async function saveCard(args: CardSave): Promise<WorkspaceResult<SavedInvestigation>> {
    if (!api || lock.current || reviewQueues.current.has(args.id)) return { ok: false, message: 'Wait for pending changes to synchronize.' };
    lock.current = true;
    setMutation('save');
    try {
      const result = await api.saveInvestigationCard(args);
      if (result.ok) {
        requests.current.delete(args.id);
        setFlows(current => current.map(flow => flow.id === args.id ? summarizeInvestigation(result.value) : flow));
        setDetails(current => ({ ...current, [args.id]: { id: args.id, saved: result.value } }));
      }
      return result;
    } catch {
      return { ok: false, message: 'Could not confirm the save. Reload this investigation before retrying.', reload: true };
    } finally {
      lock.current = false;
      setMutation(undefined);
    }
  }

  return {
    issueKey, flows, details, selected, loading, listError, reload, toggleFlow, loadFlow, saveCard, queueReview, reviewSync,
    retryReviews: (id: string) => reviewQueues.current.get(id)?.retry(), discardReviews, library, libraryError,
    libraryLoading, addStrategy, removeStrategy, mutation, notice, prepareImport, importReport, copyReport, copyRefinement, importRefinement, copyHistory, removeFlow, reportCopyFallback,
    dismissReportCopyFallback: () => setReportCopyFallback(undefined),
    retryLibrary: async () => {
      if (api) await reloadLibrary();
      else await reload();
    },
    dismissNotice: () => setNotice(undefined),
  };
}
