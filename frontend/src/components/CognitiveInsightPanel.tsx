'use client';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Eye, Brain, Target, Radio, Sparkles, Zap,
  ChevronRight, Activity,
} from 'lucide-react';

interface Props {
  visionAnalysis: string;
  response: string;
  isStreaming: boolean;
  streamingText: string;
  isThinking: boolean;
}

interface Section {
  key: string;
  label: string;
  icon: React.ElementType;
  color: string;
  borderColor: string;
  bgColor: string;
}

const SECTIONS: Section[] = [
  { key: 'observation',    label: 'Observation',    icon: Eye,       color: 'text-cyan-400',    borderColor: 'border-cyan-500/50',    bgColor: 'bg-cyan-500/5'   },
  { key: 'context',        label: 'Context',        icon: Brain,     color: 'text-violet-400',  borderColor: 'border-violet-500/40',  bgColor: 'bg-violet-500/5' },
  { key: 'intent',         label: 'Intent',         icon: Target,    color: 'text-emerald-400', borderColor: 'border-emerald-500/40', bgColor: 'bg-emerald-500/5'},
  { key: 'hidden_signals', label: 'Hidden Signals', icon: Radio,     color: 'text-yellow-400',  borderColor: 'border-yellow-500/40',  bgColor: 'bg-yellow-500/5' },
  { key: 'insight',        label: 'Insight',        icon: Sparkles,  color: 'text-purple-400',  borderColor: 'border-purple-500/50',  bgColor: 'bg-purple-500/5' },
  { key: 'action',         label: 'Action',         icon: Zap,       color: 'text-orange-400',  borderColor: 'border-orange-500/40',  bgColor: 'bg-orange-500/5' },
];

function parseStructured(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!text) return result;

  // Try to match patterns like **Observation:** ..., Observation: ..., 1. Observation: ...
  for (const section of SECTIONS) {
    const variants = [
      section.label,
      section.key.replace('_', ' '),
      section.key.replace('_', '_signals').replace('hidden_signals', 'hidden signals'),
    ];

    for (const variant of variants) {
      const re = new RegExp(
        `(?:\\*{1,2}|\\d+\\.\\s*)?${variant}:?\\*{0,2}\\s*(.+?)(?=\\n\\s*\\n|\\n\\s*(?:\\*{1,2}|\\d+\\.|${SECTIONS.map(s => s.label).join('|')})|$)`,
        'is'
      );
      const match = text.match(re);
      if (match?.[1]) {
        result[section.key] = match[1].trim();
        break;
      }
    }
  }

  return result;
}

export default function CognitiveInsightPanel({
  visionAnalysis, response, isStreaming, streamingText, isThinking,
}: Props) {

  const rawDisplay  = isStreaming ? streamingText : response;
  const displayText = typeof rawDisplay === 'string' ? rawDisplay : '';
  const structured  = parseStructured(displayText);
  const hasStructured = Object.keys(structured).length >= 2;

  return (
    <div className="panel-insight flex flex-col h-full overflow-hidden">

      {/* Panel header */}
      <div className="flex items-center justify-between px-5 pt-4 pb-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-indigo-400" />
          <span className="label-mono text-indigo-400">Cognitive Insight</span>
        </div>
        {isStreaming && (
          <div className="flex items-center gap-1.5 text-[10px] text-violet-400 font-mono">
            <motion.div
              className="w-1 h-1 rounded-full bg-violet-400"
              animate={{ opacity: [0.2, 1, 0.2] }}
              transition={{ duration: 0.8, repeat: Infinity }}
            />
            GENERATING
          </div>
        )}
        {isThinking && !isStreaming && (
          <div className="flex gap-0.5">
            {[0,1,2].map(i => (
              <motion.div key={i} className="w-1 h-1 rounded-full bg-indigo-400"
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.2 }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Scrollable content */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin px-4 pb-4 space-y-2">

        {/* Vision observation — always shown if available */}
        <AnimatePresence>
          {visionAnalysis && (
            <motion.div
              className="insight-row border-cyan-500/50 bg-cyan-500/5"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
            >
              <div className="flex items-center gap-1.5 mb-1.5">
                <Eye size={10} className="text-cyan-400" />
                <span className="text-[9px] font-mono text-cyan-400 tracking-widest uppercase">Vision Observation</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {typeof visionAnalysis === 'string' ? visionAnalysis : JSON.stringify(visionAnalysis)}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Empty state */}
        {!displayText && !visionAnalysis && !isThinking && (
          <div className="flex flex-col items-center justify-center h-40 gap-3 opacity-30">
            <div className="relative">
              <div className="w-14 h-14 rounded-full border border-indigo-500/30 flex items-center justify-center">
                <Activity size={20} className="text-indigo-500" />
              </div>
              <div className="absolute inset-0 rounded-full border border-indigo-500/15 rot-slow" />
            </div>
            <span className="text-[10px] font-mono text-slate-600 tracking-widest">NO SIGNAL RECEIVED</span>
          </div>
        )}

        {/* Thinking skeleton */}
        {isThinking && !displayText && (
          <div className="space-y-2 animate-pulse">
            {SECTIONS.map(s => (
              <div key={s.key} className={`insight-row ${s.borderColor} ${s.bgColor}`}>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <div className="w-2 h-2 rounded-full bg-current opacity-30" />
                  <div className="h-2 w-20 rounded bg-slate-700/50" />
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full rounded bg-slate-700/30" />
                  <div className="h-2 w-3/4 rounded bg-slate-700/30" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Structured sections */}
        {hasStructured && (
          <AnimatePresence>
            {SECTIONS.map((section, i) => {
              const content = structured[section.key];
              if (!content) return null;
              return (
                <motion.div
                  key={section.key}
                  className={`insight-row ${section.borderColor} ${section.bgColor}`}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                >
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <section.icon size={10} className={section.color} />
                    <span className={`text-[9px] font-mono tracking-widest uppercase ${section.color}`}>
                      {section.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{content}</p>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}

        {/* Unstructured / streaming response */}
        {!hasStructured && displayText && (
          <motion.div
            className="insight-row border-indigo-500/40 bg-indigo-500/5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <div className="flex items-center gap-1.5 mb-1.5">
              <Sparkles size={10} className="text-indigo-400" />
              <span className="text-[9px] font-mono text-indigo-400 tracking-widest uppercase">
                {isStreaming ? 'Generating...' : 'AI Response'}
              </span>
            </div>
            <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
              {displayText}
              {isStreaming && <span className="cursor-blink text-indigo-400">▋</span>}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
