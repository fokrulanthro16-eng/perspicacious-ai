'use client';
import { useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Brain, Cpu, Database, Zap, X } from 'lucide-react';
import VoiceButton from './VoiceButton';
import AnimatedRobot, { type RobotState } from './AnimatedRobot';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface Props {
  isThinking: boolean;
  isListening: boolean;
  memoryUsed: number;
  latency: number | null;
  messages: Message[];
  streamingText: string;
  isStreaming: boolean;
  input: string;
  onInputChange: (v: string) => void;
  onSubmit: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onVoiceTranscript: (text: string) => void;
  setIsListening: (v: boolean) => void;
  lang: string;
  image: File | null;
  onClearImage: () => void;
  wsConnected: boolean;
}

const PILLS = ['SENSE', 'REASON', 'LEARN', 'ADAPT'] as const;

/* ── Glowing Brain SVG ──────────────────────────────────────────────────── */
function GlowingBrain({ isThinking, isListening, isStreaming }: {
  isThinking: boolean; isListening: boolean; isStreaming: boolean;
}) {
  const active = isThinking || isStreaming;
  const primary   = isThinking ? '#8b5cf6' : isListening ? '#00ff88' : '#00d4ff';
  const secondary = isThinking ? '#c084fc' : isListening ? '#34d399' : '#818cf8';
  const glowSize  = isThinking ? 28 : 14;

  // Neural node positions (relative to 100×100 viewBox)
  const nodes = [
    { cx: 50, cy: 28 },   // top
    { cx: 72, cy: 38 },   // top-right
    { cx: 76, cy: 58 },   // right
    { cx: 62, cy: 74 },   // bottom-right
    { cx: 38, cy: 74 },   // bottom-left
    { cx: 24, cy: 58 },   // left
    { cx: 28, cy: 38 },   // top-left
    { cx: 50, cy: 52 },   // center
  ];

  // Connection pairs
  const edges = [
    [0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,0],
    [0,7],[1,7],[2,7],[3,7],[4,7],[5,7],[6,7],
  ];

  return (
    <div className="relative flex items-center justify-center" style={{ width: 120, height: 120 }}>
      {/* Outer glow */}
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{
          background: `radial-gradient(circle, ${primary}22 0%, transparent 70%)`,
          filter: `blur(${glowSize}px)`,
        }}
        animate={active ? { scale: [1, 1.15, 1], opacity: [0.6, 1, 0.6] } : { opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: active ? 1.0 : 2.5, repeat: Infinity }}
      />

      {/* Orbit rings */}
      {[70, 90, 110].map((d, i) => (
        <motion.div
          key={d}
          className="absolute rounded-full"
          style={{
            width: d, height: d,
            border: `1px solid ${i % 2 === 0 ? primary + '33' : secondary + '22'}`,
          }}
          animate={{ rotate: i % 2 === 0 ? 360 : -360 }}
          transition={{ duration: active ? 3 + i : 10 + i * 4, repeat: Infinity, ease: 'linear' }}
        />
      ))}

      {/* Brain SVG */}
      <svg
        width={82} height={82}
        viewBox="0 0 100 100"
        fill="none"
        className="relative z-10"
      >
        {/* Neural connections */}
        {edges.map(([a, b], i) => (
          <motion.line
            key={`e${i}`}
            x1={nodes[a].cx} y1={nodes[a].cy}
            x2={nodes[b].cx} y2={nodes[b].cy}
            stroke={i % 3 === 0 ? primary : secondary}
            strokeWidth="0.8"
            strokeOpacity={active ? 0.6 : 0.25}
            animate={{ strokeOpacity: active ? [0.2, 0.7, 0.2] : [0.1, 0.3, 0.1] }}
            transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }}
          />
        ))}

        {/* Brain outline path — two lobe stylized brain */}
        <path
          d="M50 18 C60 14 74 16 78 26 C84 34 84 44 78 52
             C82 58 82 66 76 72 C70 78 62 80 56 76
             C54 82 50 84 46 82 C42 84 38 80 36 76
             C30 80 22 78 16 72 C10 66 10 58 14 52
             C8 44 8 34 14 26 C18 16 32 14 40 18 C42 14 50 14 50 18 Z"
          stroke={primary}
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 ${active ? 6 : 3}px ${primary})` }}
          opacity={active ? 0.9 : 0.6}
        />
        {/* Brain groove line */}
        <motion.path
          d="M50 20 C50 38 50 58 50 78"
          stroke={primary}
          strokeWidth="0.8"
          strokeDasharray="3 3"
          opacity={active ? 0.5 : 0.3}
          animate={{ strokeDashoffset: [0, -12] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
        />
        {/* Cross groove */}
        <path d="M20 50 C34 46 66 46 80 50" stroke={primary} strokeWidth="0.6" opacity="0.3" />

        {/* Neural nodes */}
        {nodes.map((n, i) => (
          <motion.circle
            key={`n${i}`}
            cx={n.cx} cy={n.cy}
            r={i === 7 ? 4 : 2.5}
            fill={i === 7 ? primary : secondary}
            style={{ filter: `drop-shadow(0 0 ${i === 7 ? 6 : 3}px ${i === 7 ? primary : secondary})` }}
            animate={{
              r: active
                ? i === 7
                  ? [4, 6, 4]
                  : [2.5, 3.5, 2.5]
                : [2.5, 3, 2.5],
              opacity: [0.5, 1, 0.5],
            }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              delay: i * 0.15,
              ease: 'easeInOut',
            }}
          />
        ))}
      </svg>

      {/* Orbit dot */}
      <motion.div
        className="absolute w-2 h-2 rounded-full"
        style={{ background: primary, boxShadow: `0 0 8px ${primary}`, top: 10, left: '50%' }}
        animate={{ rotate: 360 }}
        transition={{ duration: active ? 2 : 6, repeat: Infinity, ease: 'linear' }}
        transformTemplate={({ rotate }) => `rotate(${rotate}) translateX(-40px)`}
      />
    </div>
  );
}

export default function NeuralCognitionCore({
  isThinking, isListening, memoryUsed, latency,
  messages, streamingText, isStreaming,
  input, onInputChange, onSubmit, onKeyDown,
  onVoiceTranscript, setIsListening, lang,
  image, onClearImage, wsConnected,
}: Props) {

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const robotState: RobotState = isThinking
    ? 'processing'
    : isListening
    ? 'listening'
    : isStreaming
    ? 'speaking'
    : 'idle';

  const metrics = [
    { label: 'Neural Activity', value: isThinking ? '99.3%' : '12.4%', icon: Brain,    color: 'text-cyan-400' },
    { label: 'Processing',      value: isThinking ? 'ACTIVE' : 'IDLE',  icon: Cpu,      color: 'text-violet-400' },
    { label: 'Memory Index',    value: `${memoryUsed}`,                  icon: Database, color: 'text-emerald-400' },
    { label: 'Thought Velocity',value: latency ? `${latency}ms` : '—',  icon: Zap,      color: 'text-yellow-400' },
  ];

  const stateLabel = robotState === 'processing' ? 'REASONING...'
    : robotState === 'listening' ? 'LISTENING...'
    : robotState === 'speaking'  ? 'SPEAKING...'
    : 'STANDBY';

  const stateLabelColor = robotState === 'processing' ? 'text-violet-400'
    : robotState === 'listening' ? 'text-emerald-400'
    : robotState === 'speaking'  ? 'text-cyan-400'
    : 'text-slate-600';

  return (
    <div className="panel-neural flex flex-col h-full overflow-hidden">

      {/* Panel header */}
      <div className="flex items-center justify-between px-5 pt-4 pb-2 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Brain size={14} className="text-violet-400" />
          <span className="label-mono text-violet-400">Neural Cognition Core</span>
        </div>
        <div className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-400 signal' : 'bg-red-400'}`} />
      </div>

      {/* ── Brain + Robot row ──────────────────────────────────────────── */}
      <div className="flex items-center justify-center gap-2 px-4 flex-shrink-0 relative">

        {/* Neural lines connecting brain to robot */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {isThinking && (
            <motion.div
              className="absolute top-1/2 left-1/2 h-px w-16 -translate-y-1/2 -translate-x-2"
              style={{
                background: 'linear-gradient(90deg, rgba(139,92,246,0.6), rgba(0,212,255,0.3))',
                boxShadow: '0 0 6px rgba(139,92,246,0.4)',
              }}
              animate={{ opacity: [0, 0.8, 0], scaleX: [0.2, 1, 0.2] }}
              transition={{ duration: 1.2, repeat: Infinity }}
            />
          )}
        </div>

        {/* Glowing Brain */}
        <div className="float-y">
          <GlowingBrain isThinking={isThinking} isListening={isListening} isStreaming={isStreaming} />
        </div>

        {/* Divider */}
        <div className="w-px h-20 bg-gradient-to-b from-transparent via-[rgba(139,92,246,0.3)] to-transparent flex-shrink-0" />

        {/* Animated Robot */}
        <div className="float-robot">
          <AnimatedRobot state={robotState} size={110} />
        </div>
      </div>

      {/* State label */}
      <div className={`text-center text-[10px] font-mono mb-1 flex-shrink-0 ${stateLabelColor}`}>
        {stateLabel}
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-2 gap-1.5 mx-4 flex-shrink-0">
        {metrics.map(m => (
          <div key={m.label} className="metric-card px-2.5 py-1.5 flex items-center gap-1.5">
            <m.icon size={9} className={m.color} />
            <span className="text-[8px] text-slate-600 tracking-wider truncate">{m.label}</span>
            <span className={`text-[9px] font-mono font-bold ml-auto ${m.color}`}>{m.value}</span>
          </div>
        ))}
      </div>

      {/* Capability pills */}
      <div className="flex items-center gap-1.5 px-4 mt-2.5 flex-shrink-0">
        {PILLS.map((pill, i) => (
          <motion.div
            key={pill}
            className={`cap-pill text-[9px] flex-1 text-center ${
              isThinking ? 'cap-pill-on' : 'cap-pill-on'
            }`}
            animate={isThinking ? { opacity: [0.5, 1, 0.5] } : {}}
            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.3 }}
          >
            {pill}
          </motion.div>
        ))}
      </div>

      {/* Chat history */}
      <div className="flex-1 min-h-0 mx-4 mt-3 overflow-y-auto scrollbar-thin space-y-2 pb-1">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-2 opacity-30">
            <Brain size={22} className="text-violet-500" />
            <span className="text-[10px] font-mono text-slate-600 tracking-widest">AWAITING FIRST SIGNAL</span>
          </div>
        )}

        <AnimatePresence>
          {messages.map(msg => (
            <motion.div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className={`max-w-[85%] px-3 py-2 rounded-xl text-xs ${
                msg.role === 'user'
                  ? 'bg-[rgba(139,92,246,0.16)] border border-[rgba(139,92,246,0.32)] text-violet-100'
                  : 'bg-[rgba(0,212,255,0.07)] border border-[rgba(0,212,255,0.22)] text-slate-200'
              }`}>
                <p className="leading-relaxed">
                  {typeof msg.content === 'string'
                    ? msg.content
                    : (Array.isArray(msg.content)
                        ? (msg.content as any[]).map((d: any) => d?.msg || d?.message || JSON.stringify(d)).join('; ')
                        : JSON.stringify(msg.content))}
                </p>
                <p className="text-[9px] mt-1 opacity-30 font-mono">{msg.timestamp.toLocaleTimeString()}</p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Live streaming bubble */}
        {isStreaming && streamingText && (
          <motion.div
            className="flex justify-start"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="max-w-[85%] px-3 py-2 rounded-xl text-xs
              bg-[rgba(0,212,255,0.07)] border border-[rgba(0,212,255,0.22)] text-slate-200">
              <p className="leading-relaxed whitespace-pre-wrap">
                {streamingText}
                <span className="cursor-blink text-cyan-400">▋</span>
              </p>
            </div>
          </motion.div>
        )}

        {/* Thinking indicator */}
        {isThinking && !isStreaming && (
          <div className="flex justify-start">
            <div className="px-3 py-2 rounded-xl bg-[rgba(139,92,246,0.08)]
              border border-[rgba(139,92,246,0.22)] flex items-center gap-1.5">
              {[0, 1, 2].map(i => (
                <motion.div key={i} className="w-1 h-1 rounded-full bg-violet-400"
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.2 }}
                />
              ))}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input bar */}
      <div className="mx-4 mb-4 mt-2 flex-shrink-0">
        {image && (
          <motion.div
            className="flex items-center gap-2 text-[10px] text-violet-300 mb-1.5
              bg-[rgba(139,92,246,0.10)] rounded-lg px-2.5 py-1 border border-[rgba(139,92,246,0.25)]"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
          >
            <span className="truncate">📎 {image.name}</span>
            <button onClick={onClearImage} className="ml-auto text-red-400 hover:text-red-300 flex-shrink-0">
              <X size={10} />
            </button>
          </motion.div>
        )}

        <div className="flex items-end gap-2 px-3 py-2.5 rounded-xl
          bg-[rgba(0,0,0,0.55)] border border-[rgba(139,92,246,0.28)]
          focus-within:border-[rgba(139,92,246,0.55)]
          focus-within:shadow-[0_0_20px_rgba(139,92,246,0.12)]
          transition-all">
          <textarea
            value={input}
            onChange={e => onInputChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Send a signal to the neural core…"
            rows={2}
            className="flex-1 bg-transparent text-slate-200 placeholder-slate-700 resize-none
              focus:outline-none text-xs leading-relaxed"
          />
          <div className="flex flex-col gap-1.5 flex-shrink-0">
            <VoiceButton
              onTranscript={onVoiceTranscript}
              isListening={isListening}
              setIsListening={setIsListening}
              lang={lang}
            />
            <motion.button
              onClick={onSubmit}
              disabled={isThinking || (!input.trim() && !image)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg
                bg-gradient-to-br from-violet-600 to-cyan-600
                text-white text-[11px] font-mono font-bold
                disabled:opacity-30 disabled:cursor-not-allowed
                hover:from-violet-500 hover:to-cyan-500
                shadow-[0_0_16px_rgba(139,92,246,0.4)]
                hover:shadow-[0_0_24px_rgba(139,92,246,0.6)]
                transition-all"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
            >
              {isThinking ? (
                <motion.div
                  className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.7, repeat: Infinity }}
                />
              ) : (
                <Send size={12} />
              )}
              {isThinking ? 'PROC' : 'SEND'}
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}
