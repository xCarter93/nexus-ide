/**
 * StreamMarkdown -- lightweight streaming-friendly markdown renderer.
 *
 * Handles basic markdown elements (headings, bold, italic, code blocks, inline code,
 * lists, links) and is safe to call on partial/streaming content without breaking layout.
 *
 * Aliased as the "streamdown" import in this codebase. A future upgrade can swap this
 * for a full markdown AST library if needed.
 */
import React, { useMemo } from 'react';

interface MarkdownProps {
  content: string;
  className?: string;
}

/** Escape HTML entities */
function esc(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Very minimal markdown-to-HTML. Handles:
 * - Fenced code blocks (```lang ... ```)
 * - Inline code (`...`)
 * - Headings (#, ##, ###)
 * - Bold (**...**)
 * - Italic (*...*)
 * - Unordered lists (- item)
 * - Ordered lists (1. item)
 * - Links [text](url)
 * - Paragraphs
 */
function markdownToHtml(raw: string): string {
  const lines = raw.split('\n');
  const out: string[] = [];
  let inCode = false;
  let codeLang = '';
  let codeLines: string[] = [];

  function flushCode() {
    const langClass = codeLang ? ` class="language-${esc(codeLang)}"` : '';
    out.push(
      `<pre class="overflow-x-auto rounded-md bg-[oklch(0.13_0.004_228.8)] p-3 text-xs leading-relaxed my-2"><code${langClass}>${codeLines.map(esc).join('\n')}</code></pre>`,
    );
    codeLines = [];
    codeLang = '';
  }

  function inlineMd(line: string): string {
    let s = esc(line);
    // inline code
    s = s.replace(/`([^`]+)`/g, '<code class="rounded bg-muted px-1 py-0.5 text-xs">$1</code>');
    // bold
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // italic
    s = s.replace(/\*(.+?)\*/g, '<em>$1</em>');
    // links
    s = s.replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      '<a href="$2" class="text-primary underline underline-offset-2" target="_blank" rel="noopener noreferrer">$1</a>',
    );
    return s;
  }

  let inUl = false;
  let inOl = false;

  for (const line of lines) {
    // Code fence
    if (line.startsWith('```')) {
      if (inCode) {
        flushCode();
        inCode = false;
      } else {
        inCode = true;
        codeLang = line.slice(3).trim();
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    // Close lists if needed
    const isUlItem = /^[-*] /.test(line);
    const isOlItem = /^\d+\. /.test(line);

    if (inUl && !isUlItem) {
      out.push('</ul>');
      inUl = false;
    }
    if (inOl && !isOlItem) {
      out.push('</ol>');
      inOl = false;
    }

    // Headings
    if (line.startsWith('### ')) {
      out.push(`<h3 class="text-sm font-semibold mt-3 mb-1">${inlineMd(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      out.push(`<h2 class="text-sm font-semibold mt-3 mb-1">${inlineMd(line.slice(3))}</h2>`);
    } else if (line.startsWith('# ')) {
      out.push(`<h1 class="text-base font-semibold mt-3 mb-1">${inlineMd(line.slice(2))}</h1>`);
    }
    // Unordered list
    else if (isUlItem) {
      if (!inUl) {
        out.push('<ul class="list-disc pl-4 my-1 space-y-0.5">');
        inUl = true;
      }
      out.push(`<li class="text-xs leading-relaxed">${inlineMd(line.replace(/^[-*] /, ''))}</li>`);
    }
    // Ordered list
    else if (isOlItem) {
      if (!inOl) {
        out.push('<ol class="list-decimal pl-4 my-1 space-y-0.5">');
        inOl = true;
      }
      out.push(`<li class="text-xs leading-relaxed">${inlineMd(line.replace(/^\d+\. /, ''))}</li>`);
    }
    // Empty line
    else if (line.trim() === '') {
      out.push('<br />');
    }
    // Paragraph
    else {
      out.push(`<p class="text-[13px] leading-relaxed my-0.5">${inlineMd(line)}</p>`);
    }
  }

  // Close any open lists
  if (inUl) out.push('</ul>');
  if (inOl) out.push('</ol>');

  // Handle unclosed code fence (streaming partial content)
  if (inCode) {
    const langClass = codeLang ? ` class="language-${esc(codeLang)}"` : '';
    out.push(
      `<pre class="overflow-x-auto rounded-md bg-[oklch(0.13_0.004_228.8)] p-3 text-xs leading-relaxed my-2"><code${langClass}>${codeLines.map(esc).join('\n')}</code></pre>`,
    );
  }

  return out.join('\n');
}

export function Markdown({ content, className }: MarkdownProps) {
  const html = useMemo(() => markdownToHtml(content), [content]);

  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export default Markdown;
