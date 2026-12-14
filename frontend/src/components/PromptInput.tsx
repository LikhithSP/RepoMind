'use client';

import React, { useRef, useEffect, useId, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUp, Square, FolderGit2, Paperclip, ShieldCheck } from 'lucide-react';
import { ModelSelector } from './ModelSelector';

export type ScopeFilter = 'mixed' | 'code' | 'doc';

interface PromptInputProps {
  value: string;
  onChange: (val: string) => void;
  onSubmit: () => void;
  onStop?: () => void;
  onOpenIngest: () => void;
  isStreaming: boolean;
  provider: string;
  model: string;
  onModelChange: (provider: string, model: string) => void;
  scopeFilter: ScopeFilter;
  onScopeChange: (scope: ScopeFilter) => void;
  hasEnvGroqKey: boolean;
  userApiKey: string;
  onApiKeyChange: (key: string) => void;
  repoName?: string | null;
  indexedPoints?: number | null;
}

const SCOPES: { value: ScopeFilter; label: string }[] = [
  { value: 'mixed', label: 'Auto' },
  { value: 'code', label: 'Code' },
  { value: 'doc', label: 'Docs' },
];

export const PromptInput: React.FC<PromptInputProps> = ({
  value,
  onChange,
  onSubmit,
  onStop,
  onOpenIngest,
  isStreaming,
  provider,
  model,
  onModelChange,
  scopeFilter,
  onScopeChange,
  hasEnvGroqKey,
  userApiKey,
  onApiKeyChange,
  repoName,
  indexedPoints,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputId = useId();
  const [isFocused, setIsFocused] = useState(false);

  // Progressive enhancement fallback for browsers lacking CSS `field-sizing: content`
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content')) {
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      if (!isStreaming && value.trim()) {
        formRef.current?.requestSubmit();
      }
    }
  };

  const canSend = !isStreaming && value.trim().length > 0;

  return (
    <div style={{ width: '100%' }}>
      {/* Tucked Context Bar above the Composer Card */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '9px 16px 20px',
        marginBottom: '-12px',
        borderRadius: '16px 16px 0 0',
        background: 'var(--tray-bg)',
        border: '1px solid var(--border-subtle)',
        borderBottom: 'none',
        fontSize: '12.5px',
        color: 'var(--text-secondary)',
      }}>
        <button
          type="button"
          onClick={onOpenIngest}
          disabled={isStreaming}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            background: 'transparent',
            border: 'none',
            color: 'var(--text-primary)',
            fontSize: '12.5px',
            fontWeight: 500,
            cursor: isStreaming ? 'not-allowed' : 'pointer',
            padding: 0,
            fontFamily: 'var(--font-sans)',
          }}
        >
          <FolderGit2 size={14} color="var(--text-secondary)" />
          <span>{repoName || 'Select repository'}</span>
          {indexedPoints !== null && indexedPoints !== undefined && (
            <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
              &middot; {indexedPoints} chunks
            </span>
          )}
        </button>

        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          fontSize: '11px',
          color: 'var(--text-muted)',
          fontFamily: 'var(--font-mono)',
        }}>
          <span>AST</span>
          <span>&middot;</span>
          <span>BM25</span>
          <span>&middot;</span>
          <span>Qdrant</span>
        </div>
      </div>

      {/* Main Elevated White Composer Card */}
      <motion.form
        ref={formRef}
        layout="position"
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        onSubmit={(e) => {
          e.preventDefault();
          if (isStreaming) {
            onStop?.();
            return;
          }
          if (value.trim()) {
            onSubmit();
          }
        }}
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          background: 'var(--input-bg)',
          borderRadius: '18px',
          padding: '15px 18px 12px',
          boxShadow: isFocused
            ? '0 8px 30px var(--accent-cyan-glow), 0 0 0 1px var(--border-focus)'
            : 'var(--input-shadow)',
          transition: 'box-shadow 0.16s ease',
        }}
      >
        <label htmlFor={inputId} className="visually-hidden">
          Ask a question about {repoName || 'the repository'}
        </label>

        <textarea
          ref={textareaRef}
          id={inputId}
          className="prompt-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={
            repoName
              ? `Ask anything about ${repoName}...`
              : 'Describe what you want to explore in your codebase...'
          }
          disabled={isStreaming}
          rows={1}
          autoFocus
          style={{
            fontSize: '15px',
            padding: '3px 2px 12px',
          }}
        />

        {/* Bottom Composer Toolbar */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
        }}>
          {/* Left Controls: Ingest + Grounded indicator */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              type="button"
              onClick={onOpenIngest}
              disabled={isStreaming}
              title="Ingest or switch GitHub repository"
              aria-label="Ingest or switch repository"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: isStreaming ? 'not-allowed' : 'pointer',
                transition: 'background-color 0.12s ease, color 0.12s ease',
              }}
              onMouseEnter={(e) => {
                if (!isStreaming) {
                  e.currentTarget.style.background = 'var(--sidebar-hover)';
                  e.currentTarget.style.color = 'var(--text-primary)';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = 'var(--text-secondary)';
              }}
            >
              <Paperclip size={15} strokeWidth={1.9} />
            </button>

            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 10px',
              borderRadius: '999px',
              fontSize: '12.5px',
              fontWeight: 500,
              color: 'var(--accent-cyan)',
              background: 'var(--accent-cyan-subtle)',
            }}>
              <ShieldCheck size={13} strokeWidth={2.2} />
              <span>Grounded</span>
            </span>
          </div>

          {/* Right Controls: Model Selector + Scope Segmented Pill + Send/Stop */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <ModelSelector
              provider={provider}
              model={model}
              compact={true}
              hasEnvGroqKey={hasEnvGroqKey}
              userApiKey={userApiKey}
              onApiKeyChange={onApiKeyChange}
              onChange={onModelChange}
              disabled={isStreaming}
            />

            {/* Segmented Retrieval Scope Pill (Auto | Code | Docs) */}
            <div
              role="group"
              aria-label="Retrieval scope"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '2px',
                borderRadius: '999px',
                background: 'var(--bg-muted)',
              }}
            >
              {SCOPES.map((s) => {
                const active = scopeFilter === s.value;
                return (
                  <button
                    key={s.value}
                    type="button"
                    disabled={isStreaming}
                    onClick={() => onScopeChange(s.value)}
                    style={{
                      padding: '4px 11px',
                      borderRadius: '999px',
                      border: 'none',
                      fontSize: '12px',
                      fontWeight: active ? 600 : 500,
                      background: active ? 'var(--bg-card)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                      boxShadow: active ? '0 1px 2px rgba(15, 23, 42, 0.08)' : 'none',
                      cursor: isStreaming ? 'not-allowed' : 'pointer',
                      transition: 'all 0.14s ease',
                    }}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>

            {/* Circular Send / Stop Button */}
            <motion.button
              type={isStreaming ? 'button' : 'submit'}
              onClick={isStreaming ? onStop : undefined}
              disabled={!isStreaming && !canSend}
              whileTap={isStreaming || canSend ? { scale: 0.93 } : undefined}
              aria-label={isStreaming ? 'Stop generating' : 'Send message'}
              title={isStreaming ? 'Stop generating' : 'Send message (Enter)'}
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '50%',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isStreaming || canSend ? 'pointer' : 'default',
                background: isStreaming
                  ? 'var(--text-primary)'
                  : canSend
                    ? 'var(--text-primary)'
                    : 'var(--bg-muted)',
                color: isStreaming || canSend ? 'var(--bg-main)' : 'var(--text-muted)',
                transition: 'background-color 0.14s ease, color 0.14s ease',
              }}
            >
              <AnimatePresence mode="wait" initial={false}>
                {isStreaming ? (
                  <motion.span
                    key="stop"
                    initial={{ opacity: 0, scale: 0.75 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.75 }}
                    transition={{ duration: 0.12 }}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Square size={10} fill="currentColor" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="send"
                    initial={{ opacity: 0, scale: 0.75 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.75 }}
                    transition={{ duration: 0.12 }}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <ArrowUp size={15} strokeWidth={2.3} />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </motion.form>
    </div>
  );
};
