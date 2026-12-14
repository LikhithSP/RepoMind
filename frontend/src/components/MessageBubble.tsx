import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'motion/react';
import { ExternalLink, Copy, Check, RotateCcw, Terminal } from 'lucide-react';
import { ChatMessage, SourceChunk } from '../lib/types';
import { SourcePanel } from './SourcePanel';
import { AgentActivity } from './AgentActivity';

interface MessageBubbleProps {
  message: ChatMessage;
  repoName?: string;
  onRegenerate?: () => void;
  disableActions?: boolean;
}

const CodeBlock: React.FC<{ language?: string; code: string }> = ({ language, code }) => {
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div style={{
      margin: '12px 0',
      borderRadius: '8px',
      border: '1px solid var(--border-color)',
      background: 'var(--code-bg)',
      overflow: 'hidden',
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '6px 12px',
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border-subtle)',
        fontSize: '11px',
        fontFamily: 'var(--font-mono)',
        color: 'var(--text-muted)',
      }}>
        <span style={{ textTransform: 'lowercase' }}>{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '11px',
            fontFamily: 'var(--font-sans)',
          }}
        >
          {copiedCode ? <Check size={12} color="var(--accent-emerald)" /> : <Copy size={12} />}
          <span>{copiedCode ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre style={{
        margin: 0,
        padding: '12px 14px',
        border: 'none',
        borderRadius: 0,
        background: 'transparent',
        overflowX: 'auto',
        fontSize: '12.5px',
        lineHeight: 1.6,
        color: 'var(--text-primary)',
      }}>
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  repoName = "psf/requests",
  onRegenerate,
  disableActions = false,
}) => {
  const isUser = message.role === 'user';
  const [activeCitation, setActiveCitation] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedAnswer, setCopiedAnswer] = useState(false);

  // Transform content text: normalize CJK citation brackets and replace raw file citations with clean [n] pills
  const formatContentWithCitations = (content: string, sources: SourceChunk[] = []) => {
    if (!content) return '';

    let processed = content.replace(/\r\n/g, '\n');
    // Normalize fullwidth/CJK brackets emitted by some reasoning models (e.g. 【2】 -> [2])
    processed = processed.replace(/【(\d+)】/g, '[$1]');

    const sourcePathMap: Record<string, number> = {};
    sources.forEach((s, idx) => {
      const fileName = s.file_path.split('/').pop() || s.file_path;
      sourcePathMap[s.file_path] = idx + 1;
      sourcePathMap[fileName] = idx + 1;
    });

    processed = processed.replace(/\[([a-zA-Z0-9_\-\.\/]+)(?::(\d+)(?:-(\d+))?)?\]/g, (match, path) => {
      if (/^\d+$/.test(path)) {
        return match;
      }
      const fileName = path.split('/').pop() || path;
      const foundIdx = sourcePathMap[path] || sourcePathMap[fileName];
      if (foundIdx) {
        return `[${foundIdx}]`;
      }
      return `[${path}]`;
    });

    return processed;
  };

  // Recursively convert [1], [2] tokens inside rendered Markdown nodes into clickable citation pills
  const renderWithCitations = (nodes: React.ReactNode): React.ReactNode => {
    return React.Children.map(nodes, (child) => {
      if (typeof child !== 'string') {
        return child;
      }

      const citationRegex = /\[(\d+)\]/g;
      const parts: React.ReactNode[] = [];
      let lastIndex = 0;
      let match: RegExpExecArray | null;

      while ((match = citationRegex.exec(child)) !== null) {
        if (match.index > lastIndex) {
          parts.push(child.slice(lastIndex, match.index));
        }
        const citationNum = parseInt(match[1], 10);
        const isActive = activeCitation === citationNum;

        parts.push(
          <span
            key={`${match.index}-${citationNum}`}
            onClick={() => setActiveCitation(isActive ? null : citationNum)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1px 5px',
              margin: '0 2px',
              fontSize: '11px',
              fontFamily: 'var(--font-mono)',
              fontWeight: 600,
              borderRadius: '4px',
              cursor: 'pointer',
              verticalAlign: 'baseline',
              transition: 'all 0.15s ease',
              background: isActive ? 'var(--accent-cyan)' : 'var(--accent-cyan-subtle)',
              color: isActive ? 'var(--bg-main)' : 'var(--accent-cyan)',
              border: `1px solid ${isActive ? 'var(--accent-cyan)' : 'var(--border-focus)'}`,
            }}
            title={`View source [${citationNum}]`}
          >
            {citationNum}
          </span>
        );
        lastIndex = match.index + match[0].length;
      }

      if (parts.length === 0) return child;
      if (lastIndex < child.length) {
        parts.push(child.slice(lastIndex));
      }
      return parts;
    });
  };

  const handleCopySnippet = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyAnswer = () => {
    if (!message.content) return;
    navigator.clipboard.writeText(message.content);
    setCopiedAnswer(true);
    setTimeout(() => setCopiedAnswer(false), 1800);
  };

  const activeSourceChunk = (activeCitation !== null && message.sources && message.sources[activeCitation - 1]) 
    ? message.sources[activeCitation - 1] 
    : null;

  const processedContent = isUser ? message.content : formatContentWithCitations(message.content, message.sources || []);

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          padding: '12px 24px',
          maxWidth: '900px',
          margin: '0 auto',
          width: '100%',
        }}
      >
        <div
          style={{
            maxWidth: '75%',
            background: 'var(--user-bubble-bg)',
            border: '1px solid var(--user-bubble-border)',
            borderRadius: '12px',
            padding: '11px 16px',
            color: 'var(--text-primary)',
            fontSize: '14.5px',
            lineHeight: 1.6,
            wordBreak: 'break-word',
          }}
        >
          {message.content}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      style={{
        padding: '14px 24px 26px',
        maxWidth: '900px',
        margin: '0 auto',
        width: '100%',
        position: 'relative',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', width: '100%' }}>
        {/* Clean Notion Agent Marker */}
        <div style={{
          width: '26px',
          height: '26px',
          borderRadius: '6px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          flexShrink: 0,
          marginTop: '3px',
        }}>
          <Terminal size={14} strokeWidth={2} />
        </div>

        {/* Message Body */}
        <div
          aria-busy={message.isStreaming ? 'true' : 'false'}
          style={{
            flex: 1,
            minWidth: 0,
            maxWidth: '78ch',
            color: 'var(--text-secondary)',
            lineHeight: '1.7',
            fontSize: '15px',
          }}
        >
          {/* Live Agent Activity Feed (beUI agent-activity pattern) */}
          <AgentActivity
            steps={message.agentSteps}
            trace={message.trace}
            isStreaming={Boolean(message.isStreaming)}
            hasContent={Boolean(message.content)}
          />

          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              p: ({ children }) => (
                <p style={{ marginBottom: '12px', lineHeight: 1.75, color: 'var(--text-secondary)' }}>
                  {renderWithCitations(children)}
                </p>
              ),
              h1: ({ children }) => (
                <h1 style={{
                  fontSize: '21px',
                  fontWeight: 800,
                  marginTop: '22px',
                  marginBottom: '10px',
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.025em',
                  lineHeight: 1.35,
                }}>
                  {renderWithCitations(children)}
                </h1>
              ),
              h2: ({ children }) => (
                <h2 style={{
                  fontSize: '17.5px',
                  fontWeight: 700,
                  marginTop: '20px',
                  marginBottom: '10px',
                  paddingBottom: '6px',
                  borderBottom: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.02em',
                  lineHeight: 1.4,
                }}>
                  {renderWithCitations(children)}
                </h2>
              ),
              h3: ({ children }) => (
                <h3 style={{
                  fontSize: '15px',
                  fontWeight: 600,
                  marginTop: '16px',
                  marginBottom: '8px',
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.01em',
                  lineHeight: 1.45,
                }}>
                  {renderWithCitations(children)}
                </h3>
              ),
              strong: ({ children }) => (
                <strong style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {renderWithCitations(children)}
                </strong>
              ),
              em: ({ children }) => (
                <em style={{ fontStyle: 'italic' }}>
                  {renderWithCitations(children)}
                </em>
              ),
              ul: ({ children }) => (
                <ul style={{
                  paddingLeft: '22px',
                  marginBottom: '14px',
                  lineHeight: 1.7,
                  color: 'var(--text-secondary)',
                }}>
                  {children}
                </ul>
              ),
              ol: ({ children }) => (
                <ol style={{
                  paddingLeft: '22px',
                  marginBottom: '14px',
                  lineHeight: 1.7,
                  color: 'var(--text-secondary)',
                }}>
                  {children}
                </ol>
              ),
              li: ({ children }) => (
                <li style={{ marginBottom: '6px', paddingLeft: '2px' }}>
                  {renderWithCitations(children)}
                </li>
              ),
              blockquote: ({ children }) => (
                <blockquote style={{
                  borderLeft: '3px solid var(--accent-cyan)',
                  background: 'var(--bg-surface)',
                  borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
                  padding: '10px 14px',
                  margin: '14px 0',
                  color: 'var(--text-secondary)',
                }}>
                  {children}
                </blockquote>
              ),
              hr: () => (
                <hr style={{
                  border: 'none',
                  borderTop: '1px solid var(--border-color)',
                  margin: '18px 0',
                }} />
              ),
              a: ({ href, children }) => (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    color: 'var(--accent-cyan)',
                    textDecoration: 'underline',
                    textUnderlineOffset: '2px',
                  }}
                >
                  {renderWithCitations(children)}
                </a>
              ),
              pre: ({ children }) => <>{children}</>,
              code: ({ className, children, ...props }) => {
                const match = /language-(\w+)/.exec(className || '');
                const codeStr = String(children).replace(/\n$/, '');
                const isBlock = Boolean(match) || codeStr.includes('\n');
                if (isBlock) {
                  return <CodeBlock language={match?.[1]} code={codeStr} />;
                }
                return (
                  <code
                    {...props}
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.86em',
                      color: 'var(--text-primary)',
                      background: 'var(--bg-muted)',
                      border: '1px solid var(--border-subtle)',
                      padding: '1.5px 5px',
                      borderRadius: '5px',
                      wordBreak: 'break-word',
                    }}
                  >
                    {children}
                  </code>
                );
              },
              table: ({ children }) => (
                <div style={{
                  width: '100%',
                  overflowX: 'auto',
                  margin: '14px 0',
                  borderRadius: '6px',
                  border: '1px solid var(--border-color)',
                }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '13.5px',
                    lineHeight: 1.55,
                    textAlign: 'left',
                  }}>
                    {children}
                  </table>
                </div>
              ),
              thead: ({ children }) => (
                <thead style={{
                  background: 'var(--bg-surface)',
                  borderBottom: '1px solid var(--border-color)',
                }}>
                  {children}
                </thead>
              ),
              tbody: ({ children }) => <tbody>{children}</tbody>,
              tr: ({ children }) => (
                <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  {children}
                </tr>
              ),
              th: ({ children }) => (
                <th style={{
                  padding: '10px 14px',
                  fontWeight: 600,
                  fontSize: '12.5px',
                  color: 'var(--text-primary)',
                  whiteSpace: 'nowrap',
                }}>
                  {renderWithCitations(children)}
                </th>
              ),
              td: ({ children }) => (
                <td style={{
                  padding: '9px 14px',
                  color: 'var(--text-secondary)',
                  verticalAlign: 'top',
                }}>
                  {renderWithCitations(children)}
                </td>
              ),
            }}
          >
            {processedContent}
          </ReactMarkdown>

          {/* Active Citation Floating Popover */}
          <AnimatePresence>
            {activeSourceChunk && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.99 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="glass-panel"
                style={{
                  marginTop: '12px',
                  borderRadius: 'var(--radius-md)',
                  overflow: 'hidden',
                  boxShadow: 'var(--shadow-lg)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 14px',
                  background: 'var(--bg-surface)',
                  borderBottom: '1px solid var(--border-color)',
                  fontSize: '11.5px',
                  fontFamily: 'var(--font-mono)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{
                      background: 'var(--accent-cyan)',
                      color: 'var(--bg-main)',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      fontWeight: 700,
                    }}>
                      [{activeCitation}]
                    </span>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {activeSourceChunk.file_path} (L{activeSourceChunk.start_line}–{activeSourceChunk.end_line})
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => handleCopySnippet(activeSourceChunk.text)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '11px',
                      }}
                    >
                      {copied ? <Check size={12} color="var(--accent-emerald)" /> : <Copy size={12} />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                    <a
                      href={activeSourceChunk.url || `https://github.com/${repoName}/blob/main/${activeSourceChunk.file_path}#L${activeSourceChunk.start_line}-L${activeSourceChunk.end_line}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        color: 'var(--accent-cyan)',
                        fontSize: '11px',
                        fontWeight: 500,
                      }}
                    >
                      GitHub <ExternalLink size={10} />
                    </a>
                  </div>
                </div>
                <pre style={{
                  padding: '12px 14px',
                  margin: 0,
                  maxHeight: '220px',
                  overflowY: 'auto',
                  fontSize: '12px',
                  lineHeight: 1.5,
                  background: 'var(--code-bg)',
                  border: 'none',
                  borderRadius: 0,
                }}>
                  <code>{activeSourceChunk.text}</code>
                </pre>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Streaming Indicator */}
          {message.isStreaming && message.content && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
              <span
                className="animate-pulse-slow"
                style={{
                  display: 'inline-block',
                  width: '7px',
                  height: '14px',
                  borderRadius: '2px',
                  background: 'var(--accent-cyan)',
                }}
              />
            </div>
          )}

          {message.aborted && !message.isStreaming && (
            <div style={{
              marginTop: '8px',
              fontSize: '11.5px',
              color: 'var(--text-muted)',
              fontStyle: 'italic',
            }}>
              Generation stopped.
            </div>
          )}

          {/* Bottom Sources */}
          {!message.isStreaming && message.sources && message.sources.length > 0 && (
            <div style={{ marginTop: '14px' }}>
              <SourcePanel sources={message.sources} repoName={repoName} />
            </div>
          )}

          {/* Completion Action Bar (Copy / Regenerate) */}
          {!message.isStreaming && message.content && (
            <div style={{
              marginTop: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}>
              <button
                type="button"
                onClick={handleCopyAnswer}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 9px',
                  borderRadius: '6px',
                  background: 'transparent',
                  border: '1px solid var(--border-subtle)',
                  color: copiedAnswer ? 'var(--accent-emerald)' : 'var(--text-muted)',
                  fontSize: '11.5px',
                  cursor: 'pointer',
                  transition: 'color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border-color)';
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border-subtle)';
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                {copiedAnswer ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedAnswer ? 'Copied' : 'Copy'}</span>
              </button>

              {onRegenerate && (
                <button
                  type="button"
                  disabled={disableActions}
                  onClick={onRegenerate}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 9px',
                    borderRadius: '6px',
                    background: 'transparent',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-muted)',
                    fontSize: '11.5px',
                    cursor: disableActions ? 'not-allowed' : 'pointer',
                    transition: 'color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!disableActions) {
                      e.currentTarget.style.borderColor = 'var(--border-color)';
                      e.currentTarget.style.color = 'var(--text-primary)';
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--border-subtle)';
                    e.currentTarget.style.color = 'var(--text-muted)';
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <RotateCcw size={12} />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};
