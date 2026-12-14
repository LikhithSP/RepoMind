'use client';

import React, { useState, useRef, useEffect } from 'react';
import { MotionConfig, motion } from 'motion/react';
import {
  Terminal,
  Sun,
  Moon,
  PanelLeft,
  FolderGit2,
  SquarePen,
  Github,
  ChevronDown,
} from 'lucide-react';
import { ChatMessage, ChatSession, AgentStep } from '../lib/types';
import { MessageBubble } from '../components/MessageBubble';
import { MessageScroller } from '../components/MessageScroller';
import { PromptInput, ScopeFilter } from '../components/PromptInput';
import { HeroCluster } from '../components/HeroCluster';
import { ExampleChips } from '../components/ExampleChips';
import { RepoIngestModal } from '../components/RepoIngestModal';
import { Sidebar } from '../components/Sidebar';

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [provider, setProvider] = useState('groq');
  const [model, setModel] = useState('qwen/qwen3.8-27b');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('mixed');
  const [repoName, setRepoName] = useState<string | null>(null);
  const [commitSha, setCommitSha] = useState<string | null>(null);
  const [indexedPoints, setIndexedPoints] = useState<number | null>(null);
  const [isIngestOpen, setIsIngestOpen] = useState(false);
  const [hasEnvGroqKey, setHasEnvGroqKey] = useState(false);
  const [userApiKey, setUserApiKey] = useState('');
  const abortControllerRef = useRef<AbortController | null>(null);

  // Check backend health, .env GROQ key status, and active indexed repo on load
  useEffect(() => {
    fetch('http://localhost:8000/health')
      .then((res) => res.json())
      .then((data) => {
        if (data.has_groq_key) {
          setHasEnvGroqKey(true);
        }
        if (data.repo_name && data.indexed_points > 0) {
          setRepoName((prev) => prev || data.repo_name);
          setCommitSha((prev) => prev || data.commit_sha || null);
          setIndexedPoints((prev) => (prev !== null ? prev : data.indexed_points));
        }
      })
      .catch(() => {});

    try {
      const savedKey = localStorage.getItem('repomind_user_groq_key') || '';
      setUserApiKey(savedKey);
    } catch (_) {}
  }, []);

  // Sidebar & Chat Sessions Cache State
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

  // Load chat sessions from localStorage cache on initial load
  useEffect(() => {
    try {
      const cached = localStorage.getItem('repomind_chat_sessions');
      if (cached) {
        const parsed: ChatSession[] = JSON.parse(cached);
        setSessions(parsed);
      }
    } catch (_) {}
  }, []);

  // Save sessions to localStorage whenever sessions state changes
  const saveSessionsToCache = (newSessions: ChatSession[]) => {
    setSessions(newSessions);
    try {
      localStorage.setItem('repomind_chat_sessions', JSON.stringify(newSessions));
    } catch (_) {}
  };

  // Switch to or load an existing session from history
  const handleSelectSession = (sessionId: string) => {
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;
    setCurrentSessionId(session.id);
    setMessages(session.messages || []);
    if (session.repoName) setRepoName(session.repoName);
    if (session.commitSha) setCommitSha(session.commitSha);
  };

  // Start fresh chat session
  const handleNewChat = () => {
    setCurrentSessionId(null);
    setMessages([]);
    setInput('');
  };

  // Delete an individual chat session
  const handleDeleteSession = (sessionId: string) => {
    const updated = sessions.filter((s) => s.id !== sessionId);
    saveSessionsToCache(updated);
    if (currentSessionId === sessionId) {
      handleNewChat();
    }
  };

  // Clear all chat sessions
  const handleClearAllSessions = () => {
    saveSessionsToCache([]);
    handleNewChat();
  };

  // Initialize theme from localStorage or default to light studio theme
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('repomind_theme') as 'dark' | 'light' | null;
      const initial = savedTheme || 'light';
      setTheme(initial);
      document.documentElement.setAttribute('data-theme', initial);
    } catch (_) {}
  }, []);

  // For first-time users, automatically show the ingest repository popup
  useEffect(() => {
    try {
      const hasVisited = localStorage.getItem('repomind_has_visited');
      const savedRepo = localStorage.getItem('coderag_custom_repo');
      if (!hasVisited || !savedRepo) {
        setIsIngestOpen(true);
        localStorage.setItem('repomind_has_visited', 'true');
      }
    } catch (_) {}
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    try {
      localStorage.setItem('repomind_theme', nextTheme);
    } catch (_) {}
  };

  // Load custom repository chosen by the user from localStorage
  useEffect(() => {
    try {
      const savedRepo = localStorage.getItem('coderag_custom_repo');
      if (savedRepo) {
        const parsed = JSON.parse(savedRepo);
        if (parsed.repoName) setRepoName(parsed.repoName);
        if (parsed.commitSha) setCommitSha(parsed.commitSha);
        if (parsed.indexedPoints !== undefined) setIndexedPoints(parsed.indexedPoints);
      }
    } catch (_) {}
  }, []);

  const handleStopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  const handleSubmit = async (queryText?: string) => {
    const query = (queryText || input).trim();
    if (!query || isStreaming) return;

    if (!repoName) {
      setIsIngestOpen(true);
      return;
    }

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: query,
    };

    const assistantPlaceholderId = (Date.now() + 1).toString();
    const assistantMessage: ChatMessage = {
      id: assistantPlaceholderId,
      role: 'assistant',
      content: '',
      agentSteps: [],
      isStreaming: true,
    };

    setMessages((prev) => [...prev, userMessage, assistantMessage]);
    if (!queryText) setInput('');
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('http://localhost:8000/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          query,
          provider,
          model,
          filter_type: scopeFilter === 'mixed' ? undefined : scopeFilter,
          top_k: 5,
          api_key: userApiKey || undefined,
        }),
      });

      if (!response.body) {
        throw new Error('No readable body');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() || '';

        for (const block of blocks) {
          if (!block.trim()) continue;
          const blockLines = block.split(/\r?\n/);
          let eventType = '';
          let eventData = '';

          for (const line of blockLines) {
            const trimmedLine = line.trim();
            if (trimmedLine.startsWith('event:')) {
              eventType = trimmedLine.replace('event:', '').trim();
            } else if (trimmedLine.startsWith('data:')) {
              const dataIdx = line.indexOf('data:');
              eventData = line.slice(dataIdx + 5).trim();
            }
          }

          if (eventType === 'agent_step' && eventData) {
            try {
              const step: AgentStep = JSON.parse(eventData);
              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== assistantPlaceholderId) return msg;
                  const existing = msg.agentSteps || [];
                  const idx = existing.findIndex((s) => s.id === step.id);
                  const nextSteps =
                    idx >= 0
                      ? existing.map((s, i) => (i === idx ? step : s))
                      : [...existing, step];
                  return { ...msg, agentSteps: nextSteps, isStreaming: true };
                })
              );
            } catch (_) {}
          } else if (eventType === 'status' && eventData) {
            try {
              const parsed = JSON.parse(eventData);
              if (parsed.sources) {
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === assistantPlaceholderId
                      ? { ...msg, sources: parsed.sources }
                      : msg
                  )
                );
              }
            } catch (_) {}
          } else if (eventType === 'token' && eventData) {
            try {
              const parsed = JSON.parse(eventData);
              const tokenText = parsed.token || '';
              accumulatedContent += tokenText;
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantPlaceholderId
                    ? { ...msg, content: accumulatedContent, isStreaming: true }
                    : msg
                )
              );
            } catch (_) {}
          } else if (eventType === 'done' && eventData) {
            try {
              const parsed = JSON.parse(eventData);
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantPlaceholderId
                    ? {
                        ...msg,
                        content: parsed.answer || accumulatedContent,
                        sources: parsed.sources || msg.sources || [],
                        trace: parsed.trace,
                        isStreaming: false,
                      }
                    : msg
                )
              );
            } catch (_) {}
          }
        }
      }

      // Sync finalized conversation into chat session cache
      setMessages((prev) => {
        const finalized = prev.map((msg) =>
          msg.id === assistantPlaceholderId
            ? { ...msg, isStreaming: false }
            : msg
        );

        const now = Date.now();
        const firstUserMsg = finalized.find((m) => m.role === 'user');
        const sessionTitle = firstUserMsg ? firstUserMsg.content.slice(0, 42) + (firstUserMsg.content.length > 42 ? '...' : '') : 'New Session';

        let targetId = currentSessionId;
        if (!targetId) {
          targetId = `session_${now}`;
          setCurrentSessionId(targetId);
        }

        setSessions((prevSessions) => {
          const existingIdx = prevSessions.findIndex((s) => s.id === targetId);
          let updated: ChatSession[];
          if (existingIdx >= 0) {
            updated = [...prevSessions];
            updated[existingIdx] = {
              ...updated[existingIdx],
              messages: finalized,
              repoName: repoName || updated[existingIdx].repoName,
              commitSha: commitSha || updated[existingIdx].commitSha,
              updatedAt: now,
            };
          } else {
            const newSession: ChatSession = {
              id: targetId!,
              title: sessionTitle,
              repoName: repoName,
              commitSha: commitSha,
              messages: finalized,
              createdAt: now,
              updatedAt: now,
            };
            updated = [newSession, ...prevSessions];
          }

          try {
            localStorage.setItem('repomind_chat_sessions', JSON.stringify(updated));
          } catch (_) {}

          return updated;
        });

        return finalized;
      });
    } catch (err) {
      const isAbort = (err as Error).name === 'AbortError';
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantPlaceholderId
            ? {
                ...msg,
                content: isAbort
                  ? msg.content
                  : `Error communicating with CodeRAG backend: ${(err as Error).message}. Ensure \`uvicorn coderag.api:app\` is running on port 8000.`,
                isStreaming: false,
                aborted: isAbort,
              }
            : msg
        )
      );
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleRegenerate = (assistantMsgId: string) => {
    if (isStreaming) return;
    const idx = messages.findIndex((m) => m.id === assistantMsgId);
    if (idx <= 0) return;
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        handleSubmit(messages[i].content);
        break;
      }
    }
  };

  const hasStartedChat = messages.length > 0;

  return (
    <MotionConfig reducedMotion="user">
    <div style={{ display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden' }}>
      {/* Frosted Studio Sidebar */}
      <Sidebar
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onOpenIngest={() => setIsIngestOpen(true)}
        onDeleteSession={handleDeleteSession}
        onClearAll={handleClearAllSessions}
        repoName={repoName}
        indexedPoints={indexedPoints}
      />

      {/* Main Content Column */}
      <div
        className={hasStartedChat ? "ambient-bg chat-active" : "ambient-bg"}
        style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', minWidth: 0 }}
      >
        {/* Airy Minimal Top Header */}
        <header style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: '52px',
          padding: '0 22px',
          background: 'var(--bg-main)',
          flexShrink: 0,
          zIndex: 10,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            {!isSidebarOpen && (
              <button
                onClick={() => setIsSidebarOpen(true)}
                title="Open sidebar"
                aria-label="Open sidebar"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '28px',
                  height: '28px',
                  borderRadius: '6px',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  transition: 'background-color 0.12s ease, color 0.12s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--sidebar-hover)';
                  e.currentTarget.style.color = 'var(--text-primary)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = 'var(--text-muted)';
                }}
              >
                <PanelLeft size={16} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsIngestOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '4px 8px',
                borderRadius: '7px',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: '13.5px',
                fontWeight: 600,
                cursor: 'pointer',
                minWidth: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--sidebar-hover)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <Terminal size={14} strokeWidth={2} color="var(--text-secondary)" />
              <span style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '280px',
              }}>
                {repoName ? `${repoName} Exploration` : 'RepoMind Studio'}
              </span>
              <ChevronDown size={13} color="var(--text-muted)" />
            </button>
          </div>
        </header>

        {/* Ingest Modal */}
        <RepoIngestModal
          isOpen={isIngestOpen}
          onClose={() => setIsIngestOpen(false)}
          onSuccess={(newName, newSha, count) => {
            setRepoName(newName);
            setCommitSha(newSha);
            setIndexedPoints(count);
            setMessages([]);
            try {
              localStorage.setItem('coderag_custom_repo', JSON.stringify({
                repoName: newName,
                commitSha: newSha,
                indexedPoints: count
              }));
            } catch (_) {}
          }}
        />

        {/* Main Workspace Body */}
        <main style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {messages.length === 0 ? (
            <div style={{
              margin: 'auto',
              padding: '16px 24px 28px',
              maxWidth: '820px',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
            }}>
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}
              >
                <HeroCluster />

                <h1 style={{
                  fontSize: '28px',
                  fontWeight: 600,
                  marginBottom: '30px',
                  letterSpacing: '-0.025em',
                  color: 'var(--text-primary)',
                  lineHeight: 1.25,
                }}>
                  {repoName ? `What are we exploring in ${repoName}?` : 'What are we exploring today?'}
                </h1>

                <ExampleChips
                  onSelect={(prompt) => handleSubmit(prompt)}
                  disabled={isStreaming}
                  repoName={repoName}
                />
              </motion.div>
            </div>
          ) : (
            <MessageScroller
              scrollKey={`${messages.length}-${messages[messages.length - 1]?.content.length || 0}-${messages[messages.length - 1]?.agentSteps?.length || 0}`}
              isStreaming={isStreaming}
            >
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  repoName={repoName || undefined}
                  onRegenerate={msg.role === 'assistant' ? () => handleRegenerate(msg.id) : undefined}
                  disableActions={isStreaming}
                />
              ))}
            </MessageScroller>
          )}
        </main>

        {/* Bottom-Anchored Layered Composer (persistent on both empty and active states) */}
        <div style={{
          padding: hasStartedChat ? '4px 24px 30px' : '4px 24px 52px',
          background: 'transparent',
          flexShrink: 0,
        }}>
          <div style={{ maxWidth: '820px', margin: '0 auto' }}>
            <PromptInput
              value={input}
              onChange={setInput}
              onSubmit={() => handleSubmit()}
              onStop={handleStopStreaming}
              onOpenIngest={() => setIsIngestOpen(true)}
              isStreaming={isStreaming}
              provider={provider}
              model={model}
              onModelChange={(p, m) => {
                setProvider(p);
                setModel(m);
              }}
              scopeFilter={scopeFilter}
              onScopeChange={setScopeFilter}
              hasEnvGroqKey={hasEnvGroqKey}
              userApiKey={userApiKey}
              onApiKeyChange={setUserApiKey}
              repoName={repoName}
              indexedPoints={indexedPoints}
            />
          </div>
        </div>
      </div>

      {/* Slim Right Utility Rail */}
      <aside
        aria-label="Workspace tools"
        style={{
          width: '48px',
          minWidth: '48px',
          height: '100%',
          background: 'var(--bg-main)',
          borderLeft: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          paddingTop: '12px',
          gap: '8px',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={toggleTheme}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '7px',
            border: 'none',
            background: 'transparent',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background-color 0.12s ease, color 0.12s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--sidebar-hover)';
            e.currentTarget.style.color = 'var(--text-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = 'var(--text-secondary)';
          }}
        >
          {theme === 'dark' ? <Sun size={15} strokeWidth={1.85} /> : <Moon size={15} strokeWidth={1.85} />}
        </button>

        <button
          type="button"
          onClick={handleNewChat}
          title="New chat"
          aria-label="New chat"
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '7px',
            border: 'none',
            background: 'transparent',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background-color 0.12s ease, color 0.12s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--sidebar-hover)';
            e.currentTarget.style.color = 'var(--text-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = 'var(--text-secondary)';
          }}
        >
          <SquarePen size={15} strokeWidth={1.85} />
        </button>

        <button
          type="button"
          onClick={() => setIsIngestOpen(true)}
          title="Ingest or switch repository"
          aria-label="Ingest or switch repository"
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '7px',
            border: 'none',
            background: 'transparent',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background-color 0.12s ease, color 0.12s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--sidebar-hover)';
            e.currentTarget.style.color = 'var(--text-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = 'var(--text-secondary)';
          }}
        >
          <FolderGit2 size={15} strokeWidth={1.85} />
        </button>

        <a
          href="https://github.com/LikhithSP/RepoMind"
          target="_blank"
          rel="noreferrer"
          title="View on GitHub"
          aria-label="View RepoMind on GitHub"
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '7px',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background-color 0.12s ease, color 0.12s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--sidebar-hover)';
            e.currentTarget.style.color = 'var(--text-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = 'var(--text-secondary)';
          }}
        >
          <Github size={15} strokeWidth={1.85} />
        </a>
      </aside>
    </div>
    </MotionConfig>
  );
}
