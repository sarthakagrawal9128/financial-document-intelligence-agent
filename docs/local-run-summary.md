# ChatGPT workspace local run

Historical proxy run before the free-only migration: the implementation was executed locally without opening a browser, using the original synthetic corpus, a deterministic normalized token-hash vector proxy in 1536 dimensions, in-memory vector search and the exact same chunking, hybrid fusion, reranking and benchmark scoring logic as the n8n workflows. No OpenAI, Qdrant or n8n Cloud request was issued.

## Measured local retrieval proxy

| Variant | Hit@3 | Evidence recall@3 | MRR@3 |
|---|---:|---:|---:|
| Fixed / hybrid | 100.0% | 100.0% | 94.4% |
| Fixed / reranked | 100.0% | 100.0% | 94.4% |
| Semantic / hybrid | 83.3% | 75.0% | 79.2% |
| Semantic / reranked | 91.7% | 79.2% | 86.1% |

Semantic reranking improved local Hit@3 by 8.3 percentage points and evidence recall by 4.2 points, but fixed chunking was stronger on this small synthetic corpus under the hash-vector proxy. That is not a claim about the current NVIDIA free embedding model, which may produce different semantic boundaries and retrieval results. Report the live result separately once deployed.

## Local answer examples

- FY2025 consolidated revenue: USD 1,360 million, supported by AR-02-S-03.
- FY2025 operating margin: 204 / 1,360 = 15%, supported by AR-02-S-03 and AR-02-S-04.
- Maximum net leverage ratio: 3.25x, supported by CA-03-F-01.
- Current all-in rate: not found because the floating benchmark is not provided.
- AI-specific spending: not found because the corpus does not disclose an amount.
- FY2025 operating cash less capital expenditure: 185 - 65 = USD 120 million, supported by AR-02-S-03.

These six ChatGPT-authored answers were passed through citation validation and answer-smoke scoring after local retrieval. All six passed the expected status/regex/citation section checks. They are not independent inference from the deployed model, and the model author had test context, so do not present this as answer accuracy.

See local-run-results.json for complete outputs and per-question retrieval scores.
