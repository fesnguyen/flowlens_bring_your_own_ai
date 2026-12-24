import { useCallback, useEffect, useRef, useState } from 'react';
import { applyCardChanges, type CardSave } from '../../../shared/card_edit';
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
        const saved = { ...entry, report: applyCardChanges(entry.report, nodeId, changes), revision: String(nextKey++) };
        if (saved.report.investigation.name !== entry.report.investigation.name) saved.report = { ...saved.report, investigation: { ...saved.report.investigation, name: availableInvestigationName(saved.report.investigation.name, list().filter(flow => flow.id !== id)) } };
        savedReports = savedReports.map(item => item.id === id ? saved : item);
        return ok(saved);
      } catch (error) {
        return { ok: false, message: errorMessage(error, 'Could not save this card.') };
      }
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

/** Coordinate panel requests. Only confirmed mutations update the visible saved collection. */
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
  const reportIds = useRef(new Set<string>());
  const directoryRequest = useRef<symbol>();
  const [library, setLibrary] = useState<StrategyLibrary>();
  const [libraryError, setLibraryError] = useState<string>();
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [mutation, setMutation] = useState<'import' | 'remove' | 'save' | 'copy-report'>();
  const lock = useRef(false);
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
  }, []);

  // Selection only changes which cached reports are rendered. The directory owns cache lifetime.
  const syncDirectory = useCallback((items: InvestigationSummary[]) => {
    const available = new Set(items.map(item => item.id));
    reportIds.current = available;
    for (const id of requests.current.keys()) {
      if (!available.has(id)) requests.current.delete(id);
    }
    setFlows(items);
    setDetails(current => Object.fromEntries(Object.entries(current).filter(([id]) => available.has(id))));
  }, []);

  const fetchFlow = useCallback(async (id: string, keepContent = false, queued?: symbol) => {
    if (!api || !reportIds.current.has(id)) return;
    if (queued && requests.current.get(id) !== queued) return;
    const request = queued ?? Symbol();
    requests.current.set(id, request);
    if (!keepContent) setDetails(current => ({ ...current, [id]: { id } }));
    try {
      const saved = unwrap(await api.getIssueFlow({ id }));
      if (requests.current.get(id) !== request) return;
      setDetails(current => ({ ...current, [id]: { id, saved } }));
      return saved;
    } catch (error) {
      if (requests.current.get(id) !== request) return;
      if (keepContent) throw error;
      setDetails(current => ({ ...current, [id]: { id, error: errorMessage(error, 'Could not load this investigation.') } }));
    }
  }, [api]);

  const loadFlow = useCallback((id: string, keepContent = false) => fetchFlow(id, keepContent), [fetchFlow]);

  // Eagerly queue every report, with bounded parallel reads to avoid flooding Forge.
  // Queue tokens also prevent duplicate reads and invalidate stale results after removal or refresh.
  const preloadReports = useCallback((ids: string[]) => {
    const queue = ids.flatMap(id => {
      if (requests.current.has(id)) return [];
      const request = Symbol();
      requests.current.set(id, request);
      return [{ id, request }];
    });
    let cursor = 0;
    async function worker() {
      while (cursor < queue.length) {
        const { id, request } = queue[cursor++];
        await fetchFlow(id, false, request);
      }
    }
    void Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
  }, [fetchFlow]);

  function toggleFlow(id: string) {
    if (selectedIds.current.includes(id)) {
      setSelection(selectedIds.current.filter(item => item !== id));
    } else {
      setSelection([...selectedIds.current, id]);
    }
  }

  const reload = useCallback(async () => {
    const request = Symbol();
    directoryRequest.current = request;
    setLoading(true);
    setListError(undefined);
    setNotice(undefined);
    if (!api) {
      setConnectionAttempt(previous => previous + 1);
      return;
    }
    requests.current.clear();
    reportIds.current = new Set();
    setDetails({});
    try {
      const next = unwrap(await api.listIssueFlows());
      if (directoryRequest.current !== request) return;
      setIssueKey(next.issueKey);
      syncDirectory(next.flows);
      const ids = initialized.current
        ? selectedIds.current.filter(id => reportIds.current.has(id))
        : next.flows.slice(0, 1).map(item => item.id);
      initialized.current = true;
      setSelection(ids);
      // Selected reports are fetched first, but the whole issue is preloaded.
      preloadReports([...ids, ...next.flows.map(item => item.id).filter(id => !ids.includes(id))]);
    } catch (error) {
      if (directoryRequest.current !== request) return;
      setIssueKey(undefined);
      syncDirectory([]);
      setSelection([]);
      setListError(errorMessage(error, 'Could not load saved investigations. Try again.'));
    } finally {
      if (directoryRequest.current === request) setLoading(false);
    }
  }, [api, preloadReports, setSelection, syncDirectory]);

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
      syncDirectory(next.flows);
      requests.current.set(next.saved.id, Symbol());
      preloadReports(next.flows.map(item => item.id));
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
    if (!api || lock.current) return;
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

  async function removeFlow(id: string) {
    if (!api || lock.current) return false;
    lock.current = true;
    setMutation('remove');
    setNotice(undefined);
    try {
      const next = unwrap(await api.deleteIssueFlow({ id }));
      syncDirectory(next);
      preloadReports(next.map(item => item.id));
      setSelection(selectedIds.current.filter(selectedId => reportIds.current.has(selectedId)));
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

  async function saveCard(args: CardSave): Promise<WorkspaceResult<SavedInvestigation>> {
    if (!api || lock.current) return { ok: false, message: 'Wait for the current operation to finish.' };
    lock.current = true;
    setMutation('save');
    try {
      const result = await api.saveInvestigationCard(args);
      if (result.ok) {
        requests.current.set(args.id, Symbol());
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
    issueKey, flows, details, selected, loading, listError, reload, toggleFlow, loadFlow, saveCard, library, libraryError,
    libraryLoading, addStrategy, removeStrategy, mutation, notice, prepareImport, importReport, copyReport, removeFlow, reportCopyFallback,
    dismissReportCopyFallback: () => setReportCopyFallback(undefined),
    retryLibrary: async () => {
      if (api) await reloadLibrary();
      else await reload();
    },
    dismissNotice: () => setNotice(undefined),
  };
}
