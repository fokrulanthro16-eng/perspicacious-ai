'use client';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Key, Eye, EyeOff, Save, Trash2, TestTube2,
  CheckCircle, XCircle, AlertCircle, Loader, ChevronDown, ChevronUp,
  Cpu, Zap, Server, Cloud,
} from 'lucide-react';
import {
  getAllProviders, setProviderMode,
  saveGeminiKey, deleteGeminiKey, testGemini,
  saveGroqKey, deleteGroqKey, testGroq,
  saveProvider, deleteProvider, testProvider,
  getOllamaStatus,
} from '@/lib/api';

type Tab = 'gemini' | 'groq' | 'ollama' | 'hf';
type TestStatus = 'idle' | 'loading' | 'pass' | 'fail' | 'skip';

function KeyRow({
  placeholder, value, onChange, showKey, onToggleShow,
  maskedKey, hasKey,
}: {
  placeholder: string; value: string; onChange: (v: string) => void;
  showKey: boolean; onToggleShow: () => void; maskedKey: string; hasKey: boolean;
}) {
  return (
    <div className="space-y-1.5">
      {hasKey && (
        <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-mono">
          <Key size={9} /> {maskedKey}
        </div>
      )}
      <div className="relative">
        <input
          type={showKey ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={hasKey ? 'Paste a new key to replace…' : placeholder}
          className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-1.5 text-[11px]
            text-slate-200 placeholder-slate-600 focus:outline-none focus:border-purple-500/50 pr-8"
        />
        <button
          onClick={onToggleShow}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
        >
          {showKey ? <EyeOff size={12} /> : <Eye size={12} />}
        </button>
      </div>
    </div>
  );
}

function StatusChip({ status, message }: { status: TestStatus; message: string }) {
  if (!message) return null;
  const cfg = {
    idle:    { color: 'text-slate-400', icon: AlertCircle },
    loading: { color: 'text-cyan-400',  icon: Loader },
    pass:    { color: 'text-emerald-400', icon: CheckCircle },
    fail:    { color: 'text-red-400',   icon: XCircle },
    skip:    { color: 'text-yellow-400', icon: AlertCircle },
  }[status];
  const Icon = cfg.icon;
  return (
    <div className={`flex items-start gap-1.5 text-[10px] leading-relaxed ${cfg.color}`}>
      <Icon size={10} className={`mt-0.5 flex-shrink-0 ${status === 'loading' ? 'animate-spin' : ''}`} />
      {message}
    </div>
  );
}

export default function ProviderSettingsPanel() {
  const [expanded, setExpanded]           = useState(true);
  const [tab, setTab]                     = useState<Tab>('gemini');
  const [preferred, setPreferred]         = useState('auto');
  const [savingMode, setSavingMode]       = useState(false);

  // Gemini state
  const [gKey, setGKey]   = useState('');
  const [gShow, setGShow] = useState(false);
  const [gMasked, setGMasked] = useState('');
  const [gHas, setGHas]   = useState(false);
  const [gBusy, setGBusy] = useState<'save'|'test'|'del'|null>(null);
  const [gStatus, setGStatus] = useState<TestStatus>('idle');
  const [gMsg, setGMsg]   = useState('');

  // Groq state
  const [qKey, setQKey]   = useState('');
  const [qShow, setQShow] = useState(false);
  const [qMasked, setQMasked] = useState('');
  const [qHas, setQHas]   = useState(false);
  const [qBusy, setQBusy] = useState<'save'|'test'|'del'|null>(null);
  const [qStatus, setQStatus] = useState<TestStatus>('idle');
  const [qMsg, setQMsg]   = useState('');

  // HF state
  const [hKey, setHKey]   = useState('');
  const [hShow, setHShow] = useState(false);
  const [hMasked, setHMasked] = useState('');
  const [hHas, setHHas]   = useState(false);
  const [hBusy, setHBusy] = useState<'save'|'test'|'del'|null>(null);
  const [hStatus, setHStatus] = useState<TestStatus>('idle');
  const [hMsg, setHMsg]   = useState('');

  // Ollama state
  const [ollamaRunning, setOllamaRunning] = useState(false);
  const [ollamaModels, setOllamaModels]   = useState<string[]>([]);
  const [ollamaMsg, setOllamaMsg]         = useState('');
  const [ollamaBusy, setOllamaBusy]       = useState(false);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const cfg = await getAllProviders();
      setPreferred(cfg.preferred_provider || 'auto');
      setGMasked(cfg.gemini?.masked_key || '');
      setGHas(cfg.gemini?.has_key || false);
      setQMasked(cfg.groq?.masked_key || '');
      setQHas(cfg.groq?.has_key || false);
      setHMasked(cfg.huggingface?.masked_key || '');
      setHHas(cfg.huggingface?.has_key || false);
    } catch {
      // backend may not be running yet
    }
  }

  async function loadOllama() {
    setOllamaBusy(true);
    try {
      const s = await getOllamaStatus();
      setOllamaRunning(s.running);
      setOllamaModels(s.models);
      setOllamaMsg(s.message);
    } catch {
      setOllamaMsg('Could not reach backend.');
    } finally { setOllamaBusy(false); }
  }

  useEffect(() => { if (tab === 'ollama') loadOllama(); }, [tab]);

  async function saveMode(p: string) {
    setSavingMode(true);
    try { await setProviderMode(p); setPreferred(p); } catch {}
    finally { setSavingMode(false); }
  }

  // Gemini handlers
  async function gSave() {
    if (!gKey.trim()) return;
    setGBusy('save');
    try { await saveGeminiKey(gKey.trim()); setGKey(''); setGMsg('Gemini key saved.'); setGStatus('pass'); await loadAll(); }
    catch { setGMsg('Failed to save.'); setGStatus('fail'); }
    finally { setGBusy(null); }
  }
  async function gTest() {
    setGBusy('test'); setGStatus('loading'); setGMsg('Testing…');
    try { const r = await testGemini(gKey.trim()); setGStatus(r.ok ? 'pass' : 'fail'); setGMsg(r.message); }
    catch { setGStatus('fail'); setGMsg('Test failed.'); }
    finally { setGBusy(null); }
  }
  async function gDel() {
    setGBusy('del');
    try { await deleteGeminiKey(); setGMasked(''); setGHas(false); setGMsg('Key cleared.'); setGStatus('idle'); }
    catch { setGMsg('Failed to clear.'); }
    finally { setGBusy(null); }
  }

  // Groq handlers
  async function qSave() {
    if (!qKey.trim()) return;
    setQBusy('save');
    try { await saveGroqKey(qKey.trim()); setQKey(''); setQMsg('Groq key saved.'); setQStatus('pass'); await loadAll(); }
    catch { setQMsg('Failed to save.'); setQStatus('fail'); }
    finally { setQBusy(null); }
  }
  async function qTest() {
    setQBusy('test'); setQStatus('loading'); setQMsg('Testing…');
    try { const r = await testGroq(qKey.trim()); setQStatus(r.ok ? 'pass' : 'fail'); setQMsg(r.message); }
    catch { setQStatus('fail'); setQMsg('Test failed.'); }
    finally { setQBusy(null); }
  }
  async function qDel() {
    setQBusy('del');
    try { await deleteGroqKey(); setQMasked(''); setQHas(false); setQMsg('Key cleared.'); setQStatus('idle'); }
    catch { setQMsg('Failed to clear.'); }
    finally { setQBusy(null); }
  }

  // HF handlers
  async function hSave() {
    if (!hKey.trim()) return;
    setHBusy('save');
    try { await saveProvider(hKey.trim()); setHKey(''); setHMsg('HF key saved.'); setHStatus('pass'); await loadAll(); }
    catch { setHMsg('Failed to save.'); setHStatus('fail'); }
    finally { setHBusy(null); }
  }
  async function hTest() {
    setHBusy('test'); setHStatus('loading'); setHMsg('Testing…');
    try { const r = await testProvider(hKey.trim()); setHStatus(r.status === 'connected' ? 'pass' : 'fail'); setHMsg(r.message); }
    catch { setHStatus('fail'); setHMsg('Test failed.'); }
    finally { setHBusy(null); }
  }
  async function hDel() {
    setHBusy('del');
    try { await deleteProvider(); setHMasked(''); setHHas(false); setHMsg('Key cleared.'); setHStatus('idle'); }
    catch { setHMsg('Failed to clear.'); }
    finally { setHBusy(null); }
  }

  const tabs: { id: Tab; label: string; icon: React.ElementType; color: string }[] = [
    { id: 'gemini', label: 'Gemini',  icon: Zap,    color: 'text-blue-400'   },
    { id: 'groq',   label: 'Groq',    icon: Cpu,    color: 'text-orange-400' },
    { id: 'ollama', label: 'Ollama',  icon: Server, color: 'text-emerald-400'},
    { id: 'hf',     label: 'HF',      icon: Cloud,  color: 'text-yellow-400' },
  ];

  const activeCount = [gHas, qHas, hHas].filter(Boolean).length + (ollamaRunning ? 1 : 0);

  return (
    <div className="glass-panel p-4 space-y-3">
      {/* Header */}
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between">
        <h3 className="text-xs font-mono text-purple-400 uppercase tracking-wider flex items-center gap-2">
          <Key size={12} /> Provider Settings
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-400 font-mono">{preferred.toUpperCase()}</span>
          {activeCount > 0 && (
            <span className="text-[9px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded px-1 py-0.5">
              {activeCount} active
            </span>
          )}
          {expanded ? <ChevronUp size={12} className="text-slate-500" /> : <ChevronDown size={12} className="text-slate-500" />}
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div key="body" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }} className="space-y-3 overflow-hidden">

            {/* Preferred provider selector */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500 whitespace-nowrap font-mono">Prefer:</span>
              <select
                value={preferred}
                onChange={e => saveMode(e.target.value)}
                disabled={savingMode}
                className="flex-1 bg-slate-800/50 border border-slate-700 rounded-lg px-2 py-1
                  text-[10px] text-slate-300 focus:outline-none focus:border-purple-500/50"
              >
                <option value="auto">Auto (Gemini → Groq → Ollama → HF)</option>
                <option value="gemini">Gemini</option>
                <option value="groq">Groq</option>
                <option value="ollama">Ollama (local)</option>
                <option value="huggingface">Hugging Face</option>
              </select>
            </div>

            {/* Tabs */}
            <div className="flex gap-1">
              {tabs.map(t => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono transition-colors
                    ${tab === t.id
                      ? `${t.color} bg-slate-700/60 border border-slate-600/60`
                      : 'text-slate-500 hover:text-slate-300'}`}
                >
                  <t.icon size={10} />
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab content */}
            {tab === 'gemini' && (
              <div className="space-y-2">
                <p className="text-[10px] text-slate-500">
                  Gemini 1.5 Flash — vision + chat. Get a free key at{' '}
                  <span className="text-cyan-500">aistudio.google.com</span>
                </p>
                <KeyRow
                  placeholder="AIzaSy..." value={gKey} onChange={setGKey}
                  showKey={gShow} onToggleShow={() => setGShow(!gShow)}
                  maskedKey={gMasked} hasKey={gHas}
                />
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={gSave} disabled={!gKey.trim() || !!gBusy}
                    className="btn-xs bg-emerald-600/20 border-emerald-500/30 text-emerald-300 hover:bg-emerald-600/40 disabled:opacity-40 flex items-center gap-1">
                    {gBusy === 'save' ? <Loader size={10} className="animate-spin" /> : <Save size={10} />} Save
                  </button>
                  <button onClick={gTest} disabled={!!gBusy}
                    className="btn-xs bg-cyan-600/20 border-cyan-500/30 text-cyan-300 hover:bg-cyan-600/40 disabled:opacity-40 flex items-center gap-1">
                    {gBusy === 'test' ? <Loader size={10} className="animate-spin" /> : <TestTube2 size={10} />} Test
                  </button>
                  {gHas && (
                    <button onClick={gDel} disabled={!!gBusy}
                      className="btn-xs bg-red-600/20 border-red-500/30 text-red-300 hover:bg-red-600/40 disabled:opacity-40 flex items-center gap-1">
                      {gBusy === 'del' ? <Loader size={10} className="animate-spin" /> : <Trash2 size={10} />} Clear
                    </button>
                  )}
                </div>
                <StatusChip status={gStatus} message={gMsg} />
              </div>
            )}

            {tab === 'groq' && (
              <div className="space-y-2">
                <p className="text-[10px] text-slate-500">
                  Groq — fast LLaMA 3 inference. Free key at{' '}
                  <span className="text-cyan-500">console.groq.com</span>
                </p>
                <KeyRow
                  placeholder="gsk_..." value={qKey} onChange={setQKey}
                  showKey={qShow} onToggleShow={() => setQShow(!qShow)}
                  maskedKey={qMasked} hasKey={qHas}
                />
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={qSave} disabled={!qKey.trim() || !!qBusy}
                    className="btn-xs bg-emerald-600/20 border-emerald-500/30 text-emerald-300 hover:bg-emerald-600/40 disabled:opacity-40 flex items-center gap-1">
                    {qBusy === 'save' ? <Loader size={10} className="animate-spin" /> : <Save size={10} />} Save
                  </button>
                  <button onClick={qTest} disabled={!!qBusy}
                    className="btn-xs bg-cyan-600/20 border-cyan-500/30 text-cyan-300 hover:bg-cyan-600/40 disabled:opacity-40 flex items-center gap-1">
                    {qBusy === 'test' ? <Loader size={10} className="animate-spin" /> : <TestTube2 size={10} />} Test
                  </button>
                  {qHas && (
                    <button onClick={qDel} disabled={!!qBusy}
                      className="btn-xs bg-red-600/20 border-red-500/30 text-red-300 hover:bg-red-600/40 disabled:opacity-40 flex items-center gap-1">
                      {qBusy === 'del' ? <Loader size={10} className="animate-spin" /> : <Trash2 size={10} />} Clear
                    </button>
                  )}
                </div>
                <StatusChip status={qStatus} message={qMsg} />
              </div>
            )}

            {tab === 'ollama' && (
              <div className="space-y-2">
                <p className="text-[10px] text-slate-500">
                  Local free inference — no key needed.
                  Run: <span className="text-cyan-400 font-mono">ollama pull phi3:mini</span>
                </p>
                <div className={`flex items-center gap-2 text-[10px] font-mono ${ollamaRunning ? 'text-emerald-400' : 'text-yellow-400'}`}>
                  <Server size={10} /> {ollamaRunning ? 'RUNNING' : 'STOPPED'}
                </div>
                {ollamaModels.length > 0 && (
                  <div className="space-y-0.5">
                    {ollamaModels.map(m => (
                      <div key={m} className="text-[10px] text-slate-400 font-mono pl-3">· {m}</div>
                    ))}
                  </div>
                )}
                {ollamaMsg && <p className="text-[10px] text-slate-500">{ollamaMsg}</p>}
                <button onClick={loadOllama} disabled={ollamaBusy}
                  className="btn-xs bg-emerald-600/20 border-emerald-500/30 text-emerald-300 hover:bg-emerald-600/40 disabled:opacity-40 flex items-center gap-1">
                  {ollamaBusy ? <Loader size={10} className="animate-spin" /> : <Server size={10} />} Refresh
                </button>
              </div>
            )}

            {tab === 'hf' && (
              <div className="space-y-2">
                <p className="text-[10px] text-slate-500">
                  Hugging Face fallback. Key at{' '}
                  <span className="text-cyan-500">huggingface.co/settings/tokens</span>
                </p>
                <KeyRow
                  placeholder="hf_..." value={hKey} onChange={setHKey}
                  showKey={hShow} onToggleShow={() => setHShow(!hShow)}
                  maskedKey={hMasked} hasKey={hHas}
                />
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={hSave} disabled={!hKey.trim() || !!hBusy}
                    className="btn-xs bg-emerald-600/20 border-emerald-500/30 text-emerald-300 hover:bg-emerald-600/40 disabled:opacity-40 flex items-center gap-1">
                    {hBusy === 'save' ? <Loader size={10} className="animate-spin" /> : <Save size={10} />} Save
                  </button>
                  <button onClick={hTest} disabled={!!hBusy}
                    className="btn-xs bg-cyan-600/20 border-cyan-500/30 text-cyan-300 hover:bg-cyan-600/40 disabled:opacity-40 flex items-center gap-1">
                    {hBusy === 'test' ? <Loader size={10} className="animate-spin" /> : <TestTube2 size={10} />} Test
                  </button>
                  {hHas && (
                    <button onClick={hDel} disabled={!!hBusy}
                      className="btn-xs bg-red-600/20 border-red-500/30 text-red-300 hover:bg-red-600/40 disabled:opacity-40 flex items-center gap-1">
                      {hBusy === 'del' ? <Loader size={10} className="animate-spin" /> : <Trash2 size={10} />} Clear
                    </button>
                  )}
                </div>
                <StatusChip status={hStatus} message={hMsg} />
              </div>
            )}

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
