'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowDown } from 'lucide-react';

interface MessageScrollerProps {
  children: React.ReactNode;
  scrollKey: number | string;
  isStreaming?: boolean;
}

export const MessageScroller: React.FC<MessageScrollerProps> = ({
  children,
  scrollKey,
  isStreaming = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomSentinelRef = useRef<HTMLDivElement>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const isAtBottomRef = useRef(true);

  const checkScrollPosition = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 80;
    isAtBottomRef.current = nearBottom;
    setIsAtBottom(nearBottom);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    bottomSentinelRef.current?.scrollIntoView({ behavior, block: 'end' });
    isAtBottomRef.current = true;
    setIsAtBottom(true);
  }, []);

  // Auto-follow streaming output only while the user remains anchored near the bottom
  useEffect(() => {
    if (isAtBottomRef.current) {
      scrollToBottom(isStreaming ? 'auto' : 'smooth');
    }
  }, [scrollKey, isStreaming, scrollToBottom]);

  return (
    <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div
        ref={containerRef}
        onScroll={checkScrollPosition}
        style={{
          flex: 1,
          overflowY: 'auto',
          paddingTop: '12px',
          paddingBottom: '48px',
        }}
      >
        {children}
        <div ref={bottomSentinelRef} style={{ height: '1px' }} />
      </div>

      {/* Scroll-position-aware Jump to Latest button */}
      <div style={{
        position: 'absolute',
        bottom: '14px',
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 15,
      }}>
        <AnimatePresence>
          {!isAtBottom && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.92 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => scrollToBottom('smooth')}
              aria-label="Scroll to latest message"
              style={{
                pointerEvents: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '999px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-primary)',
                fontSize: '12px',
                fontWeight: 500,
                cursor: 'pointer',
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              <ArrowDown size={13} color="var(--accent-cyan)" />
              <span>Latest</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
