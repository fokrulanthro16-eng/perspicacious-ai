'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, CameraOff, Aperture, AlertTriangle, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';

interface Props {
  onCapture: (file: File, preview: string) => void;
}

export default function CameraPanel({ onCapture }: Props) {
  const [active, setActive]       = useState(false);
  const [error, setError]         = useState('');
  const [devices, setDevices]     = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId]   = useState('');
  const [captured, setCaptured]   = useState('');
  const [expanded, setExpanded]   = useState(false);

  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => () => stopCamera(), []);

  async function loadDevices() {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const cams = all.filter(d => d.kind === 'videoinput');
      setDevices(cams);
      if (cams.length > 0 && !deviceId) setDeviceId(cams[0].deviceId);
    } catch {}
  }

  async function startCamera() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera API not supported in this browser.');
      return;
    }

    try {
      // On mobile, prefer environment (back) camera; on desktop, use the selected device
      const constraints: MediaStreamConstraints = {
        video: deviceId
          ? { deviceId: { exact: deviceId } }
          : { facingMode: { ideal: 'environment' } },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setActive(true);
      setCaptured('');
      await loadDevices();
    } catch (e: any) {
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        setError('Camera permission blocked. Please allow camera access in your browser settings.');
      } else if (e.name === 'NotFoundError' || e.name === 'DevicesNotFoundError') {
        setError('No camera found. You can still upload an image using the Vision Feed panel.');
      } else {
        setError(`Camera error: ${e.message}`);
      }
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
  }

  async function switchCamera(id: string) {
    setDeviceId(id);
    if (active) {
      stopCamera();
      // Slight delay so the old stream fully releases
      setTimeout(() => startCamera(), 200);
    }
  }

  function captureFrame() {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width  = video.videoWidth  || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext('2d')?.drawImage(video, 0, 0);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCaptured(dataUrl);

    canvas.toBlob(blob => {
      if (!blob) return;
      const file = new File([blob], `capture_${Date.now()}.jpg`, { type: 'image/jpeg' });
      onCapture(file, dataUrl);
    }, 'image/jpeg', 0.85);
  }

  return (
    <div className="glass-panel p-4 space-y-3">
      {/* Header */}
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between">
        <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-wider flex items-center gap-2">
          <Camera size={12} /> Camera Feed
        </h3>
        <div className="flex items-center gap-2">
          {active && (
            <span className="flex items-center gap-1 text-[10px] text-red-400">
              <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" /> LIVE
            </span>
          )}
          {expanded ? <ChevronUp size={12} className="text-slate-500" /> : <ChevronDown size={12} className="text-slate-500" />}
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            key="cam-body"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3 overflow-hidden"
          >
            {/* Camera selector — only when multiple cameras found */}
            {devices.length > 1 && (
              <select
                value={deviceId}
                onChange={e => switchCamera(e.target.value)}
                className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-slate-300 focus:outline-none focus:border-cyan-500/50"
              >
                {devices.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Camera ${i + 1}`}
                  </option>
                ))}
              </select>
            )}

            {/* Preview */}
            <div className="relative aspect-video bg-slate-900/50 rounded-lg overflow-hidden border border-slate-700/50">
              <video
                ref={videoRef}
                className="w-full h-full object-cover"
                playsInline
                muted
                style={{ display: active ? 'block' : 'none' }}
              />

              {!active && !captured && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 text-xs gap-2">
                  <CameraOff size={28} className="opacity-30" />
                  <span>Camera inactive</span>
                </div>
              )}

              {captured && !active && (
                <img src={captured} alt="Captured frame" className="w-full h-full object-cover" />
              )}

              {active && (
                <div className="absolute top-2 right-2">
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/30 border border-red-500/40 text-red-300 text-[10px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" /> LIVE
                  </span>
                </div>
              )}
            </div>

            <canvas ref={canvasRef} className="hidden" />

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-[11px] text-red-300">
                <AlertTriangle size={12} className="mt-0.5 flex-shrink-0" />
                {error}
              </div>
            )}

            {/* Controls */}
            <div className="flex gap-2">
              {!active ? (
                <motion.button
                  onClick={startCamera}
                  className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg bg-cyan-600/20 border border-cyan-500/30 text-cyan-300 text-[11px] hover:bg-cyan-600/40"
                  whileTap={{ scale: 0.97 }}
                >
                  <Camera size={12} /> Start Camera
                </motion.button>
              ) : (
                <>
                  <motion.button
                    onClick={captureFrame}
                    className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg bg-purple-600/20 border border-purple-500/30 text-purple-300 text-[11px] hover:bg-purple-600/40"
                    whileTap={{ scale: 0.97 }}
                  >
                    <Aperture size={12} /> Capture Frame
                  </motion.button>
                  <motion.button
                    onClick={stopCamera}
                    className="flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-red-600/20 border border-red-500/30 text-red-300 text-[11px] hover:bg-red-600/40"
                    whileTap={{ scale: 0.97 }}
                  >
                    <CameraOff size={12} />
                  </motion.button>
                </>
              )}
            </div>

            {captured && (
              <p className="text-[10px] text-slate-500 text-center">
                Frame captured — use the Send button to analyze it
              </p>
            )}

            <p className="text-[10px] text-slate-600">
              Works with desktop webcam and mobile camera. On mobile, back camera is preferred.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
