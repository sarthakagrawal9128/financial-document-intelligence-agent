# Financial Document Intelligence — Retrieval Comparison Report

## Objective

Compare fixed-size with semantic, table-aware chunking and measure the effect of a second-stage evidence reranker on the same financial-document questions. Record real cloud execution results after running workflow 03; no accuracy figures should be inferred from offline tests.

## Experiment setup

- Corpus: original, fictional Cedar Vale Grid Systems annual review, Q3 earnings briefing and revolving facility agreement (12 sections).
- Embedding: nvidia/nemotron-3.5-embed-1b:free, 2048 dimensions.
- Candidate budget: dense top-8 and independent BM25 top-8, reciprocal rank fusion.
- Evaluation K: 3.
- Test scope: 12 retrieval cases, six end-to-end smoke cases (including two missing-information cases).

## Retrieval results

| Variant | Hit@3 | Evidence recall@3 | MRR@3 |
|---|---:|---:|---:|
| Fixed / hybrid | Pending | Pending | Pending |
| Fixed / reranked | Pending | Pending | Pending |
| Semantic / hybrid | Pending | Pending | Pending |
| Semantic / reranked | Pending | Pending | Pending |

Hit@3 = fraction of questions with at least one gold evidence phrase retrieved.
Evidence recall@3 = mean fraction of each question's gold phrases matched in the correct section.
MRR@3 = mean reciprocal rank of the first matching chunk, or zero when absent.

| Reranking impact (reranked minus hybrid) | Hit@3 | Recall@3 | MRR@3 |
|---|---:|---:|---:|
| Fixed | Pending | Pending | Pending |
| Semantic | Pending | Pending | Pending |

Report negative as well as positive deltas; analyze failures by question kind. Include the exact workflow execution date and model settings.

## Answer and citation checks

Record the six smoke outcomes, important errors, and a manual review of source excerpt support (not just presence of citation IDs). Include an annual/quarterly example, a calculation example, a covenant example, and a successful missing-information refusal.

## Interpretation

Discuss the question types for which each strategy performed well, whether reranking recovered missing evidence or displaced a good result, and whether tables remained coherent. A small synthetic corpus, exact phrase gold labels, bounded candidate budget, and bundled semantic/table changes limit generalizability. These checks are not production validation or proof of model faithfulness.

## Next improvements

Real authorized PDF ingestion with table extraction, broader annotated corpus, scalable sparse retrieval, stronger reranking, answer entailment evaluation, source-version updates and authenticated chat.
