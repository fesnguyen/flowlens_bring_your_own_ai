import { useEffect, useRef, useState } from 'react';
import type { Theme } from '../../../shared/workspace';
import type { ResolverDefinitions } from '../../../src/definitions';

const previewKey = 'flowlens-preview-theme';
const validTheme = (value: unknown): value is Theme => value === 'light' || value === 'dark';

function readPreviewTheme(): Theme | null {
  try {
    const value = localStorage.getItem(previewKey);
    return validTheme(value) ? value : null;
  } catch { return null; }
}

/** Jira supplies the initial appearance; an explicit account preference takes precedence. */
export function useTheme(preview: boolean) {
  const [theme, setTheme] = useState<Theme>(() => preview ? readPreviewTheme() ?? 'light' : 'light');
  const [error, setError] = useState<string>();
  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(undefined), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);
  const [saving, setSaving] = useState(false);
  const explicit = useRef(preview && readPreviewTheme() !== null);
  const pending = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.flowlensTheme = theme;
  }, [theme]);

  useEffect(() => {
    if (preview) return;
    let active = true;
    const followJira = () => {
      const mode = document.documentElement.getAttribute('data-color-mode');
      if (active && !explicit.current && validTheme(mode)) setTheme(mode);
    };
    const observer = new MutationObserver(followJira);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-color-mode'] });
    void import('@forge/bridge').then(async ({ view, makeInvoke }) => {
      if (!active) return;
      const invoke = makeInvoke<ResolverDefinitions>();
      // Both operations are independent: missing Jira theming must not block saved preferences.
      void view.theme.enable().then(followJira).catch(() => {});
      void view.getContext().then(context => {
        const mode = context.theme?.colorMode;
        if (active && !explicit.current && validTheme(mode)) setTheme(mode);
      }).catch(() => {});
      const result = await invoke('getTheme');
      if (!active || explicit.current) return;
      if (!result.ok) throw new Error(result.message);
      if (validTheme(result.value)) {
        explicit.current = true;
        setTheme(result.value);
      }
    }).catch(() => {
      if (active && !explicit.current) setError('Could not load your appearance preference.');
    });
    return () => { active = false; observer.disconnect(); };
  }, [preview]);

  async function choose(next: Theme) {
    if (pending.current) return;
    explicit.current = true;
    setTheme(next);
    setError(undefined);
    pending.current = true;
    setSaving(true);
    try {
      if (preview) localStorage.setItem(previewKey, next);
      else {
        const { makeInvoke } = await import('@forge/bridge');
        const result = await makeInvoke<ResolverDefinitions>()('saveTheme', { theme: next });
        if (!result.ok) throw new Error(result.message);
      }
    } catch {
      setError('Could not save your appearance preference. Select a theme to retry.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  return { theme, choose, saving, error, dismissError: () => setError(undefined) };
}
