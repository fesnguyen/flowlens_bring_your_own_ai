import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyPrompt } from './inspection/inspection_actions';
import { Markdown } from './Markdown';

/** Copy the original statement (not rendered HTML), with an explicit manual fallback. */
export function CopyStatement({ text, label = 'Copy statement' }: { text: string; label?: string }) {
  const [result, setResult] = useState<'copied' | 'fallback'>();
  useEffect(() => {
    if (result !== 'copied') return;
    const timer = window.setTimeout(() => setResult(undefined), 5000);
    return () => window.clearTimeout(timer);
  }, [result]);
  return <div className="statement-copy">
    <button type="button" className="button button-quiet icon-button" title={label}
      aria-label={label} onClick={async () => {
        const result = await copyPrompt(Promise.resolve(text), navigator.clipboard);
        setResult(result.copied ? 'copied' : 'fallback');
      }}>{result === 'copied' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}</button>
    {result === 'copied' && <span className="sr-only" role="status">Copied to clipboard</span>}
    {result === 'fallback' && <div className="statement-copy-fallback">
      <label>Copy manually<textarea readOnly rows={3} value={text} onFocus={event => event.currentTarget.select()} /></label>
      <button type="button" className="button button-quiet" onClick={() => setResult(undefined)}>Close</button>
    </div>}
  </div>;
}

export function ProseStatement({ text }: { text: string }) {
  return <div className="statement-line"><Markdown text={text} /><CopyStatement text={text} /></div>;
}
