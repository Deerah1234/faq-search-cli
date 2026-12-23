# Architecture & Engineering Notes — `faq-search-cli`

## Problem Statement
Teams waste time hunting across scattered `.txt` and `.md` policy docs, while unconstrained LLM answers risk inventing pricing, refund terms, or SLAs.

## How It Works
1. **Local Ingestion & Chunking (`retriever.ts`):** Recursively collects `.txt`/`.md` files and splits paragraphs into bounded chunks tagged with source paths.
2. **Keyword Retrieval:** Scores chunks via term overlap + log frequency to select top-K excerpts without external vector databases.
3. **Grounded Structured Output (`schema.ts`, `index.ts`):** Passes only top excerpts to `generateText` + `Output.object(FaqAnswerSchema)`, enforcing citations or `"Not found in documents"`.

## Trade-offs & Exit Codes
- **Keyword vs. Vector Search:** Fast, zero-infrastructure, and deterministic for small FAQ sets; struggles with synonyms compared to embeddings (planned for Repo 4).
- **Exit codes:** `0` success, `1` runtime/env/IO/API error, `2` invalid CLI usage.

## Future Roadmap
- Add `--top-k` and `--citations-only` flags.
- Add an evaluation fixture runner (`eval.ts`) for grounded vs. unanswerable prompts.
- Migrate retrieval service patterns toward Python/FastAPI for `cited-docs-workspace`.
