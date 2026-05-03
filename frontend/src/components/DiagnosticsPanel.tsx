'use client';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity, ChevronDown, ChevronUp, Play, Loader,
  CheckCircle, XCircle, AlertCircle, Clock,
} from 'lucide-react';
import { diagRunAll, diagTest, type DiagResult } from '@/lib/api';

const TESTS: { id: string; label: string }[] = [
  { id: 'backend',     label: 'Backend'        },
  { id: 'gemini',      label: 'Gemini'         },
  { id: 'groq',        label: 'Groq'           },
  { id: 'ollama',      label: 'Ollama'         },
  { id: 'huggingface', label: 'Hugging Face'   },
  { id: 'chat',        label: 'Auto Chat'      },
  { id: 'memory',      label: 'Memory'         },
  { id: 'vision',      label: 'Vision'         },
  { id: 'camera',      label: 'Camera'         },
  { id: 'voice',       label: 'Voice'          },
  { id: 'pdf',         label: 'PDF Q&A'        },
];

function StatusBadge({ status }: { status: DiagResult['status'] | 'pending' }) {
  const cfg = {
    PASS:    { color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30', icon: CheckCircle,  label: 'PASS'    },
    FAIL:    { color: 'text-red-400 bg-red-400/10 border-red-400/30',             icon: XCircle,      label: 'FAIL'    },
    SKIPPED: { color: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30',    icon: AlertCircle,  label: 'SKIP'    },
    pending: { color: 'text-slate-500 bg-slate-500/10 border-slate-500/20',       icon: Clock,        label: '—'       },
  }[status];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${cfg.color}`}>
      <Icon size={8} /> {cfg.label}
    </span>
  );
}

export default function DiagnosticsPanel() {
  const [expanded, setExpanded] = useState(false);
  const [results, setResults]   = useState<Record<string, DiagResult>>({});
  const [running, setRunning]   = useState<string | null>(null);
  const [summary, setSummary]   = useState<{ passed: number; failed: number; skipped: number } | null>(null);

  async function runAll() {
    setRunning('all');
    setSummary(null);
    setResults({});
    try {
      const r = await diagRunAll();
      const map: Record<string, DiagResult> = {};
      for (const t of r.tests) map[t.name] = t;
      // Map by test id
      const idMap: Record<string, DiagResult> = {};
      for (const test of TESTS) {
        const match = r.tests.find(t =>
          t.name.toLowerCase().replace(/[^a-z]/g, '').includes(test.id.replace(/[^a-z]/g, ''))
          || t.name.toLowerCase().includes(test.label.toLowerCase().split(' ')[0])
        );
        if (match) idMap[test.id] = match;
      }
      setResults(idMap);
      setSummary(r.summary);
    } catch {
      // backend unreachable
    } finally {
      setRunning(null);
    }
  }

  async function runSingle(id: string) {
    setRunning(id);
    try {
      const r = await diagTest(id);
      setResults(prev => ({ ...prev, [id]: r }));
    } catch {
      setResults(prev => ({
        ...prev,
        [id]: { name: id, status: 'FAIL', provider: 'none', model: 'none',
                 latency_ms: 0, message: 'Request failed.', suggestion: '' },
      }));
    } finally {
      setRunning(null);
    }
  }

  const passCount    = Object.values(results).filter(r => r.status === 'PASS').length;
  const failCount    = Object.values(results).filter(r => r.status === 'FAIL').length;
  const skippedCount = Object.values(results).filter(r => r.status === 'SKIPPED').length;
  const hasResults   = Object.keys(results).length > 0;

  return (
    <div className="glass-panel p-4 space-y-3">
      {/* Header */}
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between">
        <h3 className="text-xs font-mono text-yellow-400 uppercase tracking-wider flex items-center gap-2">
          <Activity size={12} /> System Diagnostics
        </h3>
        <div className="flex items-center gap-2">
          {hasResults && (
            <div className="flex gap-1 text-[9px] font-mono">
              <span className="text-emerald-400">{passCount}P</span>
              {failCount > 0 && <span className="text-red-400">{failCount}F</span>}
              <span className="text-yellow-400">{skippedCount}S</span>
            </div>
          )}
          {expanded ? <ChevronUp size={12} className="text-slate-500" /> : <ChevronDown size={12} className="text-slate-500" />}
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div key="body" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }} className="space-y-3 overflow-hidden">

            {/* Run all button */}
            <button
              onClick={runAll}
              disabled={running !== null}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg
                bg-yellow-500/10 border border-yellow-500/25 text-yellow-300 text-[11px] font-mono
                hover:bg-yellow-500/20 disabled:opacity-50 transition-colors"
            >
              {running === 'all'
                ? <><Loader size={11} className="animate-spin" /> Running all tests…</>
                : <><Play size={11} /> Run All Safe Tests</>}
            </button>

            {/* Summary bar */}
            {summary && (
              <div className="flex gap-3 text-[10px] font-mono px-1">
                <span className="text-emerald-400">{summary.passed} passed</span>
                {summary.failed > 0 && <span className="text-red-400">{summary.failed} failed</span>}
                <span className="text-yellow-400">{summary.skipped} skipped</span>
              </div>
            )}

            {/* Test rows */}
            <div className="space-y-1">
              {TESTS.map(test => {
                const r = results[test.id];
                const busy = running === test.id;
                return (
                  <div key={test.id}
                    className="flex items-start gap-2 p-2 rounded-lg bg-slate-800/30 border border-slate-700/40 group">

                    {/* Run button */}
                    <button
                      onClick={() => runSingle(test.id)}
                      disabled={running !== null}
                      className="flex-shrink-0 mt-0.5 text-slate-600 hover:text-cyan-400 disabled:opacity-30 transition-colors"
                    >
                      {busy
                        ? <Loader size={10} className="animate-spin text-cyan-400" />
                        : <Play size={10} />}
                    </button>

                    {/* Name */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-300 font-mono">{test.label}</span>
                        <StatusBadge status={r ? r.status : 'pending'} />
                        {r && r.latency_ms > 0 && (
                          <span className="text-[9px] text-slate-600 font-mono">{r.latency_ms}ms</span>
                        )}
                        {r && r.provider !== 'none' && r.provider !== 'backend' && (
                          <span className="text-[9px] text-slate-600 font-mono">{r.provider}</span>
                        )}
                      </div>

                      {/* Message */}
                      {r && r.message && (
                        <p className={`text-[10px] mt-0.5 leading-relaxed ${
                          r.status === 'PASS' ? 'text-slate-400' :
                          r.status === 'FAIL' ? 'text-red-400/80' : 'text-slate-500'
                        }`}>
                          {r.message}
                        </p>
                      )}

                      {/* Suggestion */}
                      {r && r.suggestion && r.status !== 'PASS' && (
                        <p className="text-[9px] text-slate-600 mt-0.5 italic">{r.suggestion}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
