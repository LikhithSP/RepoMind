'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Code2, Search, FileText, Sparkles, GitBranch } from 'lucide-react';

const BADGES = [
  { bg: '#EDE9FE', fg: '#4C1D95', icon: <Code2 size={19} strokeWidth={2} />, label: 'AST Parser' },
  { bg: '#FCE7F3', fg: '#831843', icon: <GitBranch size={19} strokeWidth={2} />, label: 'Repo Graph' },
  { bg: '#E0F2FE', fg: '#0C4A6E', icon: <Search size={19} strokeWidth={2} />, label: 'Hybrid Search' },
  { bg: '#FEF3C7', fg: '#78350F', icon: <FileText size={19} strokeWidth={2} />, label: 'Docs & Issues' },
  { bg: '#FFEDD5', fg: '#9A3412', icon: <Sparkles size={19} strokeWidth={2} />, label: 'Verified Agent' },
];

export const HeroCluster: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: '24px',
      }}
    >
      {BADGES.map((badge, idx) => (
        <motion.div
          key={badge.label}
          initial={{ opacity: 0, y: 8, scale: 0.88 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, delay: idx * 0.045, ease: [0.16, 1, 0.3, 1] }}
          whileHover={{ y: -3, scale: 1.06, zIndex: 10 }}
          title={badge.label}
          style={{
            width: '50px',
            height: '50px',
            borderRadius: '50%',
            background: badge.bg,
            color: badge.fg,
            border: '2.5px solid var(--bg-main)',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: idx === 0 ? 0 : '-11px',
            position: 'relative',
            zIndex: idx + 1,
            cursor: 'default',
          }}
        >
          {badge.icon}
        </motion.div>
      ))}
    </div>
  );
};
