# PERSPICACIOUS — Hybrid Vision Intelligence

**Open-Source BYOK-First Edition · Hugging Face Cloud Powered · PC-Safe · No Local Model Download**

PERSPICACIOUS is a futuristic AI dashboard that combines text reasoning, image analysis, desktop/mobile camera vision, voice I/O, persistent memory, PDF document understanding, and a premium glassmorphism UI.

---

## What is BYOK?

**BYOK = Bring Your Own Key.**

This is an open-source, self-hosted version. You bring your own Hugging Face API key and all AI usage runs against your own account credits.

- No payment system included
- No card/bank information collected
- No hidden developer API usage on your behalf
- You control your own AI credits

> Managed SaaS billing may be added in a future version.

---

## Quick Start

### 1. Clone and set up

```powershell
cd D:\AI\perspicacious-ai
```

### 2. Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

### 4. Open the app

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## How to get a Hugging Face API key

1. Go to [huggingface.co](https://huggingface.co) and create a free account
2. Visit **Settings → Access Tokens**
3. Create a new token with **Read** permission (or **Write** if needed)
4. Copy the token — it starts with `hf_`

---

## How to add your key in the app

1. Open the app at [http://localhost:3000](http://localhost:3000)
2. In the left panel, click **Provider Settings**
3. Paste your Hugging Face token into the input field
4. Click **Save Key**
5. Click **Test Key** to verify it works
6. The AI features will activate immediately

To mask/hide the saved key: it is always shown as `hf_****abcd` in the UI.

To clear your key: click **Clear Key** in Provider Settings.

---

## Provider Modes

| Mode | Description |
|------|-------------|
| **Customer BYOK** | You enter your own HF key in the app UI. Your usage, your credits. |
| **Developer Demo** | Developer sets `HUGGINGFACE_API_KEY` in `.env` for local testing only. |
| **No Key** | App loads normally. AI features show a friendly message asking for a key. |

---

## Environment Configuration

Copy `.env.example` to `.env`:

```
PROVIDER=huggingface
HUGGINGFACE_API_KEY=          # Dev demo key only — never for customer use
MODEL_SELECTION=auto

HF_TEXT_SAFE=Qwen/Qwen2.5-1.5B-Instruct
HF_TEXT_PRO=Qwen/Qwen2.5-7B-Instruct
HF_CODER=Qwen/Qwen2.5-Coder-7B-Instruct
HF_VISION_SAFE=HuggingFaceTB/SmolVLM-Instruct
HF_VISION_PRO=Qwen/Qwen2.5-VL-7B-Instruct
```

> No local model download is required. All inference is cloud-based via Hugging Face API.

---

## Auto Model Selection

The app automatically selects the best model based on your request:

| Task Type | Model Used |
|-----------|-----------|
| Simple chat | `Qwen2.5-1.5B-Instruct` (fast, low cost) |
| Complex reasoning / analysis | `Qwen2.5-7B-Instruct` |
| Code / debugging / APIs | `Qwen2.5-Coder-7B-Instruct` |
| Simple image analysis | `SmolVLM-Instruct` |
| Complex vision / OCR / diagrams | `Qwen2.5-VL-7B-Instruct` |
| PDF summarization / Q&A | `Qwen2.5-7B-Instruct` |

You can override Auto mode in **Provider Settings → Model Mode**:
- **Auto** — recommended, picks best model per task
- **Safe** — always uses the 1.5B model (cheapest)
- **Pro** — always uses the 7B model
- **Coder** — always uses the coder model

> Auto mode may consume more HF credits for complex tasks.

---

## Features

### Text Chat
- Type in the input box and press Enter
- Supports WebSocket streaming for real-time responses
- Falls back to HTTP POST when streaming is unavailable

### Image Upload Analysis
- Click **Vision Feed — Image Upload** in the left panel
- Drag & drop or click to upload any image
- Add a message and click Send
- Returns structured: Observation, Context, Intent, Hidden Signals, Insight, Action

### Desktop Webcam / Mobile Camera
- Click **Camera Feed** in the left panel
- Click **Start Camera** — browser will request permission
- On desktop: uses your webcam
- On mobile: uses back camera by default (switch in selector)
- Click **Capture Frame** to take a snapshot
- The captured frame is ready to send as an image for analysis
- Click **Stop** to end the camera session

**Camera permission denied?**
Go to your browser's site settings and allow camera access for `localhost:3000`.

**No camera found?**
Use the image upload in Vision Feed instead.

### Voice Input
- Click the microphone button in the input bar
- Speak your question — it will fill the input automatically
- Uses browser Web Speech API (Chrome/Edge recommended)
- Falls back to backend transcription if Web Speech is unavailable

### Voice Output (TTS)
- Enable **Generate voice response** in Voice Settings
- AI responses will be spoken aloud and shown in the Audio Player
- Supports English and Bangla

### ChromaDB Memory
- All conversations are saved to a local ChromaDB vector store
- AI uses recent relevant memories as context for better responses
- Toggle memory on/off in the **Memory** panel
- Search past memories using the search box in the Memory panel
- Memory is stored locally in `memory/chroma/`

### PDF / Document Reader
- Click **Document Reader** in the left panel
- Click to upload a PDF (max 10 MB)
- Once extracted, use the buttons:
  - **Summarize** — structured summary with key points
  - **Explain Simply** — plain language explanation
  - **Ask** — type a question and get an answer from the PDF
  - **Save Insight to Memory** — saves your result to ChromaDB memory
  - **Clear PDF Context** — removes the PDF from session

**PDF Limitations:**
- Scanned/image-only PDFs are not supported (no OCR yet)
- Maximum file size: 10 MB
- Text extraction uses `pypdf` — works with standard text-based PDFs
- AI answers are strictly based on the uploaded document content

---

## Project Structure

```
perspicacious-ai/
├── backend/
│   ├── routers/
│   │   ├── chat.py          # Main chat endpoint (HF + Ollama fallback)
│   │   ├── vision.py        # Image analysis endpoints
│   │   ├── voice.py         # TTS / STT endpoints
│   │   ├── memory.py        # ChromaDB memory endpoints
│   │   ├── settings.py      # BYOK provider settings endpoints
│   │   └── documents.py     # PDF upload + Q&A endpoints
│   ├── services/
│   │   ├── huggingface_service.py  # HF cloud inference API
│   │   ├── model_router.py         # Auto task classification + model routing
│   │   ├── provider_service.py     # BYOK key management
│   │   ├── document_service.py     # PDF text extraction
│   │   ├── ollama_service.py       # Ollama optional local fallback
│   │   ├── memory_service.py       # ChromaDB wrapper
│   │   └── voice_service.py        # gTTS + SpeechRecognition
│   ├── config_data/         # Saved BYOK key (gitignored, never committed)
│   ├── config.py
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── app/page.tsx     # Main dashboard page
│       ├── components/
│       │   ├── AICore.tsx
│       │   ├── AudioPlayer.tsx
│       │   ├── CameraPanel.tsx          # Desktop/mobile camera
│       │   ├── DocumentReaderPanel.tsx  # PDF reader
│       │   ├── ImageUpload.tsx
│       │   ├── InsightPanel.tsx
│       │   ├── MemoryPanel.tsx
│       │   ├── ModelStatusPanel.tsx
│       │   ├── ProviderSettingsPanel.tsx
│       │   ├── StatusCards.tsx
│       │   └── VoiceButton.tsx
│       └── lib/api.ts       # All API client functions
├── memory/chroma/           # ChromaDB local vector store
├── prompts/                 # System prompts
├── .env.example             # Environment template
├── .gitignore               # Never commits .env or API keys
└── README.md
```

---

## Backend API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/chat` | Main chat with optional image + TTS |
| POST | `/vision` | Standalone image analysis |
| POST | `/analyze` | 6-part comprehensive image analysis |
| POST | `/speak` | Text-to-speech |
| POST | `/transcribe` | Speech-to-text |
| POST | `/memory/save` | Save to ChromaDB |
| POST | `/memory/search` | Semantic memory search |
| GET | `/memory/recent` | Recent memories |
| GET | `/settings/provider` | Get provider config (masked key) |
| POST | `/settings/provider` | Save BYOK API key |
| DELETE | `/settings/provider` | Clear BYOK API key |
| POST | `/settings/test-provider` | Test API key validity |
| POST | `/documents/upload` | Upload + extract PDF |
| POST | `/documents/summarize` | Summarize PDF |
| POST | `/documents/ask` | Ask question from PDF |
| POST | `/documents/explain` | Explain PDF simply |
| POST | `/documents/save-insight` | Save PDF insight to memory |
| DELETE | `/documents/clear` | Clear PDF session |
| GET | `/health` | System health check |
| WS | `/ws` | WebSocket streaming chat |

---

## Ollama (Optional Local Fallback)

Ollama is **not required**. If it is running locally, the WebSocket streaming will use it for faster token-by-token output. If it is not running, the app falls back to Hugging Face cloud seamlessly.

To use Ollama optionally:
```powershell
ollama serve
ollama pull hermes3
ollama pull llama3.2-vision
```

---

## SaaS Placeholder Foundation

This version includes SaaS-ready placeholders for future monetization:

| Placeholder | Status |
|-------------|--------|
| User mode structure (developer / customer_byok / managed_future) | Implemented |
| Plan placeholders (Open Source / Free Trial / Basic / Pro / Business) | Placeholder |
| Usage tracking (chat_count / image_count / etc.) | TODO |
| Admin dashboard | TODO |
| User authentication | TODO |
| Stripe billing | TODO |
| Cloud deployment | TODO |
| Team workspace | TODO |
| Managed API billing | TODO |

**No payment system is included in this version.**

---

## Security

- API keys are never hardcoded in source code
- Keys are never logged (only masked in UI)
- Customer BYOK key is stored in `backend/config_data/` (gitignored)
- Full PDF content is never persisted unless user explicitly saves an insight
- `.gitignore` prevents committing `.env` or saved keys

---

## Known Limitations

- Scanned PDF / image-based PDF requires OCR (not yet implemented)
- PDF maximum size: 10 MB
- HF Inference API has rate limits on free tier — upgrade your HF account for higher usage
- No user authentication (single-user local app in this version)
- Streaming responses use WebSocket + Ollama when available; HF chat is non-streaming

---

## Prerequisites

| Requirement | Version | Notes |
|---|---|---|
| Python | 3.11+ | Tested on 3.14 |
| Node.js | 18+ | For the Next.js frontend |
| Hugging Face account | free | Get token at huggingface.co/settings/tokens |
| Ollama | latest | **Optional** — local inference fallback only |

---

## Run Commands

```powershell
# Backend
cd backend
.venv\Scripts\activate
uvicorn main:app --reload --port 8000

# Frontend (separate terminal)
cd frontend
npm run dev
```

Or use the included scripts:
```powershell
.\start_all.bat          # Start both at once
.\start_backend.ps1      # Backend only
.\start_frontend.ps1     # Frontend only
```
