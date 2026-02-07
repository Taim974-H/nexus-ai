import { useMemo } from 'react';

/**
 * Lightweight Markdown renderer — no external dependencies.
 * Supports: headings, bold, italic, inline code, code blocks,
 * unordered/ordered lists, blockquotes, horizontal rules, links, line breaks.
 */

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

// Inline markdown: bold, italic, inline code, links
function renderInline(text: string): (string | JSX.Element)[] {
  const parts: (string | JSX.Element)[] = [];
  // Pattern order matters — code first, then bold, italic, links
  const regex = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(__[^_]+__)|(_[^_]+_)|(\[([^\]]+)\]\(([^)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    // Push text before the match
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const full = match[0];
    const key = `${match.index}`;

    if (full.startsWith('`')) {
      // Inline code
      parts.push(
        <code key={key} className="px-1.5 py-0.5 rounded bg-gray-800 text-indigo-300 text-xs font-mono">
          {full.slice(1, -1)}
        </code>
      );
    } else if (full.startsWith('**') || full.startsWith('__')) {
      // Bold
      const inner = full.startsWith('**') ? full.slice(2, -2) : full.slice(2, -2);
      parts.push(<strong key={key} className="font-semibold text-white">{inner}</strong>);
    } else if (full.startsWith('*') || full.startsWith('_')) {
      // Italic
      const inner = full.slice(1, -1);
      parts.push(<em key={key} className="italic text-gray-200">{inner}</em>);
    } else if (full.startsWith('[')) {
      // Link
      const linkText = match[7];
      const href = match[8];
      parts.push(
        <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 underline">
          {linkText}
        </a>
      );
    }

    lastIndex = match.index + full.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
}

interface Block {
  type: 'heading' | 'code-block' | 'blockquote' | 'ul' | 'ol' | 'hr' | 'paragraph';
  level?: number; // heading level
  lang?: string;  // code block language
  lines: string[];
}

function parseBlocks(content: string): Block[] {
  const rawLines = content.split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const line = rawLines[i];

    // Code block (``` ... ```)
    if (line.trimStart().startsWith('```')) {
      const lang = line.trimStart().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < rawLines.length && !rawLines[i].trimStart().startsWith('```')) {
        codeLines.push(rawLines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push({ type: 'code-block', lang, lines: codeLines });
      continue;
    }

    // Heading (# ... ######)
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', level: headingMatch[1].length, lines: [headingMatch[2]] });
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      blocks.push({ type: 'hr', lines: [] });
      i++;
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < rawLines.length && rawLines[i].trimStart().startsWith('> ')) {
        quoteLines.push(rawLines[i].trimStart().slice(2));
        i++;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const listLines: string[] = [];
      while (i < rawLines.length && /^\s*[-*+]\s+/.test(rawLines[i])) {
        listLines.push(rawLines[i].replace(/^\s*[-*+]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ul', lines: listLines });
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const listLines: string[] = [];
      while (i < rawLines.length && /^\s*\d+[.)]\s+/.test(rawLines[i])) {
        listLines.push(rawLines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ol', lines: listLines });
      continue;
    }

    // Empty line — skip
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Paragraph — collect consecutive non-special lines
    const paraLines: string[] = [];
    while (
      i < rawLines.length &&
      rawLines[i].trim() !== '' &&
      !rawLines[i].trimStart().startsWith('```') &&
      !rawLines[i].match(/^#{1,6}\s+/) &&
      !rawLines[i].trimStart().startsWith('> ') &&
      !/^\s*[-*+]\s+/.test(rawLines[i]) &&
      !/^\s*\d+[.)]\s+/.test(rawLines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(rawLines[i].trim())
    ) {
      paraLines.push(rawLines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paraLines });
    }
  }

  return blocks;
}

function renderBlock(block: Block, index: number): JSX.Element {
  switch (block.type) {
    case 'heading': {
      const text = block.lines[0];
      const Tag = (`h${block.level}` as keyof JSX.IntrinsicElements);
      const sizes: Record<number, string> = {
        1: 'text-xl font-bold text-white mt-4 mb-2',
        2: 'text-lg font-semibold text-white mt-3 mb-2',
        3: 'text-base font-semibold text-gray-200 mt-3 mb-1',
        4: 'text-sm font-semibold text-gray-300 mt-2 mb-1',
        5: 'text-xs font-semibold text-gray-400 mt-2 mb-1',
        6: 'text-xs font-medium text-gray-500 mt-1 mb-1',
      };
      return (
        <Tag key={index} className={sizes[block.level ?? 3]}>
          {renderInline(text)}
        </Tag>
      );
    }

    case 'code-block':
      return (
        <pre key={index} className="rounded-lg bg-gray-900 border border-gray-800 p-3 my-2 overflow-x-auto">
          <code className="text-xs font-mono text-green-300 leading-relaxed">
            {block.lines.join('\n')}
          </code>
        </pre>
      );

    case 'blockquote':
      return (
        <blockquote key={index} className="border-l-2 border-indigo-500 pl-3 my-2 text-gray-400 italic text-sm">
          {block.lines.map((line, i) => (
            <p key={i}>{renderInline(line)}</p>
          ))}
        </blockquote>
      );

    case 'ul':
      return (
        <ul key={index} className="list-disc list-inside my-2 space-y-1 text-sm">
          {block.lines.map((line, i) => (
            <li key={i} className="text-gray-300">{renderInline(line)}</li>
          ))}
        </ul>
      );

    case 'ol':
      return (
        <ol key={index} className="list-decimal list-inside my-2 space-y-1 text-sm">
          {block.lines.map((line, i) => (
            <li key={i} className="text-gray-300">{renderInline(line)}</li>
          ))}
        </ol>
      );

    case 'hr':
      return <hr key={index} className="my-3 border-gray-700" />;

    case 'paragraph':
      return (
        <p key={index} className="text-sm leading-relaxed my-1">
          {renderInline(block.lines.join(' '))}
        </p>
      );

    default:
      return <p key={index}>{block.lines.join('\n')}</p>;
  }
}

export function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
  const blocks = useMemo(() => parseBlocks(content), [content]);

  return (
    <div className={`markdown-content ${className}`}>
      {blocks.map((block, i) => renderBlock(block, i))}
    </div>
  );
}
