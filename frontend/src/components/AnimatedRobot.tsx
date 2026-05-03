'use client';
import { motion } from 'framer-motion';

export type RobotState = 'idle' | 'listening' | 'processing' | 'speaking';

interface Props {
  state: RobotState;
  size?: number;
}

const MOUTH_BARS = [0.4, 0.7, 1.0, 0.8, 0.5, 0.9, 0.6];

export default function AnimatedRobot({ state, size = 120 }: Props) {
  const s = size;
  const cx = s / 2;

  const isProcessing = state === 'processing';
  const isListening  = state === 'listening';
  const isSpeaking   = state === 'speaking';

  // Color palette per state
  const primary   = isProcessing ? '#8b5cf6' : isListening ? '#00ff88' : isSpeaking ? '#00d4ff' : '#00d4ff';
  const secondary = isProcessing ? '#c084fc' : isListening ? '#34d399' : isSpeaking ? '#818cf8' : '#818cf8';
  const glow      = isProcessing ? 'rgba(139,92,246,0.7)' : isListening ? 'rgba(0,255,136,0.6)' : isSpeaking ? 'rgba(0,212,255,0.6)' : 'rgba(0,212,255,0.2)';

  return (
    <motion.div
      style={{ width: s, height: s, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      animate={state === 'idle' ? { scale: [1, 1.015, 1] } : {}}
      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
    >
      {/* Outer glow */}
      <motion.div
        style={{
          position: 'absolute',
          width: s * 0.9, height: s * 0.9,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${glow} 0%, transparent 70%)`,
          pointerEvents: 'none',
        }}
        animate={isProcessing ? { scale: [1, 1.15, 1], opacity: [0.7, 1, 0.7] } : { opacity: [0.4, 0.7, 0.4] }}
        transition={{ duration: isProcessing ? 0.8 : 2.5, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Orbital rings (processing = fast, else slow) */}
      {[s * 0.72, s * 0.88].map((diameter, i) => (
        <motion.div
          key={diameter}
          style={{
            position: 'absolute',
            width: diameter, height: diameter,
            borderRadius: '50%',
            border: `1px solid ${i === 0 ? 'rgba(139,92,246,0.35)' : 'rgba(0,212,255,0.25)'}`,
            pointerEvents: 'none',
          }}
          animate={{ rotate: i === 0 ? 360 : -360 }}
          transition={{
            duration: isProcessing ? 1.2 + i * 0.6 : 8 + i * 4,
            repeat: Infinity,
            ease: 'linear',
          }}
        />
      ))}

      {/* Orbit dot */}
      <motion.div
        style={{
          position: 'absolute',
          width: 5, height: 5,
          borderRadius: '50%',
          background: primary,
          boxShadow: `0 0 6px ${primary}`,
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: isProcessing ? 1.2 : 5, repeat: Infinity, ease: 'linear' }}
        // offset from center
        transformTemplate={({ rotate }) => `rotate(${rotate}) translateX(${s * 0.36}px)`}
      />

      {/* Robot SVG */}
      <svg
        width={s * 0.58}
        height={s * 0.58}
        viewBox="0 0 80 90"
        fill="none"
        style={{ position: 'relative', zIndex: 2 }}
      >
        {/* Antenna */}
        <line x1="40" y1="8" x2="40" y2="18" stroke={primary} strokeWidth="2" strokeLinecap="round" />
        <motion.circle
          cx={40} cy={5} r={3.5}
          fill={primary}
          style={{ filter: `drop-shadow(0 0 4px ${primary})` }}
          animate={isListening ? { r: [3.5, 5.5, 3.5], opacity: [1, 0.5, 1] } : isProcessing ? { r: [3.5, 6, 3.5] } : {}}
          transition={{ duration: isProcessing ? 0.6 : 0.8, repeat: Infinity }}
        />

        {/* Head */}
        <motion.rect
          x={16} y={18} width={48} height={36} rx={8}
          fill="rgba(15,15,30,0.9)"
          stroke={primary}
          strokeWidth="1.5"
          style={{ filter: `drop-shadow(0 0 6px ${glow})` }}
          animate={isProcessing ? { stroke: [primary, secondary, primary] } : {}}
          transition={{ duration: 0.8, repeat: Infinity }}
        />

        {/* Eyes */}
        {/* Left eye */}
        <motion.ellipse
          cx={30} cy={32} rx={6} ry={6}
          fill="rgba(0,0,0,0.8)" stroke={primary} strokeWidth="1"
        />
        <motion.circle
          cx={30} cy={32} r={3}
          fill={primary}
          style={{ filter: `drop-shadow(0 0 4px ${primary})` }}
          animate={
            state === 'idle'
              ? { scaleY: [1, 0.1, 1], opacity: [1, 0.8, 1] }
              : isProcessing
              ? { opacity: [1, 0.3, 1] }
              : {}
          }
          transition={
            state === 'idle'
              ? { duration: 0.12, repeat: Infinity, repeatDelay: 3.5 }
              : { duration: 0.4, repeat: Infinity }
          }
        />

        {/* Right eye */}
        <motion.ellipse
          cx={50} cy={32} rx={6} ry={6}
          fill="rgba(0,0,0,0.8)" stroke={primary} strokeWidth="1"
        />
        <motion.circle
          cx={50} cy={32} r={3}
          fill={primary}
          style={{ filter: `drop-shadow(0 0 4px ${primary})` }}
          animate={
            state === 'idle'
              ? { scaleY: [1, 0.1, 1], opacity: [1, 0.8, 1] }
              : isProcessing
              ? { opacity: [1, 0.3, 1] }
              : {}
          }
          transition={
            state === 'idle'
              ? { duration: 0.12, repeat: Infinity, repeatDelay: 3.5, delay: 0.05 }
              : { duration: 0.4, repeat: Infinity, delay: 0.2 }
          }
        />

        {/* Mouth — static when idle/thinking, bars when speaking */}
        {isSpeaking ? (
          MOUTH_BARS.map((h, i) => (
            <motion.rect
              key={i}
              x={22 + i * 6} y={47}
              width={4}
              height={h * 6}
              rx={1}
              fill={secondary}
              style={{ transformOrigin: `${22 + i * 6 + 2}px 53px`, filter: `drop-shadow(0 0 3px ${secondary})` }}
              animate={{ scaleY: [h, h * 0.3 + 0.1, h] }}
              transition={{ duration: 0.35, repeat: Infinity, delay: i * 0.05, ease: 'easeInOut' }}
            />
          ))
        ) : (
          <motion.path
            d="M26 49 Q40 56 54 49"
            stroke={primary} strokeWidth="2" strokeLinecap="round" fill="none"
            animate={isListening ? { d: ['M26 49 Q40 56 54 49', 'M26 52 Q40 59 54 52', 'M26 49 Q40 56 54 49'] } : {}}
            transition={{ duration: 0.6, repeat: Infinity }}
          />
        )}

        {/* Ear fins */}
        <motion.rect
          x={8} y={24} width={8} height={16} rx={3}
          fill="rgba(15,15,30,0.9)" stroke={primary} strokeWidth="1.2"
          animate={isListening ? { stroke: [primary, secondary, primary], scaleX: [1, 1.3, 1] } : {}}
          transition={{ duration: 0.5, repeat: Infinity }}
          style={{ transformOrigin: '16px 32px' }}
        />
        <motion.rect
          x={64} y={24} width={8} height={16} rx={3}
          fill="rgba(15,15,30,0.9)" stroke={primary} strokeWidth="1.2"
          animate={isListening ? { stroke: [primary, secondary, primary], scaleX: [1, 1.3, 1] } : {}}
          transition={{ duration: 0.5, repeat: Infinity, delay: 0.1 }}
          style={{ transformOrigin: '64px 32px' }}
        />

        {/* Neck */}
        <rect x={34} y={54} width={12} height={8} rx={2} fill="rgba(15,15,30,0.9)" stroke={primary} strokeWidth="1" />

        {/* Body */}
        <motion.rect
          x={14} y={62} width={52} height={26} rx={8}
          fill="rgba(15,15,30,0.9)"
          stroke={secondary}
          strokeWidth="1.5"
          animate={isProcessing ? { stroke: [secondary, primary, secondary] } : {}}
          transition={{ duration: 0.8, repeat: Infinity }}
        />

        {/* Chest panel — 3 indicator lights */}
        {[0, 1, 2].map(i => (
          <motion.circle
            key={i}
            cx={30 + i * 10} cy={75} r={3}
            fill={primary}
            style={{ filter: `drop-shadow(0 0 4px ${primary})` }}
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: isProcessing ? 0.4 : 1.6, repeat: Infinity, delay: i * (isProcessing ? 0.13 : 0.4) }}
          />
        ))}
      </svg>

      {/* Pulse ring for listening */}
      {isListening && (
        <motion.div
          style={{
            position: 'absolute',
            width: s * 0.55, height: s * 0.55,
            borderRadius: '50%',
            border: `1px solid ${primary}`,
            pointerEvents: 'none',
          }}
          animate={{ scale: [1, 1.6], opacity: [0.7, 0] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
    </motion.div>
  );
}
