import React, { useMemo, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import hljs from 'highlight.js/lib/common';
import { Check, Copy } from 'lucide-react';
import { latexToPlainText } from '../../utils/textSanitizer';

interface FormattedMathTextProps {
  text: string;
  className?: string;
  inline?: boolean;
  interactiveInspect?: boolean;
  onInspectFormula?: (latex: string) => void;
  /** When true, always render crisp normal readable notation without KaTeX symbols */
  preferNormalText?: boolean;
}

interface ExtractedMathSegment {
  id: number;
  formula: string;
  display: boolean;
}

const MATH_TOKEN_PREFIX = 'LEARNCO_MATH_SLOT_';
const MATH_TOKEN_SUFFIX = '_END';
const MATH_TOKEN_SPLIT_RE = /(LEARNCO_MATH_SLOT_\d+_END)/g;
const MATH_TOKEN_MATCH_RE = /^LEARNCO_MATH_SLOT_(\d+)_END$/;

/**
 * Converts raw LaTeX expressions and command sequences into human-readable normal text.
 */
export function cleanLatexToNormalText(input: string): string {
  return latexToPlainText(input);
}

/**
 * Normalizes \(...\) and \[...\] to $...$ / $$...$$ outside code blocks, and wraps
 * unwrapped TeX expressions so mixed prose + LaTeX renders smoothly.
 */
function prepareLatexString(input: string): string {
  if (!input) return '';

  // Split by fenced code blocks and inline code so we never alter code samples
  const codeSegments = String(input).split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  const transformed = codeSegments
    .map((segment) => {
      if (!segment) return segment;
      if (segment.startsWith('`')) return segment;

      return segment
        .replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `$$${inner}$$`)
        .replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => `$${inner}$`);
    })
    .join('');

  if (transformed.includes('$') || transformed.includes('```')) {
    return transformed;
  }

  const hasLatexCommands = /\\(?:frac|dfrac|tfrac|sqrt|int|iint|sum|prod|lim|vec|hat|bar|overline|mathbb|mathcal|text|mathrm|mathbf|alpha|beta|gamma|delta|theta|lambda|mu|pi|sigma|omega|nabla|partial|times|cdot|leq|geq|neq|approx|equiv|rightarrow|implies|iff|binom)\b/i.test(
    transformed
  );
  if (hasLatexCommands) {
    const looksLikeProse = /\b(?:the|and|with|for|that|which|where|when|from|into|is|are|was|were|because)\b/i.test(transformed);
    if (!looksLikeProse) {
      return `$${transformed}$`;
    }
  }

  return transformed;
}

/**
 * Protects LaTeX delimiters outside code blocks/inline code with unique placeholders
 * before CommonMark parsing so underscores inside math aren't treated as emphasis.
 */
function extractMathPlaceholders(markdownInput: string): {
  sanitizedMarkdown: string;
  mathMap: Map<number, ExtractedMathSegment>;
} {
  const mathMap = new Map<number, ExtractedMathSegment>();
  let seq = 0;

  const prepared = prepareLatexString(markdownInput);
  const codeSegments = prepared.split(/(```[\s\S]*?```|`[^`\n]+`)/g);

  const sanitizedMarkdown = codeSegments
    .map((segment) => {
      if (!segment || segment.startsWith('`')) return segment;

      return segment.replace(
        /(\$\$[\s\S]*?\$\$|\$(?!\s)(?:\\.|[^$\\\n])+(?<!\s)\$)/g,
        (match) => {
          const isDisplay = match.startsWith('$$') && match.endsWith('$$') && match.length >= 4;
          const formula = isDisplay ? match.slice(2, -2).trim() : match.slice(1, -1).trim();
          // Skip currency ranges like "$5 to $10" when there are no math operators/TeX commands
          if (!isDisplay && /^\d[\d,.]*(?:\s|$)/.test(formula) && !/[\\^_={}+\-*/<>]/.test(formula)) {
            return match;
          }
          const id = seq++;
          mathMap.set(id, { id, formula, display: isDisplay });
          return `${MATH_TOKEN_PREFIX}${id}${MATH_TOKEN_SUFFIX}`;
        }
      );
    })
    .join('');

  return { sanitizedMarkdown, mathMap };
}

const CodeBlock: React.FC<{ language?: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const { highlightedHtml, detectedLang } = useMemo(() => {
    const cleanLang = (language || '').replace(/^language-/, '').trim().toLowerCase();
    try {
      if (cleanLang && hljs.getLanguage(cleanLang)) {
        const res = hljs.highlight(code, { language: cleanLang, ignoreIllegals: true });
        return { highlightedHtml: res.value, detectedLang: cleanLang };
      }
      const auto = hljs.highlightAuto(code);
      return { highlightedHtml: auto.value, detectedLang: cleanLang || auto.language || 'code' };
    } catch {
      const escaped = code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      return { highlightedHtml: escaped, detectedLang: cleanLang || 'code' };
    }
  }, [code, language]);

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="code-block-shell">
      <div className="code-block-bar">
        <span className="uppercase tracking-wider">{detectedLang}</span>
        <button type="button" onClick={handleCopyCode} aria-label="Copy code snippet">
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="code-block-pre">
        <code dangerouslySetInnerHTML={{ __html: highlightedHtml }} />
      </pre>
    </div>
  );
};

/**
 * Handles plain-text subscripts (e.g. H_2O, v_0) and superscripts (e.g. x^2, 10^-3)
 * without corrupting snake_case identifiers.
 */
const FormatPlainSubSuperscripts: React.FC<{ content: string; protectSnakeCase?: boolean }> = ({
  content,
  protectSnakeCase = false,
}) => {
  const subSupRegex = protectSnakeCase
    ? /(\^\{[^}]+\}|\^[0-9a-zA-Z+-]+|_\{[^}]+\}|(?<=[A-Za-z0-9)])_[0-9]+(?![A-Za-z_]))/g
    : /(\^\{[^}]+\}|\^[0-9a-zA-Z+-]+|_\{[^}]+\}|_[0-9a-zA-Z+-]+)/g;
  const tokens = content.split(subSupRegex);

  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;

        if (tok.startsWith('^')) {
          const supText = tok.startsWith('^{') && tok.endsWith('}') ? tok.slice(2, -1) : tok.slice(1);
          return (
            <sup key={i} className="text-[0.75em] leading-none font-semibold text-brand-text align-super ml-0.5">
              {supText}
            </sup>
          );
        }

        if (tok.startsWith('_')) {
          const subText = tok.startsWith('_{') && tok.endsWith('}') ? tok.slice(2, -1) : tok.slice(1);
          return (
            <sub key={i} className="text-[0.75em] leading-none font-medium text-ink-soft align-sub ml-0.5">
              {subText}
            </sub>
          );
        }

        return <React.Fragment key={i}>{tok}</React.Fragment>;
      })}
    </>
  );
};

/**
 * FormattedMathText converts Markdown (headings, lists, GFM tables, blockquotes),
 * syntax-highlighted code blocks, superscript/subscript notation, chemical formulas,
 * and LaTeX equations ($...$, $$...$$, \(...\), \[...\]) into crisp rendered typography.
 */
export const FormattedMathText: React.FC<FormattedMathTextProps> = React.memo(({
  text,
  className = '',
  inline = false,
  interactiveInspect = true,
  onInspectFormula,
  preferNormalText = false,
}) => {
  const handleFormulaClick = (latex: string) => {
    if (!interactiveInspect) return;
    if (onInspectFormula) {
      onInspectFormula(latex);
    } else {
      window.dispatchEvent(new CustomEvent('learnco-inspect-formula', { detail: { latex } }));
    }
  };

  const renderMathBadge = (formula: string, display: boolean, key: React.Key) => {
    try {
      const html = katex.renderToString(formula, {
        displayMode: display,
        throwOnError: true,
        // Explicit: never honor \href/\includegraphics trust commands from
        // user/AI-generated TeX (matches FormulaInspectorModal policy).
        trust: false,
      });
      return (
        <span
          key={key}
          onClick={() => handleFormulaClick(formula)}
          title={interactiveInspect ? 'Click to inspect formula invariants & dimensional units' : undefined}
          className={`${display ? 'block my-1.5 overflow-x-auto' : 'inline'} text-ink font-serif ${
            interactiveInspect
              ? display
                ? 'hover:bg-tint p-1 rounded-xl transition-colors cursor-pointer'
                : 'hover:text-brand-text cursor-pointer transition-colors'
              : ''
          }`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } catch {
      return (
        <span key={key} className="font-semibold text-brand-text">
          {cleanLatexToNormalText(formula)}
        </span>
      );
    }
  };

  const inlineRendered = useMemo(() => {
    if (!text || preferNormalText || !inline) return null;

    const processedText = prepareLatexString(text);
    const mathRegex = /(\$\$[\s\S]*?\$\$|\$[^\$\n]+?\$)/g;
    const parts = processedText.split(mathRegex);

    return parts.map((part, index) => {
      if (!part) return null;
      if (part.startsWith('$$') && part.endsWith('$$') && part.length >= 4) {
        return renderMathBadge(part.slice(2, -2).trim(), false, index);
      }
      if (part.startsWith('$') && part.endsWith('$') && part.length >= 2) {
        return renderMathBadge(part.slice(1, -1).trim(), false, index);
      }
      const cleanedRegular = /\\[a-zA-Z]+/.test(part) ? cleanLatexToNormalText(part) : part;
      return <FormatPlainSubSuperscripts key={index} content={cleanedRegular} />;
    });
  }, [text, inline, preferNormalText, interactiveInspect]);

  const markdownPrepared = useMemo(() => {
    if (!text || preferNormalText || inline) return null;
    return extractMathPlaceholders(text);
  }, [text, inline, preferNormalText]);

  if (!text) return null;

  if (preferNormalText) {
    return <span className={className}>{cleanLatexToNormalText(text)}</span>;
  }

  if (inline) {
    return <span className={`inline-math-container ${className}`}>{inlineRendered}</span>;
  }

  const { sanitizedMarkdown, mathMap } = markdownPrepared!;

  const hydrateMathChildren = (children: React.ReactNode): React.ReactNode => {
    return React.Children.map(children, (child) => {
      if (typeof child !== 'string') return child;
      if (!child.includes(MATH_TOKEN_PREFIX)) {
        const cleaned = /\\[a-zA-Z]+/.test(child) ? cleanLatexToNormalText(child) : child;
        return <FormatPlainSubSuperscripts content={cleaned} protectSnakeCase />;
      }
      const segments = child.split(MATH_TOKEN_SPLIT_RE);
      return segments.map((seg, idx) => {
        if (!seg) return null;
        const match = seg.match(MATH_TOKEN_MATCH_RE);
        if (match) {
          const entry = mathMap.get(Number(match[1]));
          if (entry) {
            return renderMathBadge(entry.formula, entry.display, `${match[1]}-${idx}`);
          }
        }
        const cleaned = /\\[a-zA-Z]+/.test(seg) ? cleanLatexToNormalText(seg) : seg;
        return <FormatPlainSubSuperscripts key={idx} content={cleaned} protectSnakeCase />;
      });
    });
  };

  return (
    <div className={`formatted-math-text ai-prose ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p>{hydrateMathChildren(children)}</p>,
          h1: ({ children }) => <h1>{hydrateMathChildren(children)}</h1>,
          h2: ({ children }) => <h2>{hydrateMathChildren(children)}</h2>,
          h3: ({ children }) => <h3>{hydrateMathChildren(children)}</h3>,
          h4: ({ children }) => <h4>{hydrateMathChildren(children)}</h4>,
          li: ({ children }) => <li>{hydrateMathChildren(children)}</li>,
          blockquote: ({ children }) => <blockquote>{hydrateMathChildren(children)}</blockquote>,
          td: ({ children }) => <td>{hydrateMathChildren(children)}</td>,
          th: ({ children }) => <th>{hydrateMathChildren(children)}</th>,
          strong: ({ children }) => <strong>{hydrateMathChildren(children)}</strong>,
          em: ({ children }) => <em>{hydrateMathChildren(children)}</em>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {hydrateMathChildren(children)}
            </a>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className: codeClassName, children }) => {
            const rawCode = String(children ?? '').replace(/\n$/, '');
            const isBlock = Boolean(codeClassName?.startsWith('language-')) || rawCode.includes('\n');
            if (isBlock) {
              return <CodeBlock language={codeClassName} code={rawCode} />;
            }
            return <code>{children}</code>;
          },
        }}
      >
        {sanitizedMarkdown}
      </ReactMarkdown>
    </div>
  );
});

FormattedMathText.displayName = 'FormattedMathText';
