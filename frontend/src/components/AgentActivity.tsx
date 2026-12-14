'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Check,
  AlertTriangle,
  ChevronRight,
  Search,
  Sparkles,
  ShieldCheck,
  GitFork,
  Loader2,
} from 'lucide-react';
import { AgentStep, TraceInfo } from '../lib/types';

interface AgentActivityProps {
  steps?: AgentStep[];
  trace?: TraceInfo;
  isStreaming?: boolean;
  hasContent?: boolean;
}

const STEP_ICONS: Record<string, React.ReactNode> = {
  routing: <GitFork size={12} />,
  retrieval: <Search size={12} />,
  reranking: <Sparkles size={12} />,
  guardrail: <ShieldCheck size={12} />,
};

export const AgentActivity: React.FC<AgentActivityProps> = ({
  steps = [],
  trace,
  isStreaming = false,
  hasContent = false,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(isStreaming && !hasContent);

  useEffect(() => {
    if (isStreaming && !hasContent) {
      setIsOpen(true);
    } else if (!isStreaming && trace) {
      setIsOpen(false);
    }
  }, [isStreaming, hasContent, trace]);

  if (steps.length === 0 && !trace) return null;

  const activeStep = steps.find((s) => s.status === 'running');
  const completedCount = steps.filter((s) => s.status === 'done').length;

  let headerLabel = 'Activity';
  if (isStreaming && activeStep) {
    headerLabel = `${activeStep.label}…`;
  } else if (isStreaming && !hasContent) {
    headerLabel = 'Thinking…';
  } else if (isStreaming && hasContent) {
    headerLabel = 'Generating…';
  } else if (trace) {
    headerLabel = `Checked ${trace.reranked_count} sources · ${trace.latency_ms}ms`;
  } else if (completedCount > 0) {
    headerLabel = `Completed ${completedCount} steps`;
  }

  return (
    <div style={{ marginBottom: '10px', maxWidth: '660px' }}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 8px',
          borderRadius: '6px',
          background: 'transparent',
          border: 'none',
          color: 'var(--text-muted)',
          fontSize: '12.5px',
          fontWeight: 500,
          cursor: 'pointer',
          transition: 'background-color 0.12s ease, color 0.12s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--sidebar-hover)';
          e.currentTarget.style.color = 'var(--text-secondary)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = 'var(--text-muted)';
        }}
      >
        <motion.span
          animate={{ rotate: isOpen ? 90 : 0 }}
          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
          style={{ display: 'flex', alignItems: 'center' }}
        >
          <ChevronRight size={13} />
        </motion.span>

        <span style={{ display: 'flex', alignItems: 'center' }}>
          {isStreaming ? (
            <Loader2 size={12} className="agent-spin" />
          ) : trace?.guardrail_passed === false ? (
            <AlertTriangle size={12} color="var(--accent-rose)" />
          ) : (
            <Check size={12} color="var(--accent-emerald)" />
          )}
        </span>

        <span className={isStreaming ? 'agent-shimmer-text' : ''}>
          {headerLabel}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{
              marginTop: '4px',
              marginLeft: '8px',
              padding: '8px 12px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '7px',
            }}>
              {steps.map((step, idx) => {
                const isRunning = step.status === 'running';
                const isError = step.status === 'error';

                return (
                  <motion.div
                    key={step.id || idx}
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14 }}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '8px',
                    }}
                  >
                    <span style={{
                      display: 'flex',
                      alignItems: 'center',
                      marginTop: '3px',
                      color: isRunning
                        ? 'var(--text-primary)'
                        : isError
                          ? 'var(--accent-rose)'
                          : 'var(--text-muted)',
                    }}>
                      {isRunning ? (
                        <Loader2 size={12} className="agent-spin" />
                      ) : (
                        STEP_ICONS[step.id] || <Check size={12} />
                      )}
                    </span>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                      }}>
                        <span style={{
                          fontSize: '12.5px',
                          fontWeight: 500,
                          color: isRunning ? 'var(--text-primary)' : 'var(--text-secondary)',
                        }}>
                          {step.label}
                        </span>
                        {step.duration_ms !== undefined && (
                          <span style={{
                            fontSize: '11px',
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--text-muted)',
                          }}>
                            {step.duration_ms}ms
                          </span>
                        )}
                      </div>
                      {step.detail && (
                        <div style={{
                          fontSize: '11.5px',
                          color: 'var(--text-muted)',
                          lineHeight: 1.4,
                        }}>
                          {step.detail}
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}

              {trace && (
                <div style={{
                  marginTop: '2px',
                  paddingTop: '6px',
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-muted)',
                }}>
                  <span>{trace.model}</span>
                  <span>
                    {trace.intent.toUpperCase()} &middot; {trace.retrieved_count} fused &rarr; {trace.reranked_count} reranked
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
