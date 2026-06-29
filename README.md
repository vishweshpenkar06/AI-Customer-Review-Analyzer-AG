# ReviewIQ — AI Customer Review Analyzer

Turn customer reviews into business intelligence. Analyze sentiment, extract insights, spot trends, and generate AI responses — all powered by Google Gemini.

## Features

- **AI Sentiment Analysis** — Classify reviews as positive/neutral/negative with confidence scores
- **Theme & Emotion Extraction** — Discover what topics and emotions customers mention most
- **AI Response Generator** — Get tone-matched responses (Professional, Friendly, Apologetic, Grateful)
- **Auto-Responder Queue** — AI pre-drafts responses for critical reviews; approve or reject
- **Custom Analysis Templates** — Domain-specific prompts for delivery speed, quality, hygiene, etc.
- **Interactive AI Oracle** — Ask natural language questions about your review data (RAG)
- **Trend Analysis** — 6+ charts: sentiment over time, rating distribution, emotion cloud, theme frequency
- **Executive Briefing** — AI-generated daily summary of your review health
- **PDF & CSV Export** — Professional C-suite briefings or raw data exports
- **Command Palette** — Navigate instantly with Cmd+K
- **CSV Import** — Drag-and-drop CSV with auto column detection

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React 19 + Vite 8 |
| AI Backend | Google Gemini 1.5 Flash |
| Charts | Recharts |
| PDF | jsPDF |
| CSV | PapaParse |
| Styling | Custom dark glassmorphic design system |

## Getting Started

```bash
npm install
npm run dev
```

1. Sign up for a free account
2. Go to Settings → API Key and enter your [Gemini API key](https://aistudio.google.com/app/apikey)
3. Upload reviews via paste or CSV
4. Explore your dashboard, trends, and AI insights

## Project Structure

```
src/
  pages/           # 13 page components (lazy-loaded)
  components/      # Layout (Header, Sidebar) + UI (Modal, Cards, Badges)
  context/         # AuthContext + ReviewContext (localStorage persistence)
  services/        # geminiService (5 AI agents with retry/caching)
  hooks/           # useDebounce
  index.css        # Full dark design system
```

## License

MIT
