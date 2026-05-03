'use client';
import { motion } from 'framer-motion';

interface AICoreProps {
  isThinking: boolean;
  isListening: boolean;
}

export default function AICore({ isThinking, isListening }: AICoreProps) {
  return (
    <div className="relative flex items-center justify-center w-48 h-48 mx-auto">
      {/* Outer rings */}
      {[1, 2, 3].map((i) => (
        <motion.div
          key={i}
          className="absolute rounded-full border border-cyan-500/20"
          style={{ width: `${i * 56}px`, height: `${i * 56}px` }}
          animate={{ rotate: i % 2 === 0 ? 360 : -360 }}
          transition={{ duration: 4 + i * 2, repeat: Infinity, ease: 'linear' }}
        />
      ))}

      {/* Pulse rings when thinking */}
      {isThinking && (
        <>
          <div className="absolute w-20 h-20 rounded-full border border-cyan-400/40 ping-slow" />
          <div className="absolute w-20 h-20 rounded-full border border-purple-400/30 ping-slow" style={{ animationDelay: '0.8s' }} />
        </>
      )}

      {/* Orbit dots */}
      <motion.div
        className="absolute w-3 h-3 rounded-full bg-cyan-400 shadow-[0_0_8px_#00d4ff]"
        animate={{ rotate: 360 }}
        transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
        style={{ transformOrigin: '0 40px' }}
      />
      <motion.div
        className="absolute w-2 h-2 rounded-full bg-purple-400 shadow-[0_0_8px_#b500ff]"
        animate={{ rotate: -360 }}
        transition={{ duration: 5, repeat: Infinity, ease: 'linear' }}
        style={{ transformOrigin: '0 60px' }}
      />

      {/* Core */}
      <motion.div
        className="relative z-10 w-20 h-20 rounded-full flex items-center justify-center"
        style={{
          background: 'radial-gradient(circle, rgba(0,212,255,0.2) 0%, rgba(181,0,255,0.1) 100%)',
          boxShadow: isThinking
            ? '0 0 40px rgba(0,212,255,0.6), 0 0 80px rgba(181,0,255,0.3)'
            : '0 0 20px rgba(0,212,255,0.3)',
          border: '1px solid rgba(0,212,255,0.4)',
        }}
        animate={isThinking ? { scale: [1, 1.08, 1] } : isListening ? { scale: [1, 1.12, 1] } : {}}
        transition={{ duration: 1.2, repeat: Infinity }}
      >
        {/* Inner hexagon pattern */}
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <polygon
            points="20,4 34,12 34,28 20,36 6,28 6,12"
            stroke={isThinking ? '#00d4ff' : isListening ? '#00ffed' : '#00d4ff'}
            strokeWidth="1.5"
            fill="none"
            opacity="0.8"
          />
          <circle cx="20" cy="20" r="6" fill={isThinking ? '#00d4ff' : '#b500ff'} opacity="0.7" />
          {isThinking && (
            <motion.circle
              cx="20" cy="20" r="6"
              fill="#00d4ff"
              animate={{ r: [6, 10, 6], opacity: [0.7, 0, 0.7] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
          )}
        </svg>
      </motion.div>

      {/* State label */}
      <div className="absolute -bottom-6 text-xs font-mono text-cyan-400/70 text-center w-full">
        {isThinking ? 'REASONING...' : isListening ? 'LISTENING...' : 'STANDBY'}
      </div>
    </div>
  );
}
