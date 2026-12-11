import { renderMarkdown } from './inspection/markdown';

/** MarkdownIt escapes raw HTML, rejects unsafe link destinations, and ignores remote images. */
export function Markdown({ text, inline = false }: { text: string; inline?: boolean }) {
  const html = { __html: renderMarkdown(text, inline) };
  return inline
    ? <span className="markdown" dangerouslySetInnerHTML={html} />
    : <div className="markdown" dangerouslySetInnerHTML={html} />;
}
