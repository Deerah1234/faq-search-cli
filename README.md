# faq-search-cli

A TypeScript CLI that searches a local folder of `.txt` and `.md` files with keyword scoring and answers questions strictly from those documents—returning `"Not found in documents"` when unsupported.

## Quickstart
1. Install dependencies: `npm install`
2. Configure `.env` from `.env.example` (`GOOGLE_GENERATIVE_AI_API_KEY=...`)
3. Run a grounded query:
   `npx tsx index.ts ./docs "How much is the monthly retainer?"`
4. Test the anti-hallucination guardrail:
   `npx tsx index.ts ./docs "What is our SOC2 compliance SLA?"`

See [ARCHITECTURE.md](./ARCHITECTURE.md) for retrieval trade-offs, exit codes, and roadmap.
