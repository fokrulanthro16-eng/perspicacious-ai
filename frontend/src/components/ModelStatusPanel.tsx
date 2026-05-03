'use client';
import { motion } from 'framer-motion';
import { Cpu, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

export interface ModelMeta {
  task_type?: string;
  selected_model?: string;
  fallback_used?: boolean;
  provider?: string;
  latency_ms?: number;
}

interface Props {
  modelMeta?: ModelMeta | null;
  modelMode?: string;
}

export default function ModelStatusPanel({ modelMeta, modelMode = 'auto' }: Props) {
  const [expanded, setExpanded] = useState(false);
  const shortModel = (m: string) => m?.split('/').pop() ?? m;

  return (
    <div className="glass-panel p-4 space-y-3">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between">
        <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider flex items-center gap-2">
          <Cpu size={12} /> Model Status
        </h3>
        <div className="flex items-center gap-2">
          {modelMeta?.selected_model && (
            <span className="text-[10px] text-emerald-400 font-mono">
              {shortModel(modelMeta.selected_model)}
            </span>
          )}
          {expanded ? <ChevronUp size={12} className="text-slate-500" /> : <ChevronDown size={12} className="text-slate-500" />}
        </div>
      </button>

      {expanded && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="space-y-2"
        >
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-slate-800/30 rounded-lg p-2">
              <div className="text-slate-500 mb-0.5">Provider</div>
              <div className="text-cyan-300 font-mono">HuggingFace Cloud</div>
            </div>
            <div className="bg-slate-800/30 rounded-lg p-2">
              <div className="text-slate-500 mb-0.5">Mode</div>
              <div className="text-purple-300 font-mono capitalize">{modelMode}</div>
            </div>

            {modelMeta?.task_type && (
              <div className="bg-slate-800/30 rounded-lg p-2">
                <div className="text-slate-500 mb-0.5">Task</div>
                <div className="text-slate-300 font-mono">{modelMeta.task_type.replace(/_/g, ' ')}</div>
              </div>
            )}

            {modelMeta?.selected_model && (
              <div className="bg-slate-800/30 rounded-lg p-2">
                <div className="text-slate-500 mb-0.5">Model</div>
                <div className="text-emerald-300 font-mono text-[10px] truncate">
                  {shortModel(modelMeta.selected_model)}
                </div>
              </div>
            )}

            {modelMeta?.latency_ms != null && (
              <div className="bg-slate-800/30 rounded-lg p-2">
                <div className="text-slate-500 mb-0.5">Latency</div>
                <div className={`font-mono ${modelMeta.latency_ms > 8000 ? 'text-yellow-400' : 'text-emerald-400'}`}>
                  {modelMeta.latency_ms.toLocaleString()}ms
                </div>
              </div>
            )}
          </div>

          {modelMeta?.fallback_used && (
            <div className="flex items-center gap-1.5 p-2 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-[11px] text-yellow-300">
              <AlertTriangle size={10} />
              Fallback model was used — primary model unavailable
            </div>
          )}

          {!modelMeta && (
            <p className="text-[10px] text-slate-600 italic text-center py-1">
              Model info will appear after first request
            </p>
          )}

          {modelMode === 'auto' && (
            <p className="text-[10px] text-slate-600 italic">
              Auto mode selects the best model per task. Complex tasks use larger models and may consume more credits.
            </p>
          )}
        </motion.div>
      )}
    </div>
  );
}
