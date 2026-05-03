'use client';
import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText, Upload, MessageSquare, BookOpen, Lightbulb,
  Save, Trash2, AlertCircle, CheckCircle, Loader, ChevronDown, ChevronUp,
} from 'lucide-react';
import {
  uploadDocument, summarizeDocument, askDocument,
  explainDocument, saveDocumentInsight, clearDocument,
} from '@/lib/api';

type DocStatus = 'idle' | 'reading' | 'extracting' | 'ready' | 'error';

export default function DocumentReaderPanel() {
  const [docId, setDocId]           = useState('');
  const [filename, setFilename]     = useState('');
  const [status, setStatus]         = useState<DocStatus>('idle');
  const [statusMsg, setStatusMsg]   = useState('');
  const [question, setQuestion]     = useState('');
  const [result, setResult]         = useState('');
  const [resultLabel, setResultLabel] = useState('');
  const [processing, setProcessing] = useState(false);
  const [pageCount, setPageCount]   = useState(0);
  const [expanded, setExpanded]     = useState(false);
  const [savedMsg, setSavedMsg]     = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleUpload(file: File) {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setStatus('error'); setStatusMsg('Only PDF files are supported.'); return;
    }
    setResult(''); setDocId('');
    setStatus('reading'); setStatusMsg('Reading PDF…');

    try {
      setStatus('extracting'); setStatusMsg('Extracting text…');
      const d = await uploadDocument(file);

      if (d.error) {
        setStatus('error');
        setStatusMsg(d.message || d.error);
        return;
      }

      setDocId(d.doc_id);
      setFilename(d.filename);
      setPageCount(d.page_count || 0);
      setStatus('ready');
      setStatusMsg(`Ready — ${d.page_count} pages, ${d.char_count?.toLocaleString()} chars`);
    } catch (e: any) {
      setStatus('error');
      setStatusMsg(e?.response?.data?.error || 'Upload failed. Is the backend running?');
    }
  }

  async function run(
    label: string,
    fn: () => Promise<any>,
    key: string,
  ) {
    if (!docId) return;
    setProcessing(true); setResultLabel(label); setResult('');
    try {
      const d = await fn();
      setResult(d.error ? `Error: ${d.error}` : (d[key] || ''));
    } catch (e: any) {
      setResult(e?.response?.data?.error || 'Request failed. Check your API key in Provider Settings.');
    } finally { setProcessing(false); }
  }

  async function handleSaveInsight() {
    if (!result || !docId) return;
    try {
      await saveDocumentInsight(docId, result);
      setSavedMsg('Insight saved to memory!');
      setTimeout(() => setSavedMsg(''), 3000);
    } catch { setSavedMsg('Failed to save.'); }
  }

  async function handleClear() {
    if (docId) clearDocument(docId).catch(() => {});
    setDocId(''); setFilename(''); setStatus('idle');
    setStatusMsg(''); setResult(''); setQuestion(''); setPageCount(0);
  }

  const statusColor: Record<DocStatus, string> = {
    idle:       'text-slate-500',
    reading:    'text-cyan-400',
    extracting: 'text-yellow-400',
    ready:      'text-emerald-400',
    error:      'text-red-400',
  };
  const StatusIcon = status === 'ready' ? CheckCircle : status === 'error' ? AlertCircle : Loader;

  return (
    <div className="glass-panel p-4 space-y-3">
      {/* Header */}
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between">
        <h3 className="text-xs font-mono text-emerald-400 uppercase tracking-wider flex items-center gap-2">
          <FileText size={12} /> Document Reader
        </h3>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] flex items-center gap-1 ${statusColor[status]}`}>
            <StatusIcon
              size={10}
              className={status === 'reading' || status === 'extracting' ? 'animate-spin' : ''}
            />
            <span className="max-w-[100px] truncate">
              {filename || (status === 'idle' ? 'No PDF' : statusMsg)}
            </span>
          </span>
          {expanded ? <ChevronUp size={12} className="text-slate-500" /> : <ChevronDown size={12} className="text-slate-500" />}
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            key="doc-body"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3 overflow-hidden"
          >
            {/* Drop zone */}
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-slate-600 rounded-lg p-4 text-center cursor-pointer hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-colors"
            >
              <Upload size={18} className="mx-auto text-slate-500 mb-2" />
              <p className="text-[11px] text-slate-400">
                {filename ? `📄 ${filename}` : 'Click to upload PDF (max 10 MB)'}
              </p>
              {statusMsg && (
                <p className={`text-[10px] mt-1 ${statusColor[status]}`}>{statusMsg}</p>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={e => e.target.files?.[0] && handleUpload(e.target.files[0])}
            />

            {/* Action buttons — only when PDF is ready */}
            {status === 'ready' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <motion.button
                    onClick={() => run('Summary', () => summarizeDocument(docId), 'summary')}
                    disabled={processing}
                    className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-300 text-[11px] hover:bg-blue-600/40 disabled:opacity-40"
                    whileTap={{ scale: 0.97 }}
                  >
                    <BookOpen size={11} /> Summarize
                  </motion.button>
                  <motion.button
                    onClick={() => run('Simple Explanation', () => explainDocument(docId), 'explanation')}
                    disabled={processing}
                    className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-purple-600/20 border border-purple-500/30 text-purple-300 text-[11px] hover:bg-purple-600/40 disabled:opacity-40"
                    whileTap={{ scale: 0.97 }}
                  >
                    <Lightbulb size={11} /> Explain Simply
                  </motion.button>
                </div>

                {/* Q&A input */}
                <div className="flex gap-2">
                  <input
                    value={question}
                    onChange={e => setQuestion(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && run(`Answer: "${question}"`, () => askDocument(docId, question), 'answer')}
                    placeholder="Ask something from this PDF…"
                    className="flex-1 bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-1.5 text-[11px] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-500/50"
                  />
                  <motion.button
                    onClick={() => run(`Answer: "${question}"`, () => askDocument(docId, question), 'answer')}
                    disabled={!question.trim() || processing}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 text-[11px] hover:bg-emerald-600/40 disabled:opacity-40"
                    whileTap={{ scale: 0.97 }}
                  >
                    <MessageSquare size={11} /> Ask
                  </motion.button>
                </div>
              </>
            )}

            {/* Result area */}
            <AnimatePresence>
              {(result || processing) && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
                  {resultLabel && (
                    <p className="text-[10px] text-slate-400 uppercase tracking-wider">{resultLabel}</p>
                  )}
                  {processing ? (
                    <div className="flex items-center gap-2 text-[11px] text-cyan-400">
                      <Loader size={12} className="animate-spin" /> Processing with AI…
                    </div>
                  ) : (
                    <div className="bg-slate-800/30 rounded-lg p-3 text-[11px] text-slate-200 leading-relaxed max-h-52 overflow-y-auto whitespace-pre-wrap">
                      {result}
                    </div>
                  )}

                  {result && !processing && (
                    <div className="flex items-center gap-2">
                      <motion.button
                        onClick={handleSaveInsight}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-600/20 border border-yellow-500/30 text-yellow-300 text-[11px] hover:bg-yellow-600/40"
                        whileTap={{ scale: 0.97 }}
                      >
                        <Save size={11} /> Save Insight to Memory
                      </motion.button>
                      {savedMsg && (
                        <span className="text-[10px] text-emerald-400">{savedMsg}</span>
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Clear */}
            {(docId || filename) && (
              <motion.button
                onClick={handleClear}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-600/20 border border-slate-500/30 text-slate-400 text-[11px] hover:bg-slate-600/40"
                whileTap={{ scale: 0.97 }}
              >
                <Trash2 size={11} /> Clear PDF Context
              </motion.button>
            )}

            <p className="text-[10px] text-slate-600">
              Scanned/image-only PDFs are not supported (no OCR yet).
              AI answers are based solely on the uploaded document.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
