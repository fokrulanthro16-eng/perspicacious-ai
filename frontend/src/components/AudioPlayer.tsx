'use client';
import { useRef, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Volume2, VolumeX, Play, Pause } from 'lucide-react';

interface AudioPlayerProps {
  audioUrl: string | null;
}

export default function AudioPlayer({ audioUrl }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (audioUrl && audioRef.current) {
      audioRef.current.src = `http://localhost:8000${audioUrl}`;
      audioRef.current.play().catch(() => {});
      setPlaying(true);
    }
  }, [audioUrl]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (playing) { audioRef.current.pause(); setPlaying(false); }
    else { audioRef.current.play(); setPlaying(true); }
  };

  if (!audioUrl) return null;

  return (
    <motion.div
      className="glass-panel p-3 flex items-center gap-3 border border-purple-500/20"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <audio
        ref={audioRef}
        muted={muted}
        onEnded={() => setPlaying(false)}
        className="hidden"
      />
      <button
        onClick={togglePlay}
        className="p-2 rounded-lg bg-purple-500/20 border border-purple-500/30 text-purple-300 hover:bg-purple-500/30"
      >
        {playing ? <Pause size={14} /> : <Play size={14} />}
      </button>

      <div className="flex-1">
        <div className="flex gap-0.5 items-center h-6">
          {Array.from({ length: 20 }).map((_, i) => (
            <motion.div
              key={i}
              className="w-0.5 bg-purple-400 rounded-full"
              animate={playing ? { height: [4, Math.random() * 16 + 4, 4] } : { height: 4 }}
              transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.05 }}
            />
          ))}
        </div>
      </div>

      <button
        onClick={() => setMuted(!muted)}
        className="p-2 rounded-lg text-slate-400 hover:text-purple-300"
      >
        {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
      </button>
    </motion.div>
  );
}
