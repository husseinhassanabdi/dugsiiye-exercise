# PricePilot — AI Shopping Research

PricePilot researches real product listings with five coordinated agents: Supervisor, Research, Analysis, Comparison, and Results. The workflow uses Inngest for retries and orchestration, Serper for live search, and an optional OpenAI-compatible model for offer relevance analysis. It never generates substitute product listings.

## Requirements

- Node.js 20+
- A Serper API key for live search
- An OpenAI-compatible API key for model-assisted analysis (optional)

Copy `.env.example` to `.env.local` and add your keys. Keep API keys server-side; never commit them.

## Run locally

Start Next.js:

```bash
npm install
npm run dev
```

In a second terminal, start the Inngest Dev Server so it can discover and execute the workflow:

```bash
npx inngest-cli@latest dev -u http://localhost:3000/api/inngest
```

Open [http://localhost:3000](http://localhost:3000), enter a product request, and watch agent status refresh as workflow steps complete.

The app stores job progress in `.shopping-jobs/` for the local single-instance development setup. For a multi-instance deployment, replace this local store with shared durable storage. Configure `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` for Inngest Cloud.

## Validation

```bash
npm run lint
npx tsc --noEmit
npm run build
```

If `OPENAI_API_KEY` is not set, product relevance uses conservative local term matching. Product prices and shipping values are only compared when their currency and available cost data are compatible; no exchange rates or missing listing details are invented.
