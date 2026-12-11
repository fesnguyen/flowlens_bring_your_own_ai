import MarkdownIt from 'markdown-it';

const markdown = new MarkdownIt({ html: false }).disable('image');
const inlineMarkdown = new MarkdownIt({ html: false }).disable(['image', 'link', 'autolink']);
markdown.validateLink = url => /^(https?:\/\/|mailto:)/i.test(url);

export function renderMarkdown(text: string, inline = false): string {
  return inline ? inlineMarkdown.renderInline(text) : markdown.render(text);
}

export const markdownFormats = ['Bold', 'Italic', 'List', 'Inline code', 'Code block'] as const;
export type MarkdownFormat = typeof markdownFormats[number];

/** Format a textarea selection and return the range to restore after React renders. */
export function formatMarkdown(value: string, start: number, end: number, format: MarkdownFormat) {
  const ranges = {
    Bold: ['**', '**', 'bold text'],
    Italic: ['*', '*', 'italic text'],
    List: ['- ', '', 'list item'],
    'Inline code': ['`', '`', 'code'],
    'Code block': ['```\n', '\n```', 'code'],
  };
  const [opening, closing, placeholder] = ranges[format];
  let content = value.slice(start, end) || placeholder;
  if (format === 'List') content = content.replace(/\n/g, '\n- ');
  const block = format === 'Code block' || format === 'List';
  const before = block && start > 0 && value[start - 1] !== '\n' ? '\n' : '';
  const after = block && end < value.length && value[end] !== '\n' ? '\n' : '';
  const selectionStart = start + before.length + opening.length;
  return {
    value: value.slice(0, start) + before + opening + content + closing + after + value.slice(end),
    start: selectionStart,
    end: selectionStart + content.length,
  };
}
