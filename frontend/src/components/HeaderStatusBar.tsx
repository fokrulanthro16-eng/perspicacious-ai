'use client';
import { motion } from 'framer-motion';
import { Bell, Shield, Cloud, Wifi, WifiOff, Hexagon, Search, Cpu } from 'lucide-react';

interface Props {
  wsConnected: boolean;
  isThinking: boolean;
  lastInput?: string;
}

export default function HeaderStatusBar({ wsConnected, isThinking, lastInput }: Props) {
  return (
    <header className="sticky top-0 z-50 h-16 flex items-center px-5 gap-4
      border-b border-[rgba(0,212,255,0.14)]
      bg-[rgba(1,6,18,0.97)] backdrop-blur-2xl
      shadow-[0_4px_40px_rgba(0,0,0,0.5),0_1px_0_rgba(0,212,255,0.06)_inset]">

      {/* ── Logo ─────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 flex-shrink-0">
        <motion.div
          className="relative w-9 h-9"
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
        >
          <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-cyan-400 via-violet-500 to-cyan-500 opacity-90
            shadow-[0_0_20px_rgba(0,212,255,0.5)]" />
          <div className="absolute inset-0 flex items-center justify-center">
            <Hexagon size={19} className="text-white fill-white/15" />
          </div>
        </motion.div>
        <div className="hidden sm:block">
          <div className="text-[15px] font-black tracking-[0.22em] neon-text leading-none">PERSPICACIOUS</div>
          <div className="text-[9px] tracking-[0.2em] text-slate-500 uppercase font-mono mt-0.5">
            Hybrid Vision Intelligence
          </div>
        </div>
      </div>

      {/* ── Centre command bar ────────────────────────────────────────── */}
      <div className="flex-1 flex justify-center px-4">
        <div className="command-bar hidden md:flex items-center gap-3 max-w-lg w-full px-4 py-2">

          <Search size={12} className="text-slate-600 flex-shrink-0" />

          <span className="text-[11px] text-slate-500 font-mono truncate flex-1 text-center select-none">
            {isThinking
              ? '⟳ Processing neural query...'
              : lastInput
                ? lastInput.slice(0, 60) + (lastInput.length > 60 ? '…' : '')
                : 'Ask anything — BYOK Edition  •  Powered by Hugging Face'}
          </span>

          {isThinking && (
            <motion.div className="flex gap-0.5 flex-shrink-0">
              {[0, 1, 2].map(i => (
                <motion.div
                  key={i}
                  className="w-1 h-1 rounded-full bg-cyan-400"
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.18 }}
                />
              ))}
            </motion.div>
          )}

          {!isThinking && (
            <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
              wsConnected ? 'bg-emerald-400 signal' : 'bg-red-400'
            }`} />
          )}
        </div>
      </div>

      {/* ── Status chips ─────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-shrink-0">

        <div className={`chip ${wsConnected ? 'chip-online' : 'chip-warning'}`}>
          {wsConnected ? <Wifi size={9} /> : <WifiOff size={9} />}
          {wsConnected ? 'Online' : 'Offline'}
        </div>

        <div className="chip chip-cloud hidden sm:inline-flex">
          <Cloud size={9} /> HF Cloud
        </div>

        <div className="chip chip-secure hidden lg:inline-flex">
          <Shield size={9} /> Secure
        </div>

        {/* Processing indicator */}
        {isThinking && (
          <motion.div
            className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-full
              bg-[rgba(139,92,246,0.15)] border border-[rgba(139,92,246,0.4)]
              text-[10px] font-mono text-violet-300"
            animate={{ opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 1, repeat: Infinity }}
          >
            <Cpu size={9} />
            THINKING
          </motion.div>
        )}

        {/* Notification */}
        <button className="relative p-1.5 rounded-lg text-slate-500 hover:text-slate-300
          hover:bg-[rgba(0,212,255,0.07)] transition-colors">
          <Bell size={15} />
          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-cyan-400
            shadow-[0_0_6px_rgba(0,212,255,0.8)]" />
        </button>

        {/* Avatar */}
        <motion.div
          className="w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center
            bg-gradient-to-br from-violet-500 via-cyan-500 to-violet-600
            text-[11px] font-black text-white cursor-pointer
            ring-1 ring-[rgba(0,212,255,0.35)]
            shadow-[0_0_16px_rgba(0,212,255,0.3)]"
          whileHover={{ scale: 1.08, boxShadow: '0 0 24px rgba(0,212,255,0.5)' }}
          transition={{ duration: 0.15 }}
        >
          AI
        </motion.div>
      </div>
    </header>
  );
}
