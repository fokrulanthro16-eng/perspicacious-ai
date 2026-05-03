'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff } from 'lucide-react';
import { transcribe } from '@/lib/api';

interface VoiceButtonProps {
  onTranscript: (text: string) => void;
  isListening: boolean;
  setIsListening: (v: boolean) => void;
  lang?: string;
}

// Map app language codes to BCP-47 tags used by Speech APIs
function toBCP47(lang: string): string {
  const map: Record<string, string> = { en: 'en-US', bn: 'bn-BD' };
  return map[lang] ?? lang;
}

export default function VoiceButton({
  onTranscript,
  isListening,
  setIsListening,
  lang = 'en',
}: VoiceButtonProps) {
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [browserSTT, setBrowserSTT] = useState(false);
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setBrowserSTT(!!SR);
  }, []);

  // ── Browser Web Speech API path ──────────────────────────────────────────
  const startBrowserSTT = useCallback(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = toBCP47(lang);
    rec.onresult = (e: any) => {
      onTranscript(e.results[0][0].transcript);
      setIsListening(false);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  }, [lang, onTranscript, setIsListening]);

  const stopBrowserSTT = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, [setIsListening]);

  // ── Backend STT path (MediaRecorder → /transcribe) ───────────────────────
  const startBackendSTT = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        setRecording(false);
        setIsListening(false);
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        try {
          const result = await transcribe(blob, toBCP47(lang));
          if (result.transcript) onTranscript(result.transcript);
        } catch {
          // transcription failed silently — user sees no text
        }
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  }, [lang, onTranscript, setIsListening]);

  const stopBackendSTT = useCallback(() => {
    mediaRecorderRef.current?.stop();
  }, []);

  const toggle = () => {
    if (browserSTT) {
      isListening ? stopBrowserSTT() : startBrowserSTT();
    } else {
      recording ? stopBackendSTT() : startBackendSTT();
    }
  };

  const active = isListening || recording;

  return (
    <motion.button
      onClick={toggle}
      title={browserSTT ? 'Voice input' : 'Record & transcribe'}
      className={`relative flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all
        ${active
          ? 'bg-red-500/20 border border-red-400/50 text-red-300'
          : 'bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/20'
        }`}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
    >
      {active && (
        <motion.div
          className="absolute inset-0 rounded-lg bg-red-500/10"
          animate={{ opacity: [0.3, 0.7, 0.3] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      )}
      {active ? <MicOff size={16} /> : <Mic size={16} />}
      {active ? 'Stop' : 'Voice'}
    </motion.button>
  );
}
