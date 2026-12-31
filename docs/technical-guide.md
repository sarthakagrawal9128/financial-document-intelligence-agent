# Finfolio | Technical architecture and operating guide

[Open the website](https://sarthakagrawal9128.github.io/financial-document-intelligence-agent/) · [Watch the walkthrough](https://sarthakagrawal9128.github.io/financial-document-intelligence-agent/Finfolio-demo.mp4) · [Frontend source](https://github.com/sarthakagrawal9128/financial-document-intelligence-agent/tree/gh-pages) · [Deployment instructions](../README.md#3-set-up-the-cloud-services)

Finfolio has two independent execution paths. The public website locates passages in a visitor's document. The private retrieval-augmented generation (RAG) agent produces cited answers from three fictional Cedar Vale documents. Uploading a file in the browser leaves the cloud corpus unchanged.

## 1. Follow the demo

| Time | Action | Expected result |
| --- | --- | --- |
| 00:00 | Choose a text-based PDF or drag it into the box. | The example PDF reports $785 million of revenue on page 1. |
| 00:08 | Close the PDF and select **Try a sample report**. | The sample opens with highlights and a source pane. It represents a different company from the PDF. |
| 00:16 | Search for **operating margin**. Select the result. | The source highlights 15%. Check the figures independently using 204 ÷ 1,360 = 15%. |
| 00:26 | Search for **free cash flow**. | The sample reports $120 million. Operating cash of $185 million minus $65 million of capital expenditure reconciles to $120 million. |
| 00:34 | Select **Close document**, then **Privacy**. | The workspace clears and the upload page returns. |

The public reader displays figures already in the text. The calculations above are manual checks. On narrow screens, selecting a passage scrolls to the source. If a search returns nothing, try a short term taken directly from the document.

## 2. System boundaries

```mermaid
flowchart TB
  subgraph Browser["Public reader • gh-pages"]
    Pages["GitHub Pages"] -->|Static assets| UI["HTML / CSS / JavaScript"]
    File["Visitor's file"] --> Parser["Local text extraction"]
    UI --> Parser
    Parser --> Memory["Page or section strings in memory"]
    Memory --> Match["Keyword and synonym ranking"]
    Match --> View["Highlights and source text"]
  end
  subgraph Cloud["Private agent • main"]
    Corpus["Fictional corpus"] --> W1["01 • Split and vectorize"]
    W1 --> DB[("Qdrant Cloud")]
    W3["03 • Benchmark"] -->|Authenticated POST| W2["02 • Query"]
    Client["Private chat or trusted client"] --> W2
    W2 --> Retrieve["Vector search + BM25 + reranking"]
    DB --> Retrieve
    Retrieve -->|retrieve| Evidence["Ranked evidence"]
    Retrieve -->|answer| Model["OpenRouter / GPT-5.4 mini"]
    Model --> Check["Validate citations and status"]
    Check --> Result["Cited answer or not_found"]
  end
```

GitHub Pages serves the application files. The reader has no upload server, database, chat history, analytics integration or OpenRouter credential. The site host still receives normal page and asset requests. Closing the document clears the app's reference to the text and the displayed results. This is not a secure erasure guarantee.

## 3. Software and implementation

| Layer | Technology | Role and source |
| --- | --- | --- |
| Presentation | HTML5, CSS Grid, SVG, JavaScript modules | Responsive file picker, drop target, result list and source pane in `index.html`, `style.css` and `app.js` on `gh-pages`. |
| Local readers | File API, TextDecoder, PDF.js 5.6.205, JSZip, DOMParser | Bundled parser assets and license files. PDF.js runs a local worker. No CDN credentials or package installation for visitors. |
| Hosting | GitHub Pages with HTTPS | Static deployment from the root of `gh-pages`. The branch contains public assets only. |
| Workflow generation | Python 3 standard library | [build_workflows.py](../build_workflows.py) defines the fixtures, node parameters, connections and JavaScript. Rebuild exports after editing the generator. |
| Orchestration | n8n Cloud, JavaScript Code nodes, HTTP Request nodes | Manual ingestion, authenticated query endpoint and manual evaluation. Credentials are bound in n8n. |
| Retrieval | Qdrant Cloud, local feature hashing, BM25 | Two filtered cosine queries, a lexical scan, rank fusion and optional reranking. |
| Generation | OpenRouter Chat Completions API, `openai/gpt-5.4-mini` | Structured answers in answer mode only. The browser reader and retrieval-only mode do not call the model. |
| Validation | Node.js, [offline smoke tests](../tests/offline-smoke.mjs), n8n benchmark | Mock checks for workflow behavior and a separate live HTTP regression run. |

### Browser ingestion and search

1. The reader accepts one nonempty file up to 10,000,000 bytes. It rejects extracted content above 2,000,000 characters. It reads a local ArrayBuffer and dispatches by extension.
2. PDF.js reads up to 150 pages and reconstructs lines from text positions. DOCX extraction reads `word/document.xml` and joins paragraph text. TXT and CSV use the browser's UTF-8 decoder. CSV is treated as text. Non-PDF content is grouped into sections of roughly 2,300 characters at line boundaries.
3. With no query, the app favors lines containing numbers and common financial labels. A query becomes unique lowercase terms with common words removed. A substring match adds three points and a mapped synonym adds two. The highest-scoring 15 passages are shown.
4. The app retains the original page or section index. Clicking a result highlights the first matching text span there. The renderer uses text nodes for extracted content. PDF column order, repeated lines, DOCX tables and CSV quoting can affect interpretation. Check the original for signs, units, fiscal periods and headers.

**Input limitations.** Run OCR first for scanned pages. Unlock encrypted PDFs. DOCX headers, embedded objects and complex layouts may be omitted. The local search is a passage finder and cannot infer an answer that is absent from the file.

## 4. Cloud agent internals

### Workflow 01 — Ingestion

[01-index-documents.json](../workflows/01-index-documents.json) embeds the fictional annual review, quarterly earnings briefing and revolving credit agreement. The generator also writes [a readable corpus](../data/fictional-financial-corpus.json). Changing that exported fixture alone does not update n8n. Edit the generator, rebuild, then import the updated workflow.

- **Fixed windows** use 500 characters with 100 characters of overlap, within section boundaries.
- **Topic groups** use local vector similarity with a 0.68 boundary threshold and a target of 1,100 characters. Tables remain atomic. The workflow calls this strategy `semantic`. Its features are lexical and can miss paraphrases.
- **Vectorization** hashes words, adjacent word pairs and character trigrams with signed weights into 2,048 dimensions. Query and document vectors must use the same feature mapping.
- **Persistence** uses cosine distance in Qdrant collection `cedar_vale_local_v1`. The workflow checks the schema, creates a strategy index, upserts points and validates counts. The reference run stored 18 fixed and 31 topic chunks across 12 sections. Use a fresh versioned collection when changing the corpus or vectorizer to prevent stale records.

### Workflow 02 — Query and answer

[02-document-intelligence-agent.json](../workflows/02-document-intelligence-agent.json) accepts private editor chat or a header-authenticated POST. The webhook accepts a self-contained question of 1–1,500 characters.

| Field | Accepted values | Default |
| --- | --- | --- |
| `question` | Nonempty string | Required |
| `mode` | `retrieve`, `answer` | `answer` |
| `strategy` | `fixed`, `semantic`, `both` | `both` |
| `rerank` | Boolean | `true` |

For an authenticated test, set the two environment variables in a trusted shell or secrets manager. The example uses the full production webhook URL and consumes no generation credits.

```bash
curl --fail-with-body --silent --show-error \
  -H "X-Financial-Agent-Key: $FINANCIAL_AGENT_KEY" \
  -H "Content-Type: application/json" \
  --data '{"question":"What is the maximum net leverage ratio?","mode":"retrieve","strategy":"both","rerank":true}' \
  "$FINANCIAL_AGENT_URL"
```

1. The agent embeds the question and fetches eight cosine candidates per strategy. It also scans up to 500 indexed points for independent BM25 ranking. The workflow stops when another page is required.
2. Query terms such as “pilots” and “piloting” share a lexical form. Reciprocal rank fusion sums `1 / (10 + rank)` over the two candidate lists. Lexical hits can gain up to 0.105 for section-level term matches and 0.035 for numeric content on amount queries.
3. The reranker combines normalized fusion score (55%), inverse-document-frequency weighted term coverage (30%) and term proximity (15%). It selects three passages per strategy and deduplicates repeated section/text pairs for answer generation.
4. Retrieval mode returns rankings. Answer mode sends the question and selected evidence to OpenRouter using a strict JSON schema with a 1,600-token output limit. Only this path uses generation credits.
5. The formatter validates the citation IDs against the retrieved chunks and inline references. A valid response includes `status`, `answer` and `citations`. The leverage example should report 3.25× and cite section CA-03. Insufficient evidence or invalid citation membership yields `not_found`. An incomplete model response raises an execution error. Citation membership alone cannot establish factual support.

### Workflow 03 — Evaluation

[03-evaluate-and-compare.json](../workflows/03-evaluate-and-compare.json) calls the published workflow with [12 retrieval questions and six answer checks](../data/gold-tests.json). The 2026-12-31 run at 08:04:39 UTC took 62.428 seconds.

| Retrieval variant | Hit@3 | Evidence recall@3 | MRR@3 |
| --- | ---: | ---: | ---: |
| Fixed, fused | 12/12 | 100% | 0.9583 |
| Fixed, reranked | 12/12 | 100% | 1.0000 |
| Topic, fused | 12/12 | 100% | 0.9583 |
| Topic, reranked | 12/12 | 100% | 1.0000 |

Hit@3 asks whether any required evidence appeared. Recall measures how much of the required evidence appeared. Mean reciprocal rank rewards earlier matches. Reranking moved the first relevant result higher without changing coverage in this run.

All six answer checks passed. Four used financial figures and two required abstention. The scorer accepts equivalent forms such as “120 USD millions” and “120 million”. Regression tests reject wrong amounts, wrong units and missing citations. The search and scoring rules were tuned on these examples. Use held-out reports to measure generalization.

## 5. Build, deploy and operate

### Public reader

Use a separate checkout so the two branch layouts remain independent.

```bash
git clone --branch gh-pages --single-branch https://github.com/sarthakagrawal9128/financial-document-intelligence-agent.git finfolio-reader
cd finfolio-reader
python3 -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080/`. The static app uses JavaScript modules and a PDF worker. Serving it over HTTP avoids file-origin restrictions. No bundler, Docker, model key or n8n instance is needed. Deploy the branch root through GitHub Pages over HTTPS. Keep the PDF.js module and worker at matching versions and retain both parser licenses.

### Private service

```bash
git clone --branch main https://github.com/sarthakagrawal9128/financial-document-intelligence-agent.git finfolio-agent
cd finfolio-agent
python3 build_workflows.py
node tests/offline-smoke.mjs
git diff -- workflows data
```

Run these commands in a clean checkout. Regeneration replaces exported JSON with portable placeholders. The test uses mocked service responses. Follow [the setup instructions](../README.md#3-set-up-the-cloud-services) to bind n8n credentials, supply the Qdrant endpoint and publish workflow 02 after indexing. Set workflow 03 to the production webhook URL. Keep 01 and 03 manual. Store the Qdrant, webhook and OpenRouter credentials separately. The $0.25 total budget is a key setting in OpenRouter and must be configured separately on any replacement key.

| Symptom | First diagnostic |
| --- | --- |
| PDF has no searchable text | Check whether you can select text in the original. OCR scans before importing. |
| Source gives a misleading number | Verify column order, units, dates and footnotes in the original. |
| Webhook returns 401 | Verify the Header Auth binding and production URL. Never paste the key into the public site. |
| Cloud search has empty or stale results | Verify the collection version, strategy field, dimensions and post-ingestion counts. |
| Retrieval works but generation fails | Inspect model availability, key expiry and the usage limit. Keep retrieval-only mode available. |

### Production extension

Connecting visitor uploads to the cloud agent requires a trusted server boundary. Authenticate users, isolate documents by owner, enforce authorization before retrieval, and define deletion and retention rules. Add rate limits and spending controls before exposing generation. Keep all provider credentials server-side. The current public reader intentionally operates independently.
