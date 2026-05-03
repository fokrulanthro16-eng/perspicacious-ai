'use client';
import { motion } from 'framer-motion';
import { Eye, Brain, Database, Zap } from 'lucide-react';

interface StatusCardsProps {
  health: any;
  latency: number | null;
  memoryUsed: number;
  isThinking: boolean;
}

export default function StatusCards({ health, latency, memoryUsed, isThinking }: StatusCardsProps) {
  const cards = [
    {
      icon: Eye,
      label: 'Vision',
      value: health?.models_available?.some((m: string) => m.includes('vision')) ? 'READY' : 'OFFLINE',
      active: health?.models_available?.some((m: string) => m.includes('vision')),
      color: 'cyan',
    },
    {
      icon: Brain,
      label: 'Reasoning',
      value: isThinking ? 'ACTIVE' : health?.ollama_running ? 'READY' : 'OFFLINE',
      active: health?.ollama_running,
      color: 'purple',
    },
    {
      icon: Database,
      label: 'Memory',
      value: `${memoryUsed} items`,
      active: true,
      color: 'green',
    },
    {
      icon: Zap,
      label: 'Latency',
      value: latency != null ? `${latency}ms` : '—',
      active: latency != null,
      color: latency != null && latency < 1000 ? 'green' : 'yellow',
    },
  ];

  const colorMap: Record<string, string> = {
    cyan: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/5',
    purple: 'text-purple-400 border-purple-500/30 bg-purple-500/5',
    green: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/5',
    yellow: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/5',
  };

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((c, i) => (
        <motion.div
          key={c.label}
          className={`glass-panel p-4 border ${colorMap[c.color]}`}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.1 }}
        >
          <div className="flex items-center gap-2 mb-2">
            <c.icon size={16} className={colorMap[c.color].split(' ')[0]} />
            <span className="text-xs text-slate-400 uppercase tracking-wider">{c.label}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`status-dot ${c.active ? 'status-active' : 'status-error'}`} />
            <span className={`text-sm font-mono font-bold ${colorMap[c.color].split(' ')[0]}`}>{c.value}</span>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
