'use client';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, Search, ToggleLeft, ToggleRight, ChevronDown, ChevronUp } from 'lucide-react';
import { searchMemory } from '@/lib/api';

interface Props {
  memoryUsed: number;
  memoryEnabled: boolean;
  onToggle: (v: boolean) => void;
}

export default function MemoryPanel({ memoryUsed, memoryEnabled, onToggle }: Props) {
  const [query, setQuery]       = useState('');
  const [results, setResults]   = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [expanded, setExpanded] = useState(false);

  async function handleSearch() {
    if (!query.trim()) return;
    setSearching(true);
    try {
      const d = await searchMemory(query.trim(), 5);
      setResults(d.results || []);
    } catch { setResults([]); }
    finally { setSearching(false); }
  }

  return (
    <div className="glass-panel p-4 space-y-3">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between">
        <h3 className="text-xs font-mono text-green-400 uppercase tracking-wider flex items-center gap-2">
          <Brain size={12} /> Memory
        </h3>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] px-2 py-0.5 rounded-full border ${
            memoryEnabled
              ? 'border-green-500/30 bg-green-500/10 text-green-300'
              : 'border-slate-500/30 bg-slate-800/30 text-slate-500'
          }`}>
            {memoryEnabled ? `Active · ${memoryUsed} saved` : 'Disabled'}
          </span>
          {expanded ? <ChevronUp size={12} className="text-slate-500" /> : <ChevronDown size={12} className="text-slate-500" />}
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            key="mem-body"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3 overflow-hidden"
          >
            {/* Toggle */}
            <button
              onClick={() => onToggle(!memoryEnabled)}
              className="flex items-center gap-2 text-[11px] text-slate-300 hover:text-white"
            >
              {memoryEnabled
                ? <ToggleRight size={16} className="text-green-400" />
                : <ToggleLeft size={16} className="text-slate-500" />
              }
              Memory {memoryEnabled ? 'Active' : 'Disabled'}
            </button>

            {/* Search */}
            <div className="flex gap-2">
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                placeholder="Search memories…"
                className="flex-1 bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-1.5 text-[11px] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-green-500/50"
              />
              <motion.button
                onClick={handleSearch}
                disabled={searching || !query.trim()}
                className="flex items-center px-3 py-1.5 rounded-lg bg-green-600/20 border border-green-500/30 text-green-300 hover:bg-green-600/40 disabled:opacity-40"
                whileTap={{ scale: 0.97 }}
              >
                <Search size={11} />
              </motion.button>
            </div>

            {/* Results */}
            {searching && (
              <p className="text-[11px] text-cyan-400">Searching…</p>
            )}
            {!searching && results.length > 0 && (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {results.map((r, i) => (
                  <div key={i} className="bg-slate-800/30 rounded-lg p-2 text-[10px] text-slate-300 leading-relaxed">
                    {(r.content || '').substring(0, 140)}…
                  </div>
                ))}
              </div>
            )}
            {!searching && query && results.length === 0 && (
              <p className="text-[11px] text-slate-500 text-center">No memories found for "{query}"</p>
            )}

            <p className="text-[10px] text-slate-600">
              ChromaDB vector memory — stores conversation context for semantic retrieval.
              Future versions will support per-user memory isolation.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
