'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Trash2,
  MoreHorizontal,
  Search,
  PlusSquare,
  FolderGit2,
  Activity,
  PanelLeftClose,
  Circle,
  X,
  ChevronDown,
} from 'lucide-react';
import { ChatSession } from '../lib/types';

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  sessions: ChatSession[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onOpenIngest: () => void;
  onDeleteSession: (id: string) => void;
  onClearAll: () => void;
  repoName?: string | null;
  indexedPoints?: number | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onToggle,
  sessions,
  currentSessionId,
  onSelectSession,
  onNewChat,
  onOpenIngest,
  onDeleteSession,
  onClearAll,
  repoName,
  indexedPoints,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!activeMenuId) return;
    const handleClose = () => setActiveMenuId(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMenuId(null);
    };
    window.addEventListener('click', handleClose);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('keydown', handleKey);
    };
  }, [activeMenuId]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        (s.title || '').toLowerCase().includes(q) ||
        (s.repoName || '').toLowerCase().includes(q)
    );
  }, [sessions, searchQuery]);

  return (
    <aside
      aria-label="Workspace sidebar"
      style={{
        width: isOpen ? '272px' : '0px',
        minWidth: isOpen ? '272px' : '0px',
        height: '100%',
        background: 'var(--sidebar-bg)',
        borderRight: isOpen ? '1px solid var(--sidebar-border)' : 'none',
        display: 'flex',
        flexDirection: 'column',
        transition: 'width 0.22s cubic-bezier(0.16, 1, 0.3, 1), min-width 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
        overflow: 'hidden',
        zIndex: 30,
        position: 'relative',
        userSelect: 'none',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <div style={{ width: '272px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        {/* Top Workspace Header */}
        <div style={{
          height: '52px',
          padding: '0 12px 0 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
            <span style={{
              fontSize: '14.5px',
              fontWeight: 600,
              color: 'var(--sidebar-text)',
              letterSpacing: '-0.01em',
              whiteSpace: 'nowrap',
            }}>
              RepoMind
            </span>
            <ChevronDown size={14} color="var(--sidebar-faint)" />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              title="Search chats"
              aria-label="Search chats"
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '6px',
                border: 'none',
                background: searchOpen ? 'var(--sidebar-active)' : 'transparent',
                color: 'var(--sidebar-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'background-color 0.12s ease',
              }}
            >
              <Search size={14} strokeWidth={1.9} />
            </button>
            <button
              type="button"
              onClick={onToggle}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '6px',
                border: 'none',
                background: 'transparent',
                color: 'var(--sidebar-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'background-color 0.12s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--sidebar-hover)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <PanelLeftClose size={14} strokeWidth={1.9} />
            </button>
          </div>
        </div>

        {/* Collapsible Quick Search Bar */}
        <AnimatePresence initial={false}>
          {searchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.15 }}
              style={{ overflow: 'hidden', padding: '0 10px 6px' }}
            >
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                height: '30px',
                padding: '0 9px',
                borderRadius: '8px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}>
                <Search size={12} color="var(--sidebar-faint)" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter chats…"
                  autoFocus
                  style={{
                    flex: 1,
                    minWidth: 0,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--sidebar-text)',
                    fontSize: '12.5px',
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--sidebar-faint)',
                      cursor: 'pointer',
                      display: 'flex',
                    }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Primary Workspace Navigation */}
        <div style={{ padding: '2px 12px 12px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <button
            type="button"
            onClick={onNewChat}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              width: '100%',
              height: '35px',
              padding: '0 10px',
              borderRadius: '8px',
              background: currentSessionId === null ? 'var(--sidebar-active)' : 'transparent',
              border: 'none',
              color: 'var(--sidebar-text)',
              fontSize: '14px',
              fontWeight: 500,
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'background-color 0.12s ease',
            }}
            onMouseEnter={(e) => {
              if (currentSessionId !== null) e.currentTarget.style.backgroundColor = 'var(--sidebar-hover)';
            }}
            onMouseLeave={(e) => {
              if (currentSessionId !== null) e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <PlusSquare size={16} strokeWidth={1.8} color="var(--sidebar-muted)" />
            <span>New</span>
          </button>

          <button
            type="button"
            onClick={onOpenIngest}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              width: '100%',
              height: '35px',
              padding: '0 10px',
              borderRadius: '8px',
              background: 'transparent',
              border: 'none',
              color: 'var(--sidebar-muted)',
              fontSize: '14px',
              fontWeight: 500,
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'background-color 0.12s ease, color 0.12s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--sidebar-hover)';
              e.currentTarget.style.color = 'var(--sidebar-text)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = 'var(--sidebar-muted)';
            }}
          >
            <FolderGit2 size={16} strokeWidth={1.8} />
            <span>Repositories</span>
          </button>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: '35px',
            padding: '0 10px',
            borderRadius: '8px',
            color: 'var(--sidebar-muted)',
            fontSize: '14px',
            fontWeight: 500,
          }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
              <Activity size={16} strokeWidth={1.8} />
              <span>Indexed chunks</span>
            </span>
            <span style={{
              fontSize: '12px',
              fontFamily: 'var(--font-mono)',
              color: 'var(--sidebar-faint)',
            }}>
              {indexedPoints ?? 0}
            </span>
          </div>
        </div>

        {/* Active Repository Section ("Projects" style) */}
        <div style={{ padding: '6px 12px 12px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 10px 6px',
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--sidebar-faint)',
          }}>
            <span>Projects</span>
          </div>

          <button
            type="button"
            onClick={onOpenIngest}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
              width: '100%',
              padding: '7px 10px',
              borderRadius: '8px',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'background-color 0.12s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--sidebar-hover)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <span style={{
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              background: repoName ? '#DCFCE7' : 'var(--bg-muted)',
              color: repoName ? '#166534' : 'var(--sidebar-muted)',
              fontSize: '10.5px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}>
              {(repoName || 'R')[0].toUpperCase()}
            </span>
            <span style={{
              fontSize: '13.5px',
              fontWeight: 500,
              color: 'var(--sidebar-text)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
              {repoName || 'Add repository'}
            </span>
          </button>
        </div>

        {/* Recents List with Minimal Circle Bullets */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '4px 12px 12px',
          display: 'flex',
          flexDirection: 'column',
        }}>
          <div style={{
            padding: '2px 10px 7px',
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--sidebar-faint)',
          }}>
            Recents
          </div>

          {filteredSessions.length === 0 ? (
            <div style={{
              padding: '10px 9px',
              color: 'var(--sidebar-faint)',
              fontSize: '12.5px',
            }}>
              {searchQuery ? 'No matching chats' : 'No recent conversations'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
              {filteredSessions.map((s) => {
                const isActive = s.id === currentSessionId;
                const isMenuOpen = activeMenuId === s.id;
                const isHovered = hoveredId === s.id;

                return (
                  <div
                    key={s.id}
                    onClick={() => onSelectSession(s.id)}
                    onMouseEnter={() => setHoveredId(s.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    style={{
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      height: '33px',
                      padding: '0 8px 0 10px',
                      borderRadius: '7px',
                      backgroundColor: isActive
                        ? 'var(--sidebar-active)'
                        : isHovered
                          ? 'var(--sidebar-hover)'
                          : 'transparent',
                      cursor: 'pointer',
                      fontSize: '13.5px',
                      fontWeight: isActive ? 500 : 400,
                      color: isActive || isHovered ? 'var(--sidebar-text)' : 'var(--sidebar-muted)',
                      transition: 'background-color 0.1s ease, color 0.1s ease',
                    }}
                  >
                    <Circle
                      size={9}
                      strokeWidth={2}
                      style={{
                        flexShrink: 0,
                        color: isActive ? 'var(--accent-cyan)' : 'var(--sidebar-faint)',
                      }}
                    />

                    <span style={{
                      flex: 1,
                      minWidth: 0,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}>
                      {s.title || 'Untitled conversation'}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenuId(isMenuOpen ? null : s.id);
                      }}
                      aria-label="Chat options"
                      style={{
                        opacity: isHovered || isMenuOpen ? 1 : 0,
                        pointerEvents: isHovered || isMenuOpen ? 'auto' : 'none',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--sidebar-muted)',
                        width: '20px',
                        height: '20px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '4px',
                        flexShrink: 0,
                      }}
                    >
                      <MoreHorizontal size={13} />
                    </button>

                    <AnimatePresence>
                      {isMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -4, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -4, scale: 0.97 }}
                          transition={{ duration: 0.12 }}
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            position: 'absolute',
                            right: '6px',
                            top: '32px',
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '8px',
                            padding: '4px',
                            zIndex: 50,
                            boxShadow: 'var(--shadow-lg)',
                            minWidth: '124px',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteSession(s.id);
                              setActiveMenuId(null);
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              width: '100%',
                              padding: '6px 9px',
                              borderRadius: '5px',
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--accent-rose)',
                              fontSize: '12.5px',
                              cursor: 'pointer',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(225, 29, 72, 0.08)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = 'transparent';
                            }}
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Profile Row */}
        <div style={{
          padding: '10px 12px',
          borderTop: '1px solid var(--sidebar-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{
              width: '22px',
              height: '22px',
              borderRadius: '50%',
              background: '#1C1D1F',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '11px',
              fontWeight: 600,
            }}>
              G
            </div>
            <span style={{ fontSize: '13px', color: 'var(--sidebar-text)', fontWeight: 500 }}>
              Guest
            </span>
          </div>

          {sessions.length > 0 && (
            confirmClear ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  style={{
                    background: 'var(--accent-rose)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '2px 7px',
                    fontSize: '11px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  style={{
                    background: 'transparent',
                    color: 'var(--sidebar-muted)',
                    border: 'none',
                    padding: '2px 4px',
                    fontSize: '11px',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                title="Clear all conversations"
                aria-label="Clear all conversations"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--sidebar-faint)',
                  cursor: 'pointer',
                  width: '24px',
                  height: '24px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Trash2 size={13} />
              </button>
            )
          )}
        </div>
      </div>
    </aside>
  );
};
