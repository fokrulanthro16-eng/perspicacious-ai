'use client';
import { useRef } from 'react';
import { motion } from 'framer-motion';
import { Upload, X, Image as ImageIcon } from 'lucide-react';

interface ImageUploadProps {
  image: File | null;
  preview: string | null;
  onImage: (file: File, preview: string) => void;
  onClear: () => void;
}

export default function ImageUpload({ image, preview, onImage, onClear }: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => onImage(file, e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith('image/')) handleFile(file);
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
      {preview ? (
        <div className="relative">
          <img
            src={preview}
            alt="Uploaded"
            className="w-full h-40 object-cover rounded-xl border border-cyan-500/30"
          />
          <button
            onClick={onClear}
            className="absolute top-2 right-2 p-1 rounded-full bg-black/60 border border-red-500/50 text-red-400 hover:bg-red-500/20"
          >
            <X size={14} />
          </button>
          <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 text-xs text-cyan-300 font-mono">
            {image?.name}
          </div>
        </div>
      ) : (
        <motion.div
          className="border-2 border-dashed border-cyan-500/20 rounded-xl p-6 text-center cursor-pointer hover:border-cyan-500/40 transition-colors"
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => inputRef.current?.click()}
          whileHover={{ scale: 1.01 }}
        >
          <div className="flex flex-col items-center gap-2 text-slate-400">
            <div className="p-3 rounded-full bg-cyan-500/10 border border-cyan-500/20">
              <ImageIcon size={20} className="text-cyan-400" />
            </div>
            <div className="text-sm">
              <span className="text-cyan-400">Upload image</span> or drag & drop
            </div>
            <div className="text-xs text-slate-500">PNG, JPG, WEBP</div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
