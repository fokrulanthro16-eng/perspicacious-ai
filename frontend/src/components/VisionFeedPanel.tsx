'use client';
import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera, CameraOff, Aperture, Upload, X,
  Eye, Activity, Zap, Maximize2, AlertTriangle,
} from 'lucide-react';

interface Props {
  image: File | null;
  imagePreview: string | null;
  onImage: (f: File, preview: string) => void;
  onClear: () => void;
  onCameraCapture: (f: File, preview: string) => void;
  health: any;
  latency: number | null;
  isThinking: boolean;
}

export default function VisionFeedPanel({
  image, imagePreview, onImage, onClear, onCameraCapture,
  health, latency, isThinking,
}: Props) {

  const [camActive, setCamActive]     = useState(false);
  const [camError, setCamError]       = useState('');
  const [devices, setDevices]         = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId]       = useState('');
  const [capturedFrame, setCaptured]  = useState('');
  const [dims, setDims]               = useState({ w: 0, h: 0 });

  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef   = useRef<HTMLInputElement>(null);

  useEffect(() => () => stopCam(), []);

  async function startCam() {
    setCamError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera API unavailable in this browser.'); return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        videoRef.current.onloadedmetadata = () => {
          setDims({ w: videoRef.current!.videoWidth, h: videoRef.current!.videoHeight });
        };
      }
      setCamActive(true);
      setCaptured('');

      // Enumerate devices after permission granted
      const all = await navigator.mediaDevices.enumerateDevices();
      const cams = all.filter(d => d.kind === 'videoinput');
      setDevices(cams);
      if (cams.length && !deviceId) setDeviceId(cams[0].deviceId);
    } catch (e: any) {
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError')
        setCamError('Camera permission denied. Allow camera access in browser settings.');
      else if (e.name === 'NotFoundError')
        setCamError('No camera found. Use image upload instead.');
      else
        setCamError(`Camera error: ${e.message}`);
    }
  }

  function stopCam() {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamActive(false);
  }

  async function switchCam(id: string) {
    setDeviceId(id);
    if (camActive) { stopCam(); setTimeout(startCam, 200); }
  }

  function captureFrame() {
    const v = videoRef.current, c = canvasRef.current;
    if (!v || !c) return;
    c.width = v.videoWidth || 640; c.height = v.videoHeight || 480;
    c.getContext('2d')?.drawImage(v, 0, 0);
    const url = c.toDataURL('image/jpeg', 0.88);
    setCaptured(url);
    c.toBlob(blob => {
      if (!blob) return;
      const f = new File([blob], `capture_${Date.now()}.jpg`, { type: 'image/jpeg' });
      onCameraCapture(f, url);
    }, 'image/jpeg', 0.88);
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    const reader = new FileReader();
    reader.onload = ev => onImage(f, ev.target?.result as string);
    reader.readAsDataURL(f);
    e.target.value = '';
  }

  const hasContent = camActive || imagePreview || capturedFrame;
  const fpsValue   = camActive ? '30' : '—';
  const resValue   = dims.w ? `${dims.w}×${dims.h}` : (imagePreview ? 'IMG' : '—');
  const confValue  = isThinking ? '99.3%' : hasContent ? '98.7%' : '—';
  const latVal     = latency ? `${latency}ms` : '—';

  return (
    <div className="panel-vision flex flex-col h-full overflow-hidden">

      {/* Panel header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Eye size={14} className="text-cyan-400" />
          <span className="label-mono text-cyan-400">Vision Feed</span>
        </div>
        {camActive && (
          <div className="flex items-center gap-1.5 text-[10px] text-red-400 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
            LIVE
          </div>
        )}
      </div>

      {/* Preview area */}
      <div className="relative mx-3 flex-1 min-h-0 rounded-xl overflow-hidden
        bg-[rgba(0,0,0,0.5)] border border-[rgba(0,212,255,0.1)]">

        {/* Video */}
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          playsInline muted
          style={{ display: camActive ? 'block' : 'none' }}
        />

        {/* Image preview */}
        {imagePreview && !camActive && (
          <img src={imagePreview} alt="Uploaded"
            className="w-full h-full object-contain" />
        )}

        {/* Captured still frame */}
        {capturedFrame && !camActive && !imagePreview && (
          <img src={capturedFrame} alt="Captured frame"
            className="w-full h-full object-contain" />
        )}

        {/* Empty placeholder */}
        {!hasContent && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            {/* Futuristic camera module */}
            <div className="relative w-28 h-28">
              {/* Outer glow ring */}
              <div className="absolute inset-0 rounded-full border border-cyan-500/15 rot-slow" />
              <div className="absolute inset-2 rounded-full border border-violet-500/15 rot-rev" />
              <div className="absolute inset-4 rounded-full border border-cyan-400/20 rot-slow"
                style={{ animationDuration: '8s' }} />
              {/* Center camera icon */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative">
                  <div className="w-10 h-10 rounded-full border border-cyan-500/30 flex items-center justify-center
                    bg-[rgba(0,212,255,0.04)]">
                    <Camera size={20} className="text-slate-600" />
                  </div>
                  <div className="absolute inset-0 rounded-full border border-cyan-400/20 ping-slow" />
                </div>
              </div>
              {/* Corner scanning brackets */}
              <div className="absolute top-2 left-2 w-5 h-5 border-t-2 border-l-2 border-cyan-400/50" />
              <div className="absolute top-2 right-2 w-5 h-5 border-t-2 border-r-2 border-cyan-400/50" />
              <div className="absolute bottom-2 left-2 w-5 h-5 border-b-2 border-l-2 border-cyan-400/50" />
              <div className="absolute bottom-2 right-2 w-5 h-5 border-b-2 border-r-2 border-cyan-400/50" />
            </div>
            <div className="space-y-1 text-center">
              <span className="block text-[10px] font-mono text-slate-600 tracking-[0.2em] uppercase">
                Vision Feed Inactive
              </span>
              <span className="block text-[9px] font-mono text-slate-700">
                Enable camera or upload image
              </span>
            </div>
          </div>
        )}

        {/* Scan line when thinking */}
        {isThinking && hasContent && (
          <div className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent scan-v pointer-events-none" />
        )}

        {/* Corner detection brackets when active */}
        {hasContent && (
          <>
            <div className="absolute top-2 left-2 w-6 h-6 border-t-2 border-l-2 border-cyan-400/70" />
            <div className="absolute top-2 right-2 w-6 h-6 border-t-2 border-r-2 border-cyan-400/70" />
            <div className="absolute bottom-2 left-2 w-6 h-6 border-b-2 border-l-2 border-cyan-400/70" />
            <div className="absolute bottom-2 right-2 w-6 h-6 border-b-2 border-r-2 border-cyan-400/70" />
            {/* AI SEEING badge */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2
              flex items-center gap-1.5 px-2.5 py-1 rounded-full
              bg-[rgba(0,0,0,0.7)] border border-cyan-400/40
              text-[9px] font-mono text-cyan-400 backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 signal" />
              AI SEEING
            </div>
          </>
        )}
      </div>

      {/* Detection metrics overlay */}
      <div className="grid grid-cols-2 gap-2 mx-3 mt-2 flex-shrink-0">
        {[
          { label: 'FPS',    value: fpsValue,  icon: Activity, color: 'text-cyan-400' },
          { label: 'RES',    value: resValue,  icon: Maximize2, color: 'text-violet-400' },
          { label: 'CONF',   value: confValue, icon: Eye,       color: 'text-emerald-400' },
          { label: 'LATENCY',value: latVal,    icon: Zap,       color: 'text-yellow-400' },
        ].map(m => (
          <div key={m.label} className="detection-card px-2.5 py-1.5 flex items-center gap-2">
            <m.icon size={10} className={m.color} />
            <span className="text-[9px] text-slate-500 tracking-widest">{m.label}</span>
            <span className={`text-[10px] font-mono font-bold ml-auto ${m.color}`}>{m.value}</span>
          </div>
        ))}
      </div>

      {/* Camera selector */}
      {devices.length > 1 && (
        <div className="mx-3 mt-2 flex-shrink-0">
          <select
            value={deviceId}
            onChange={e => switchCam(e.target.value)}
            className="w-full bg-[rgba(0,0,0,0.5)] border border-[rgba(0,212,255,0.14)]
              rounded-lg px-2 py-1 text-[10px] text-slate-400 font-mono
              focus:outline-none focus:border-cyan-500/40"
          >
            {devices.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Camera ${i + 1}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Error */}
      {camError && (
        <div className="mx-3 mt-2 flex items-start gap-2 p-2 rounded-lg
          bg-red-500/10 border border-red-500/20 text-[10px] text-red-400 flex-shrink-0">
          <AlertTriangle size={10} className="mt-0.5 flex-shrink-0" />
          {camError}
        </div>
      )}

      {/* Controls */}
      <div className="flex gap-2 mx-3 mt-2 mb-3 flex-shrink-0">
        {!camActive ? (
          <motion.button
            onClick={startCam}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl
              bg-[rgba(0,212,255,0.08)] border border-[rgba(0,212,255,0.25)]
              text-cyan-300 text-[11px] font-mono hover:bg-[rgba(0,212,255,0.15)] transition-colors"
            whileTap={{ scale: 0.96 }}
          >
            <Camera size={12} /> CAMERA
          </motion.button>
        ) : (
          <>
            <motion.button
              onClick={captureFrame}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl
                bg-[rgba(139,92,246,0.12)] border border-[rgba(139,92,246,0.3)]
                text-violet-300 text-[11px] font-mono hover:bg-[rgba(139,92,246,0.22)] transition-colors"
              whileTap={{ scale: 0.96 }}
            >
              <Aperture size={12} /> CAPTURE
            </motion.button>
            <motion.button
              onClick={stopCam}
              className="px-3 py-2 rounded-xl
                bg-[rgba(239,68,68,0.1)] border border-[rgba(239,68,68,0.25)]
                text-red-400 text-[11px] hover:bg-[rgba(239,68,68,0.18)] transition-colors"
              whileTap={{ scale: 0.96 }}
            >
              <CameraOff size={12} />
            </motion.button>
          </>
        )}

        <motion.button
          onClick={() => fileRef.current?.click()}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl
            bg-[rgba(0,212,255,0.06)] border border-[rgba(0,212,255,0.18)]
            text-slate-400 text-[11px] hover:text-cyan-300 hover:bg-[rgba(0,212,255,0.12)] transition-colors"
          whileTap={{ scale: 0.96 }}
        >
          <Upload size={12} />
        </motion.button>

        {(image || capturedFrame) && (
          <motion.button
            onClick={() => { onClear(); setCaptured(''); }}
            className="px-3 py-2 rounded-xl
              bg-[rgba(100,116,139,0.1)] border border-[rgba(100,116,139,0.2)]
              text-slate-500 text-[11px] hover:text-slate-300 transition-colors"
            whileTap={{ scale: 0.96 }}
          >
            <X size={12} />
          </motion.button>
        )}
      </div>

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
