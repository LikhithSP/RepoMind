'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Lightbulb, Wrench, Telescope, Footprints } from 'lucide-react';

interface ExampleChipsProps {
  onSelect: (prompt: string) => void;
  disabled?: boolean;
  repoName?: string | null;
}

export const ExampleChips: React.FC<ExampleChipsProps> = ({ onSelect, disabled, repoName }) => {
  const examples = [
    {
      icon: <Lightbulb size={18} strokeWidth={1.9} />,
      iconColor: '#D97706',
      title: `Explain architecture of ${repoName || 'this repo'}`,
      prompt: `Summarize the overall architecture and entry points of ${repoName || 'this repository'}`,
    },
    {
      icon: <Wrench size={18} strokeWidth={1.9} />,
      iconColor: '#7C3AED',
      title: 'Inspect core modules and components',
      prompt: 'List the primary modules, pages, or components in a structured table',
    },
    {
      icon: <Telescope size={18} strokeWidth={1.9} />,
      iconColor: '#059669',
      title: 'Walk through setup & configuration',
      prompt: 'How is the project configured, installed, and started locally?',
    },
    {
      icon: <Footprints size={18} strokeWidth={1.9} />,
      iconColor: '#E11D48',
      title: 'Trace issues and edge cases',
      prompt: 'Are there any documented issues, limitations, or security notes?',
    },
  ];

  return (
    <div className="prompt-cards-grid">
      {examples.map((ex, i) => (
        <motion.button
          key={ex.title}
          type="button"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.04 * i, ease: [0.16, 1, 0.3, 1] }}
          whileHover={!disabled ? { y: -2 } : undefined}
          whileTap={!disabled ? { scale: 0.985 } : undefined}
          onClick={() => onSelect(ex.prompt)}
          disabled={disabled}
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            textAlign: 'left',
            minHeight: '124px',
            padding: '18px 18px 16px',
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: 'none',
            boxShadow: 'var(--card-shadow)',
            color: 'var(--text-primary)',
            cursor: disabled ? 'not-allowed' : 'pointer',
            transition: 'background-color 0.15s ease, box-shadow 0.15s ease',
          }}
          onMouseEnter={(e) => {
            if (!disabled) {
              e.currentTarget.style.background = 'var(--bg-card-hover)';
            }
          }}
          onMouseLeave={(e) => {
            if (!disabled) {
              e.currentTarget.style.background = 'var(--bg-card)';
            }
          }}
        >
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: ex.iconColor,
          }}>
            {ex.icon}
          </span>

          <span style={{
            fontSize: '14px',
            fontWeight: 500,
            lineHeight: 1.42,
            color: 'var(--text-secondary)',
            marginTop: '16px',
          }}>
            {ex.title}
          </span>
        </motion.button>
      ))}
    </div>
  );
};
