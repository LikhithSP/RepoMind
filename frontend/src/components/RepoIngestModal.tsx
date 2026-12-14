'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  GitPullRequest,
  CheckCircle2,
  AlertCircle,
  X,
  GitBranch,
  Cpu,
  Zap,
  PackageCheck,
  Database,
  Loader2,
} from 'lucide-react';

interface RepoIngestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (repoName: string, commitSha: string, totalChunks: number) => void;
}

type Stage = 'idle' | 'cloning' | 'chunking' | 'indexing' | 'embedding' | 'storing' | 'done' | 'error';

interface ProgressState {
  stage: Stage;
  message: string;
  progress: number;
}

const STAGE_META: Record<string, { label: string; icon: React.ReactNode }> = {
  cloning:   { label: 'Clone',  icon: <GitBranch size={12} /> },
  chunking:  { label: 'AST',    icon: <Cpu size={12} /> },
  indexing:  { label: 'BM25',   icon: <Zap size={12} /> },
  embedding: { label: 'Embed',  icon: <PackageCheck size={12} /> },
  storing:   { label: 'Qdrant', icon: <Database size={12} /> },
  done:      { label: 'Done',   icon: <CheckCircle2 size={12} /> },
  error:     { label: 'Error',  icon: <AlertCircle size={12} /> },
};

const PIPELINE_STAGES: Stage[] = ['cloning', 'chunking', 'indexing', 'embedding', 'storing', 'done'];

export const RepoIngestModal: React.FC<RepoIngestModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [repoUrl, setRepoUrl] = useState('');
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [progress, setProgress] = useState<ProgressState>({ stage: 'idle', message: '', progress: 0 });
  const [logs, setLogs] = useState<string[]>([]);
  const readerRef = useRef<ReadableStreamDefaultReader | null>(null);
  const isRunning = progress.stage !== 'idle' && progress.stage !== 'done' && progress.stage !== 'error';

  const handleClose = () => {
    if (isRunning) return;
    readerRef.current?.cancel().catch(() => {});
    readerRef.current = null;
    setProgress({ stage: 'idle', message: '', progress: 0 });
    setLogs([]);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRunning) {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isRunning]);

  const addLog = (msg: string) => setLogs((prev) => [...prev.slice(-7), msg]);

  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = repoUrl.trim();
    if (!trimmed || isRunning) return;

    setProgress({ stage: 'cloning', message: 'Starting repository ingestion…', progress: 5 });
    setLogs([]);

    try {
      const res = await fetch('http://localhost:8000/reindex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo_url: trimmed }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || `Server error: ${res.status}`);
      }

      const reader = res.body.getReader();
      readerRef.current = reader;
      const decoder = new TextDecoder();
      let buffer = '';

      const processBlock = (block: string) => {
        if (!block.trim()) return;
        const lines = block.split(/\r?\n/);
        let eventType = '';
        let eventData = '';

        for (const line of lines) {
          if (line.startsWith('event:')) eventType = line.slice(6).trim();
          else if (line.startsWith('data:')) eventData = line.slice(5).trim();
        }

        if (!eventData) return;

        try {
          const parsed = JSON.parse(eventData);
          const stage = (parsed.stage || eventType || 'cloning') as Stage;
          const message = parsed.message || '';
          const pct = parsed.progress || 0;

          setProgress({ stage, message, progress: pct });
          addLog(message);

          if (stage === 'done') {
            const total = parsed.chunks_ingested?.total || 0;
            const sha = (parsed.commit_sha || '').slice(0, 7);
            const repoName = parsed.repo_name || trimmed.split('/').pop() || 'repo';
            onSuccess(repoName, sha, total);
            setTimeout(() => {
              readerRef.current = null;
              setProgress({ stage: 'idle', message: '', progress: 0 });
              setLogs([]);
              onClose();
            }, 1800);
          }
        } catch (_) {}
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() || '';

        for (const block of blocks) {
          processBlock(block);
        }
      }

      if (buffer.trim()) {
        processBlock(buffer);
      }
    } catch (err) {
      const msg = (err as Error).message || 'Connection failed';
      setProgress({ stage: 'error', message: msg, progress: 0 });
      addLog(`Error: ${msg}`);
    }
  };

  const currentStageIdx = PIPELINE_STAGES.indexOf(progress.stage as Stage);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={handleClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.32)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px',
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ingest-dialog-title"
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '510px',
              padding: '24px',
              boxShadow: 'var(--shadow-lg)',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: '#E0F2FE',
                  color: '#0C4A6E',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <GitPullRequest size={18} strokeWidth={2} />
                </div>
                <div>
                  <h2
                    id="ingest-dialog-title"
                    style={{
                      fontSize: '16.5px',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      margin: 0,
                      letterSpacing: '-0.015em',
                    }}
                  >
                    Ingest GitHub Repository
                  </h2>
                  <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
                    Clone, parse AST chunks, and build hybrid search index
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                disabled={isRunning}
                aria-label="Close modal"
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '7px',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: isRunning ? 'not-allowed' : 'pointer',
                  opacity: isRunning ? 0.4 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background-color 0.12s ease, color 0.12s ease',
                }}
                onMouseEnter={(e) => {
                  if (!isRunning) {
                    e.currentTarget.style.background = 'var(--sidebar-hover)';
                    e.currentTarget.style.color = 'var(--text-primary)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = 'var(--text-muted)';
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* URL Form */}
            {!isRunning && progress.stage === 'idle' && (
              <form onSubmit={handleIngest} style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label
                    htmlFor="repo-url-input"
                    style={{
                      display: 'block',
                      fontSize: '12.5px',
                      fontWeight: 500,
                      color: 'var(--text-secondary)',
                      marginBottom: '6px',
                    }}
                  >
                    Repository URL
                  </label>
                  <input
                    id="repo-url-input"
                    type="text"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    onFocus={() => setIsInputFocused(true)}
                    onBlur={() => setIsInputFocused(false)}
                    placeholder="https://github.com/owner/repository"
                    autoFocus
                    style={{
                      width: '100%',
                      background: 'var(--bg-surface)',
                      border: `1px solid ${isInputFocused ? 'var(--border-focus)' : 'var(--border-color)'}`,
                      borderRadius: '10px',
                      padding: '10px 13px',
                      color: 'var(--text-primary)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '13px',
                      outline: 'none',
                      boxSizing: 'border-box',
                      transition: 'border-color 0.15s ease',
                    }}
                  />
                </div>

                {/* Subtle quick suggestions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Examples:</span>
                  {['https://github.com/psf/requests', 'https://github.com/encode/httpx'].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setRepoUrl(sample)}
                      style={{
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '999px',
                        padding: '3px 9px',
                        fontSize: '11.5px',
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                      }}
                    >
                      {sample.replace('https://github.com/', '')}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                  <button
                    type="button"
                    onClick={handleClose}
                    style={{
                      background: 'transparent',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-secondary)',
                      borderRadius: '9px',
                      padding: '8px 15px',
                      fontSize: '13px',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!repoUrl.trim()}
                    style={{
                      background: repoUrl.trim() ? 'var(--text-primary)' : 'var(--bg-muted)',
                      color: repoUrl.trim() ? 'var(--bg-main)' : 'var(--text-muted)',
                      border: 'none',
                      borderRadius: '9px',
                      padding: '8px 18px',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: repoUrl.trim() ? 'pointer' : 'not-allowed',
                      transition: 'opacity 0.15s ease',
                    }}
                  >
                    Ingest &amp; Index
                  </button>
                </div>
              </form>
            )}

            {/* Progress View */}
            {progress.stage !== 'idle' && (
              <div style={{ marginTop: '20px' }}>
                <div style={{ display: 'flex', gap: '6px', marginBottom: '14px', flexWrap: 'wrap' }}>
                  {PIPELINE_STAGES.filter((s) => s !== 'done').map((stage, idx) => {
                    const meta = STAGE_META[stage];
                    const isPast = currentStageIdx > idx;
                    const isCurrent = progress.stage === stage;
                    return (
                      <div
                        key={stage}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '11.5px',
                          fontWeight: 500,
                          border: `1px solid ${
                            isCurrent
                              ? 'var(--border-focus)'
                              : isPast
                                ? 'rgba(16, 185, 129, 0.35)'
                                : 'var(--border-color)'
                          }`,
                          background: isCurrent
                            ? 'var(--accent-cyan-subtle)'
                            : isPast
                              ? 'var(--accent-emerald-subtle)'
                              : 'var(--bg-surface)',
                          color: isCurrent
                            ? 'var(--accent-cyan)'
                            : isPast
                              ? 'var(--accent-emerald)'
                              : 'var(--text-muted)',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        {isPast ? (
                          <CheckCircle2 size={12} />
                        ) : isCurrent ? (
                          <Loader2 size={12} className="agent-spin" />
                        ) : (
                          meta.icon
                        )}
                        <span>{meta.label}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Progress Bar */}
                <div style={{
                  height: '5px',
                  background: 'var(--bg-muted)',
                  borderRadius: '999px',
                  overflow: 'hidden',
                  marginBottom: '10px',
                }}>
                  <div style={{
                    height: '100%',
                    width: `${progress.progress}%`,
                    background: progress.stage === 'error'
                      ? 'var(--accent-rose)'
                      : progress.stage === 'done'
                        ? 'var(--accent-emerald)'
                        : 'var(--accent-cyan)',
                    borderRadius: '999px',
                    transition: 'width 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
                  }} />
                </div>

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '12px',
                  fontSize: '12.5px',
                }}>
                  <span style={{
                    color: progress.stage === 'error'
                      ? 'var(--accent-rose)'
                      : progress.stage === 'done'
                        ? 'var(--accent-emerald)'
                        : 'var(--text-secondary)',
                    fontWeight: 500,
                  }}>
                    {progress.message}
                  </span>
                  <span style={{ fontSize: '11.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                    {progress.progress}%
                  </span>
                </div>

                {logs.length > 0 && (
                  <div style={{
                    background: 'var(--bg-surface)',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    padding: '10px 12px',
                    maxHeight: '116px',
                    overflowY: 'auto',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11.5px',
                    color: 'var(--text-muted)',
                    lineHeight: 1.65,
                  }}>
                    {logs.map((log, i) => (
                      <div
                        key={i}
                        style={{
                          color: i === logs.length - 1 ? 'var(--text-primary)' : 'var(--text-muted)',
                          fontWeight: i === logs.length - 1 ? 500 : 400,
                        }}
                      >
                        <span style={{ color: 'var(--accent-cyan)', marginRight: '6px' }}>&rsaquo;</span>
                        {log}
                      </div>
                    ))}
                  </div>
                )}

                {(progress.stage === 'done' || progress.stage === 'error') && (
                  <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    {progress.stage === 'error' && (
                      <button
                        type="button"
                        onClick={() => {
                          setProgress({ stage: 'idle', message: '', progress: 0 });
                          setLogs([]);
                        }}
                        style={{
                          background: 'rgba(225, 29, 72, 0.1)',
                          border: '1px solid rgba(225, 29, 72, 0.25)',
                          color: 'var(--accent-rose)',
                          borderRadius: '8px',
                          padding: '7px 14px',
                          fontSize: '12.5px',
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        Try again
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleClose}
                      style={{
                        background: progress.stage === 'done' ? 'var(--accent-emerald)' : 'transparent',
                        color: progress.stage === 'done' ? '#ffffff' : 'var(--text-secondary)',
                        border: progress.stage === 'done' ? 'none' : '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '7px 16px',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {progress.stage === 'done' ? 'Done' : 'Close'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
