import axios from 'axios';

const API = axios.create({ baseURL: 'http://localhost:8000' });

// ── Types ──────────────────────────────────────────────────────────────────

export interface ModelMeta {
  task_type: string;
  selected_model: string;
  fallback_used: boolean;
  provider: string;
  latency_ms: number;
}

export interface ChatResponse {
  response: string;
  vision_analysis: string;
  memory_used: number;
  audio_url: string | null;
  model_meta?: ModelMeta;
  provider_mode?: string;
}

export interface ProviderConfig {
  provider: string;
  model_mode: string;
  has_customer_key: boolean;
  masked_key: string;
  has_dev_key: boolean;
  mode: string;
}

// ── Chat ───────────────────────────────────────────────────────────────────

export async function sendChat(
  message: string,
  image?: File | null,
  lang = 'en',
  generateAudio = false,
): Promise<ChatResponse> {
  const form = new FormData();
  form.append('message', message);
  form.append('lang', lang);
  form.append('generate_audio', String(generateAudio));
  if (image) form.append('image', image);
  const { data } = await API.post('/chat', form);
  return data;
}

// ── Vision ─────────────────────────────────────────────────────────────────

export async function analyzeImage(image: File): Promise<{ analysis: string }> {
  const form = new FormData();
  form.append('image', image);
  const { data } = await API.post('/analyze', form);
  return data;
}

// ── Voice ──────────────────────────────────────────────────────────────────

export async function speak(text: string, lang = 'en'): Promise<{ audio_url: string }> {
  const { data } = await API.post('/speak', { text, lang });
  return data;
}

export async function transcribe(
  audioBlob: Blob,
  lang = 'en-US',
): Promise<{ transcript: string; error?: string }> {
  const form = new FormData();
  form.append('audio', audioBlob, 'recording.wav');
  form.append('lang', lang);
  const { data } = await API.post('/transcribe', form);
  return data;
}

// ── Memory ─────────────────────────────────────────────────────────────────

export async function saveMemory(content: string, metadata = {}): Promise<{ id: string }> {
  const { data } = await API.post('/memory/save', { content, metadata });
  return data;
}

export async function searchMemory(query: string, n = 5): Promise<{ results: any[] }> {
  const { data } = await API.post('/memory/search', { query, n_results: n });
  return data;
}

export async function getRecentMemory(limit = 10): Promise<{ results: any[] }> {
  const { data } = await API.get(`/memory/recent?limit=${limit}`);
  return data;
}

// ── Health ─────────────────────────────────────────────────────────────────

export async function getHealth(): Promise<any> {
  const { data } = await API.get('/health');
  return data;
}

// ── Provider Settings (legacy HF / BYOK) ──────────────────────────────────

export async function getProvider(): Promise<ProviderConfig> {
  const { data } = await API.get('/settings/provider');
  return data;
}

export async function saveProvider(
  hfApiKey: string,
  modelMode = 'auto',
): Promise<ProviderConfig> {
  const { data } = await API.post('/settings/provider', {
    hf_api_key: hfApiKey,
    model_mode: modelMode,
  });
  return data;
}

export async function deleteProvider(): Promise<ProviderConfig> {
  const { data } = await API.delete('/settings/provider');
  return data;
}

export async function testProvider(
  apiKey: string,
): Promise<{ status: string; message: string }> {
  const { data } = await API.post('/settings/test-provider', { api_key: apiKey });
  return data;
}

// ── Multi-provider settings ────────────────────────────────────────────────

export interface AllProvidersConfig {
  preferred_provider: string;
  gemini: { has_key: boolean; masked_key: string };
  groq:   { has_key: boolean; masked_key: string };
  huggingface: { has_key: boolean; masked_key: string; mode: string };
}

export async function getAllProviders(): Promise<AllProvidersConfig> {
  const { data } = await API.get('/settings/providers');
  return data;
}

export async function setProviderMode(preferredProvider: string): Promise<any> {
  const { data } = await API.post('/settings/providers/mode', {
    preferred_provider: preferredProvider,
  });
  return data;
}

export async function saveGeminiKey(apiKey: string): Promise<any> {
  const { data } = await API.post('/settings/gemini/key', { api_key: apiKey });
  return data;
}

export async function deleteGeminiKey(): Promise<any> {
  const { data } = await API.delete('/settings/gemini/key');
  return data;
}

export async function testGemini(apiKey = ''): Promise<{ ok: boolean; status: string; message: string }> {
  const { data } = await API.post('/settings/gemini/test', { api_key: apiKey });
  return data;
}

export async function saveGroqKey(apiKey: string): Promise<any> {
  const { data } = await API.post('/settings/groq/key', { api_key: apiKey });
  return data;
}

export async function deleteGroqKey(): Promise<any> {
  const { data } = await API.delete('/settings/groq/key');
  return data;
}

export async function testGroq(apiKey = ''): Promise<{ ok: boolean; status: string; message: string }> {
  const { data } = await API.post('/settings/groq/test', { api_key: apiKey });
  return data;
}

export async function getOllamaStatus(): Promise<{
  running: boolean; models: string[]; model_count: number; message: string;
}> {
  const { data } = await API.get('/settings/ollama/status');
  return data;
}

// ── Diagnostics ────────────────────────────────────────────────────────────

export interface DiagResult {
  name: string;
  status: 'PASS' | 'FAIL' | 'SKIPPED';
  provider: string;
  model: string;
  latency_ms: number;
  message: string;
  suggestion: string;
}

export interface DiagRunAllResult {
  tests: DiagResult[];
  summary: { passed: number; failed: number; skipped: number; total: number };
}

export async function diagRunAll(): Promise<DiagRunAllResult> {
  const { data } = await API.post('/diagnostics/run-all');
  return data;
}

export async function diagTest(test: string): Promise<DiagResult> {
  const { data } = await API.post(`/diagnostics/test/${test}`);
  return data;
}

// ── Documents / PDF ────────────────────────────────────────────────────────

export async function uploadDocument(file: File): Promise<any> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await API.post('/documents/upload', form);
  return data;
}

export async function summarizeDocument(docId: string): Promise<any> {
  const form = new FormData();
  form.append('doc_id', docId);
  const { data } = await API.post('/documents/summarize', form);
  return data;
}

export async function askDocument(docId: string, question: string): Promise<any> {
  const form = new FormData();
  form.append('doc_id', docId);
  form.append('question', question);
  const { data } = await API.post('/documents/ask', form);
  return data;
}

export async function explainDocument(docId: string): Promise<any> {
  const form = new FormData();
  form.append('doc_id', docId);
  const { data } = await API.post('/documents/explain', form);
  return data;
}

export async function saveDocumentInsight(docId: string, insight: string): Promise<any> {
  const form = new FormData();
  form.append('doc_id', docId);
  form.append('insight', insight);
  const { data } = await API.post('/documents/save-insight', form);
  return data;
}

export async function clearDocument(docId: string): Promise<any> {
  const { data } = await API.delete(`/documents/clear?doc_id=${encodeURIComponent(docId)}`);
  return data;
}

export const WS_URL = 'ws://localhost:8000/ws';
