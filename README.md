# Financial Document Intelligence Agent

[Open Finfolio](https://sarthakagrawal9128.github.io/financial-document-intelligence-agent/) · [Watch the 41-second demo](https://sarthakagrawal9128.github.io/financial-document-intelligence-agent/Finfolio-demo.mp4) · [Technical architecture and operating guide](docs/technical-guide.md) · [Download the MP4](https://raw.githubusercontent.com/sarthakagrawal9128/financial-document-intelligence-agent/main/docs/Finfolio-demo.mp4)

**Public reader** — Select a PDF, DOCX, CSV or TXT file up to 10 MB, or open the built-in sample. Search for **operating margin** and select a match to highlight the source. Processing stays in the browser. [Frontend code and bundled libraries](https://github.com/sarthakagrawal9128/financial-document-intelligence-agent/tree/gh-pages) live on the GitHub Pages branch.

**Private cloud agent** — The workflows below answer questions over an indexed fictional corpus. Browser uploads do not enter n8n or Qdrant. The reported benchmark evaluates the private workflows.

An original, cloud-first financial retrieval-augmented generation (RAG) project for answering questions over financial disclosures, earnings commentary and credit agreements. The application demonstrates how chunking, retrieval and evidence reranking change the reliability of financial-document Q&A. All three n8n workflows are generated specifically for this project. No course solution, other repository or third-party dataset is included.

**Verified on n8n Cloud, 2026-12-31 at 08:04:39 UTC.** The 18-request run completed in 62.428 seconds on three fictional documents. All four retrieval variants improved from 11/12 to 12/12 Hit@3. Evidence recall at three reached 100% for each. Mean reciprocal rank rose from 0.9583 before reranking to 1.0 after reranking on both chunk sets. All six GPT answer checks passed, including two abstentions and the USD millions format. The prior run passed 5/6. These are development examples. Performance on unseen reports remains unmeasured. Use retrieval-only mode to avoid model charges.

## 1. What we are building

> Help a financial analyst answer factual, contextual and cross-document questions from a small financial-document corpus, through a private chat or authenticated API, with explicit evidence, period/units checks and a safe insufficient-evidence answer.

The initial corpus is three original, fictional Cedar Vale Grid Systems documents: FY2025 annual review, Q3 2025 earnings briefing and a revolving facility agreement. Twelve sections include a financial table, risks, AI pilots, cash, interest pricing, covenants and transaction restrictions. The data is deliberately fictional and should not be used for investment or real-company analysis.

## 2. Cloud architecture

```mermaid
flowchart TD
  D[Original financial documents] --> S[Clean and segment by section]
  S --> E[Local word and character vectors]
  E --> F[Fixed 500-character chunks]
  E --> M[Semantic boundaries and intact tables]
  F --> I[Embed both variants]
  M --> I
  I --> V[(Qdrant Cloud vector collection)]
  Q[Private n8n chat or authenticated webhook] --> U[Embed question]
  U --> R[Dense and independent BM25 retrieval]
  V --> R
  R --> X[Reciprocal rank fusion]
  X --> Y[Evidence-aware reranking]
  Y --> A[Grounded answer and validated citation IDs]
  B[Gold evaluation suite] --> Q
  R --> P[Top-3 comparison]
  Y --> P
```

| Service | Role |
|---|---|
| n8n Cloud | Workflow orchestration, editor chat, protected endpoint |
| Local retrieval and OpenRouter generation | `local-hash-v1` (2048 dimensions), `openai/gpt-5.4-mini` for structured answers |
| Qdrant Cloud | Persistent cosine vector search plus source metadata |
| GitHub | Source control and submission assets |

No local Docker, Python installation, terminal commands or GPU are needed to **use** the imported workflows. Python is optional only for regenerating the JSON, and Node.js is optional for developer offline checks.

## 3. Set up the cloud services

1. Sign in or sign up at [n8n Cloud](https://n8n.io/cloud/). Use the existing free trial only. n8n Cloud does not have a permanent free plan; after the trial, do not subscribe unless you later explicitly choose to pay.
2. Sign in to [Qdrant Cloud](https://cloud.qdrant.io/). Create a free-tier cluster if available. Copy its **HTTPS cluster endpoint** (including port 6333 if provided), and create a database API key with write permission for ingestion. The free tier is intended for testing; review its inactivity and retention conditions in the console.
3. For generated answers, use a dedicated [OpenRouter key](https://openrouter.ai/keys) with existing grant credits, a $0.25 total limit, no reset, and auto-top-up off. Restrict Header Auth to openrouter.ai. GPT answers consume credits. Provider price ceilings are $0.75 per million input tokens and $4.50 per million output tokens. The cumulative cap must be configured on the key. Use only fictional data.
4. Generate a separate long random secret in your password manager for the Financial Agent Webhook. Do not reuse the Qdrant or OpenRouter key.

Keep every secret in n8n Credentials, not in GitHub, Code nodes, URLs, screenshots, exported JSON, or chat.

### Add the n8n credentials

In your n8n project, create three **Header Auth** credentials (exact display names are suggested, not required):

| Credential display name | Header name | Header value |
|---|---|---|
| Financial Agent GPT • $0.25 total | Authorization | Bearer YOUR_OPENROUTER_API_KEY |
| Qdrant | api-key | YOUR_QDRANT_DATABASE_KEY |
| Financial Agent Webhook | X-Financial-Agent-Key | YOUR_RANDOM_WEBHOOK_SECRET |

For an HTTP Request node, select **Authentication → Generic Credential Type → Header Auth**, then select the correct saved credential. For the webhook trigger, select Header Auth and the Financial Agent Webhook credential. No credential IDs are shipped with these files. The node notes identify which credential to bind.

## 4. Import and run workflow 01

1. Open the workflow canvas in n8n Cloud, use its workflow menu and select Import JSON (or Import from File, depending on the version).
2. Select `workflows/01-index-documents.json`.
3. Open **Configure and load corpus**. Replace only the placeholder endpoint with your exact Qdrant HTTPS cluster endpoint. Leave the collection name and version unchanged.
4. Both vectorization nodes run in JavaScript and require no credential.
5. Bind the Qdrant credential on **Initialize collection**, **Index strategy filter**, **Read collection schema**, **Upsert vectors**, **Count fixed**, and **Count semantic**.
6. Save and execute the workflow manually. The last node, **Verify index**, must return `status: indexed`, the embedding dimension 2048, and matching expected/observed counts for both strategies.
7. Open Qdrant's cluster UI and verify that `cedar_vale_local_v1` contains the indexed vectors.

The workflow creates the collection if needed and checks schema prior to upsert. On a changed corpus, chunk settings or embedding model, use a newly versioned collection consistently across ingestion and query. The unchanged fixture uses repeatable IDs. No workflow performs a destructive collection reset. Ingestion is not a generic PDF parser: documents are initially preloaded as clean text/Markdown.

## 5. Import and test workflow 02

1. Import `workflows/02-document-intelligence-agent.json`.
2. Open **Configure query** and set the same Qdrant endpoint.
3. Bind Financial Agent GPT • $0.25 total only to **Draft cited financial answer**.
4. Bind Qdrant to **Dense fixed retrieval**, **Dense semantic retrieval**, **Scan lexical corpus**.
5. Bind the separate Financial Agent Webhook credential to **Authenticated query webhook**.
6. Keep the chat in private/editor mode for development. Save and use the editor's chat to ask:
   - What was FY2025 revenue? Expected: USD 1,360 million.
   - What was FY2025 operating margin? Expected: 204 / 1,360 = 15%.
   - What is the maximum net leverage ratio? Expected: 3.25x.
   - What is the AI-specific investment amount? Expected: not found.
7. Verify the output has correct period/units and that each cited section supports the claim. A citation ID validator checks which retrieved excerpts were cited; it cannot establish factual entailment.

Publish/activate workflow 02 after successful testing. In the webhook node, copy its **Production URL**. It should end in `/webhook/financial-doc-intelligence-v1`. Do not expose the webhook without authentication. If your n8n version supports a hosted chat, enable it only with appropriate auth; the public reader keeps this webhook private.

Webhook request shape (the same JSON is used by the benchmark workflow):

```json
{
  "question": "What is the minimum liquidity covenant?",
  "strategy": "both",
  "rerank": true,
  "mode": "answer"
}
```

Authorization: send the X-Financial-Agent-Key header securely from the client. Strategies are fixed, semantic and both. Mode retrieve returns ranked evidence without an LLM answer; mode answer returns the grounded Q&A. Do not embed the webhook key into a public browser UI. Chat is stateless; questions should be self-contained.

## 6. Import and run workflow 03

1. Import `workflows/03-evaluate-and-compare.json`.
2. In **Request retrieval rankings** and **Request financial answers**, replace their placeholder URLs with the production URL of workflow 02.
3. In both nodes bind the same Financial Agent Webhook credential used by workflow 02.
4. Execute the benchmark manually. It sends 12 retrieval cases plus six answer smoke cases, increasing n8n and model usage. The last node returns a JSON report. The request batches are paced to reduce free-tier rate-limit errors; a trial timeout or 429 should be treated as a failed test, not an invitation to upgrade.
5. Compare four retrieval variants (same top-K budget and equal dense/lexical candidate limits):

| Chunk strategy | Baseline | Reranked |
|---|---|---|
| Fixed-size | Dense + BM25 reciprocal rank fusion | Same fused candidate pool, second-stage rerank |
| Semantic table-aware | Dense + BM25 reciprocal rank fusion | Same fused candidate pool, second-stage rerank |

Metrics: Hit@3, evidence recall@3, MRR@3, per-question evidence and per-category scores, and reranking delta. The answer smoke suite checks expected number, unit, calculation inputs, required citation section and abstention. It is not a factual entailment or comprehensive quality evaluation. Negative deltas are valid; do not claim performance improvement until the real results establish it.

Save the real final output for the comparison report. See [report template](docs/comparison-report-template.md).

## 7. Engineering details and limits

- Fixed baseline: 500 characters per source section, overlap 100.
- Topic-based variant (labeled semantic in the workflow): local feature vectors guide boundaries at cosine similarity 0.68, target within 1100 chars except long atomic units, tables remain intact.
- Retrieval: Qdrant dense cosine top-8 per strategy and independent corpus-wide BM25 top-8. Reciprocal rank fusion combines candidate lists. Lexical matching normalizes related terms such as pilot and piloting. Lexical hits get a bounded bonus for shared query terms across their section and a numeric evidence bonus for amount questions.
- Reranking: 55% normalized fused score, 30% IDF-weighted query term coverage, 15% term proximity. Compare top-3 against the same baseline candidate pool. This transparent heuristic is not a cross-encoder.
- Bounded lexical scan: max 500 chunks for this proof of concept; the workflow checks pagination and errors rather than silently leaving records unsearched. A larger corpus requires a managed sparse index/search backend. Use only authorized data; real confidential financial records need data protection, retention and access controls.
- Model outputs: strict schema plus citation-ID membership checks. Incomplete model responses error instead of masquerading as missing evidence.
- Fixed-size and semantic strategies share the same model and source sections. The signed feature hash uses words, word pairs, character trigrams and a small synonym map. It has limited paraphrase coverage compared with learned embeddings. The comparison bundles semantic boundary detection **and** table preservation; it does not isolate their separate effects.
- Cloud ingestion of visitor PDFs, OCR, document refresh scheduling and user-level access control beyond the shared secret are future extensions.

## 8. Developer reproduction (optional)

From this new project's folder, `python3 build_workflows.py` regenerates the initial workflows and synthetic fixtures. Do not rerun it over configured exported workflows unless you want to reset the placeholders. Run `node tests/offline-smoke.mjs` with a recent Node.js to compile and exercise pure JavaScript using the actual local vectorizer, fake Qdrant and fake model results. No external API calls occur in that test. Real n8n import and execution still require the cloud setup above.

## 9. Project resources

[Open Finfolio](https://sarthakagrawal9128.github.io/financial-document-intelligence-agent/) · [Watch the 41-second demo](https://sarthakagrawal9128.github.io/financial-document-intelligence-agent/Finfolio-demo.mp4) · [Technical architecture and operating guide](docs/technical-guide.md) · [Download the MP4](https://raw.githubusercontent.com/sarthakagrawal9128/financial-document-intelligence-agent/main/docs/Finfolio-demo.mp4)

API references: [n8n import/export](https://docs.n8n.io/workflows/export-import/), [n8n webhook](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/), [Qdrant Cloud quickstart](https://qdrant.tech/documentation/cloud-quickstart/), [OpenRouter free variants](https://openrouter.ai/docs/guides/routing/model-variants/free), [OpenRouter structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs).
