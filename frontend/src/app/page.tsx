'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Globe, Mic, Activity, LayoutDashboard, BarChart2, ScrollText, Shield, Settings, Lock } from 'lucide-react';
import HeaderStatusBar from '@/components/HeaderStatusBar';
import VisionFeedPanel from '@/components/VisionFeedPanel';
import NeuralCognitionCore from '@/components/NeuralCognitionCore';
import CognitiveInsightPanel from '@/components/CognitiveInsightPanel';
import ProviderSettingsPanel from '@/components/ProviderSettingsPanel';
import ModelStatusPanel from '@/components/ModelStatusPanel';
import MemoryPanel from '@/components/MemoryPanel';
import DocumentReaderPanel from '@/components/DocumentReaderPanel';
import AudioPlayer from '@/components/AudioPlayer';
import DiagnosticsPanel from '@/components/DiagnosticsPanel';
import { sendChat, getHealth, WS_URL, type ModelMeta } from '@/lib/api';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  vision?: string;
  timestamp: Date;
}

function safeErrMsg(err: any): string {
  const detail = err?.response?.data?.detail;
  if (!detail) return err?.message || 'Request failed.';
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d: any) => (typeof d === 'string' ? d : d?.msg || d?.message || JSON.stringify(d)))
      .join('; ');
  }
  if (typeof detail === 'object') {
    return detail?.msg || detail?.message || JSON.stringify(detail);
  }
  return String(detail);
}

function safeStr(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(safeStr).join(', ');
  if (typeof value === 'object') {
    const v = value as any;
    return v?.msg || v?.message || v?.detail || JSON.stringify(value);
  }
  return String(value);
}

export default function HomePage() {
  const [input, setInput]               = useState('');
  const [messages, setMessages]         = useState<Message[]>([]);
  const [isThinking, setIsThinking]     = useState(false);
  const [isListening, setIsListening]   = useState(false);
  const [image, setImage]               = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [health, setHealth]             = useState<any>(null);
  const [latency, setLatency]           = useState<number | null>(null);
  const [memoryUsed, setMemoryUsed]     = useState(0);
  const [audioUrl, setAudioUrl]         = useState<string | null>(null);
  const [lang, setLang]                 = useState('en');
  const [generateAudio, setGenerateAudio] = useState(false);
  const [wsConnected, setWsConnected]   = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming]   = useState(false);
  const [currentResponse, setCurrentResponse] = useState('');
  const [visionAnalysis, setVisionAnalysis]   = useState('');
  const [modelMeta, setModelMeta]       = useState<ModelMeta | null>(null);
  const [memoryEnabled, setMemoryEnabled] = useState(true);

  const wsRef           = useRef<WebSocket | null>(null);
  const wsStartTimeRef  = useRef<number>(0);
  const wsPendingMsgRef = useRef<string | null>(null);

  // Health polling
  useEffect(() => {
    getHealth().then(setHealth).catch(() => {});
    const t = setInterval(() => getHealth().then(setHealth).catch(() => {}), 15000);
    return () => clearInterval(t);
  }, []);

  // WebSocket connection
  useEffect(() => {
    const connect = () => {
      const ws = new WebSocket(WS_URL);
      ws.onopen  = () => setWsConnected(true);
      ws.onclose = () => { setWsConnected(false); setTimeout(connect, 3000); };
      ws.onerror = () => ws.close();
      ws.onmessage = (e) => {
        try {
          const d = JSON.parse(e.data);
          if (d.type === 'token') {
            setStreamingText(prev => prev + d.content);
            setIsStreaming(true);
          } else if (d.type === 'phase') {
            setIsThinking(true);
          } else if (d.type === 'stream_end') {
            const full = d.full_response || '';
            setLatency(Date.now() - wsStartTimeRef.current);
            if (d.memory_used != null) setMemoryUsed(prev => prev + d.memory_used);
            setStreamingText('');
            setIsStreaming(false);
            setCurrentResponse(full);
            setIsThinking(false);
            if (wsPendingMsgRef.current !== null) {
              setMessages(prev => [...prev, {
                id: Date.now().toString(), role: 'assistant',
                content: full, timestamp: new Date(),
              }]);
              wsPendingMsgRef.current = null;
            }
          }
        } catch {}
      };
      wsRef.current = ws;
    };
    connect();
    return () => wsRef.current?.close();
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!input.trim() && !image) return;
    const userMsg = input.trim();
    setInput('');
    setIsThinking(true);
    setCurrentResponse('');
    setVisionAnalysis('');
    setAudioUrl(null);

    setMessages(prev => [...prev, {
      id: Date.now().toString(), role: 'user',
      content: userMsg || '[Image / camera frame uploaded]',
      timestamp: new Date(),
    }]);

    // Text-only + WS open → stream via WebSocket
    const useWS = !image && !generateAudio && wsRef.current?.readyState === WebSocket.OPEN;
    if (useWS) {
      wsStartTimeRef.current = Date.now();
      wsPendingMsgRef.current = userMsg;
      wsRef.current!.send(JSON.stringify({ type: 'chat', message: userMsg }));
      return;
    }

    // Image / audio / WS unavailable → HTTP POST
    const t0 = Date.now();
    try {
      const result = await sendChat(userMsg, image, lang, generateAudio);
      setLatency(Date.now() - t0);
      setMemoryUsed(prev => prev + result.memory_used);
      setCurrentResponse(safeStr(result.response));
      setVisionAnalysis(safeStr(result.vision_analysis));
      if (result.audio_url) setAudioUrl(result.audio_url);
      if (result.model_meta) setModelMeta(result.model_meta);
      setMessages(prev => [...prev, {
        id: Date.now().toString(), role: 'assistant',
        content: result.response, vision: result.vision_analysis,
        timestamp: new Date(),
      }]);
    } catch (err: any) {
      const msg = safeErrMsg(err) || 'Backend unreachable. Is the server running?';
      setCurrentResponse(msg);
      setMessages(prev => [...prev, {
        id: Date.now().toString(), role: 'assistant',
        content: msg, timestamp: new Date(),
      }]);
    } finally {
      setIsThinking(false);
      setIsStreaming(false);
      setImage(null);
      setImagePreview(null);
    }
  }, [input, image, lang, generateAudio]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
  };

  const handleCameraCapture = (file: File, preview: string) => {
    setImage(file);
    setImagePreview(preview);
  };

  const lastUserMsg = [...messages].reverse().find(m => m.role === 'user');

  const statusRows = [
    { label: 'Backend',  value: health?.backend === 'healthy' ? 'ONLINE' : (health ? 'ERROR' : 'OFFLINE'),                                color: health?.backend === 'healthy' ? 'text-emerald-400' : 'text-red-400'    },
    { label: 'Provider', value: health?.byok_active ? 'HF CLOUD' : (health?.hf_key_active ? 'HF DEV' : 'NO KEY'),                         color: (health?.byok_active || health?.hf_key_active) ? 'text-cyan-400' : 'text-yellow-400' },
    { label: 'Ollama',   value: health?.ollama_running ? 'RUNNING' : 'STOPPED',                                                            color: health?.ollama_running ? 'text-emerald-400' : 'text-yellow-400'       },
    { label: 'Memory',   value: `${memoryUsed} items`,                                                                                     color: 'text-cyan-400'                                                        },
    { label: 'Latency',  value: latency != null ? `${latency}ms` : '—',                                                                    color: latency == null ? 'text-slate-600' : latency < 2000 ? 'text-emerald-400' : 'text-yellow-400' },
    { label: 'WS',       value: wsConnected ? 'CONNECTED' : 'OFFLINE',                                                                    color: wsConnected ? 'text-emerald-400' : 'text-red-400'                      },
  ];

  const [activeFooter, setActiveFooter] = useState('dashboard');
  const [clock, setClock] = useState('');
  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  const footerLinks = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'analytics', label: 'Analytics',  icon: BarChart2 },
    { id: 'logs',      label: 'Logs',       icon: ScrollText },
    { id: 'security',  label: 'Security',   icon: Shield },
    { id: 'settings',  label: 'Settings',   icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col neural-grid">

      {/* ── Premium Header ──────────────────────────────────────────────── */}
      <HeaderStatusBar
        wsConnected={wsConnected}
        isThinking={isThinking}
        lastInput={lastUserMsg?.content}
      />

      {/* ── Scrollable content ──────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4 pb-20">

        {/* ── Main 3-panel row ───────────────────────────────────────── */}
        <div
          className="grid grid-cols-1 lg:grid-cols-3 gap-4"
          style={{ height: 'clamp(520px, 63vh, 700px)' }}
        >
          {/* Left: Vision Feed */}
          <VisionFeedPanel
            image={image}
            imagePreview={imagePreview}
            onImage={(f, p) => { setImage(f); setImagePreview(p); }}
            onClear={() => { setImage(null); setImagePreview(null); }}
            onCameraCapture={handleCameraCapture}
            health={health}
            latency={latency}
            isThinking={isThinking}
          />

          {/* Center: Neural Cognition Core */}
          <NeuralCognitionCore
            isThinking={isThinking}
            isListening={isListening}
            memoryUsed={memoryUsed}
            latency={latency}
            messages={messages}
            streamingText={streamingText}
            isStreaming={isStreaming}
            input={input}
            onInputChange={setInput}
            onSubmit={handleSubmit}
            onKeyDown={handleKeyDown}
            onVoiceTranscript={text => setInput(prev => prev + text)}
            setIsListening={setIsListening}
            lang={lang}
            image={image}
            onClearImage={() => { setImage(null); setImagePreview(null); }}
            wsConnected={wsConnected}
          />

          {/* Right: Cognitive Insight Engine */}
          <CognitiveInsightPanel
            visionAnalysis={visionAnalysis}
            response={currentResponse}
            isStreaming={isStreaming}
            streamingText={streamingText}
            isThinking={isThinking}
          />
        </div>

        {/* Audio player (visible only when audio response exists) */}
        <AudioPlayer audioUrl={audioUrl} />

        {/* ── Bottom 6-panel row ─────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">

          {/* 1. Provider Settings — BYOK API key panel */}
          <ProviderSettingsPanel />

          {/* 2. Memory Core */}
          <MemoryPanel
            memoryUsed={memoryUsed}
            memoryEnabled={memoryEnabled}
            onToggle={setMemoryEnabled}
          />

          {/* 3. PDF Reader */}
          <DocumentReaderPanel />

          {/* 4. Model Status */}
          <ModelStatusPanel modelMeta={modelMeta} />

          {/* 5. Voice Assistant */}
          <div className="glass-panel p-4 space-y-3">
            <h3 className="text-xs font-mono text-purple-400 uppercase tracking-wider flex items-center gap-2">
              <Mic size={12} /> Voice Assistant
            </h3>
            <div className="flex items-center gap-2">
              <Globe size={12} className="text-slate-400 flex-shrink-0" />
              <select
                value={lang}
                onChange={e => setLang(e.target.value)}
                className="flex-1 bg-[rgba(0,0,0,0.4)] border border-slate-700 rounded-lg px-2 py-1
                  text-[11px] text-slate-300 focus:outline-none focus:border-purple-500/50"
              >
                <option value="en">English</option>
                <option value="bn">Bangla</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={generateAudio}
                onChange={e => setGenerateAudio(e.target.checked)}
                className="w-3.5 h-3.5 accent-purple-500"
              />
              Generate voice response
            </label>
            <p className="text-[10px] text-slate-600 leading-relaxed">
              Voice input via mic button in chat panel above.
            </p>
          </div>

          {/* 6. Usage & Status */}
          <div className="glass-panel p-4 space-y-2">
            <h3 className="text-xs font-mono text-yellow-400 uppercase tracking-wider flex items-center gap-2">
              <Activity size={12} /> Usage & Status
            </h3>
            <div className="space-y-1.5">
              {statusRows.map(row => (
                <div key={row.label} className="flex justify-between items-center">
                  <span className="text-[10px] text-slate-500 font-mono">{row.label}</span>
                  <span className={`text-[10px] font-mono font-bold ${row.color}`}>{row.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Diagnostics panel (full-width, collapsed by default) ────── */}
        <DiagnosticsPanel />

      </div>

      {/* ── Footer Navigation ───────────────────────────────────────────── */}
      <footer className="footer-nav fixed bottom-0 left-0 right-0 z-40 h-14 flex items-center px-4 gap-2">

        {/* Nav links */}
        <div className="flex items-center gap-1 flex-1">
          {footerLinks.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveFooter(id)}
              className={`footer-nav-btn ${activeFooter === id ? 'active' : ''}`}
            >
              <Icon size={13} />
              <span className="hidden sm:block">{label}</span>
            </button>
          ))}
        </div>

        {/* Security badge */}
        <div className="hidden md:flex items-center gap-3 ml-auto">
          <div className="flex items-center gap-1.5 text-[9px] font-mono text-slate-600">
            <Lock size={9} className="text-emerald-600" />
            Data Encrypted · AES-256
          </div>
          <div className="w-px h-4 bg-slate-800" />
          <div className="text-[9px] font-mono text-slate-700">{clock}</div>
        </div>
      </footer>
    </div>
  );
}
