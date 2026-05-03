'use client';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Eye } from 'lucide-react';

interface InsightPanelProps {
  visionAnalysis: string;
  response: string;
  isStreaming: boolean;
  streamingText: string;
}

export default function InsightPanel({ visionAnalysis, response, isStreaming, streamingText }: InsightPanelProps) {
  const displayText = isStreaming ? streamingText : response;

  return (
    <div className="space-y-3">
      {/* Vision Analysis */}
      <AnimatePresence>
        {visionAnalysis && (
          <motion.div
            className="glass-panel p-4 border border-cyan-500/20"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="flex items-center gap-2 mb-2">
              <Eye size={14} className="text-cyan-400" />
              <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">Vision Observation</span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{visionAnalysis}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Insight / Response */}
      <div className="glass-panel-bright p-4 min-h-[120px]">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles size={14} className="text-purple-400" />
          <span className="text-xs font-mono text-purple-400 uppercase tracking-wider">
            {isStreaming ? 'Generating Insight...' : 'AI Insight'}
          </span>
          {isStreaming && (
            <motion.div
              className="w-1.5 h-1.5 rounded-full bg-purple-400"
              animate={{ opacity: [1, 0, 1] }}
              transition={{ duration: 0.8, repeat: Infinity }}
            />
          )}
        </div>

        {displayText ? (
          <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
            {displayText}
            {isStreaming && <span className="cursor-blink text-cyan-400">▋</span>}
          </div>
        ) : (
          <div className="flex items-center justify-center h-16 text-slate-500 text-sm">
            Awaiting input...
          </div>
        )}
      </div>
    </div>
  );
}
