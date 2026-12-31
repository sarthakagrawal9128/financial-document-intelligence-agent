# Validation status

The free-only workflows passed static JSON, graph, JavaScript code and expression syntax checks. A mocked execution used deterministic 2048-dimensional token-hash vectors, shuffled embedding output indexes, a fake vector search response, and synthetic structured answer responses.

- Zero-cost routing checks passed: only explicit `:free` model variants, zero-price provider caps, no paid fallback or paid plugins.
- Three workflows; 14 Code nodes and 21 expressions compiled.
- 12 sections and 68 boundary units processed.
- Mock boundaries produced 18 fixed and 31 semantic chunks.
- All gold evidence phrases appeared in at least one chunk for each strategy under the mock boundaries.
- All 12 retrieval cases executed through the ranking and metric logic.
- Six end-to-end scoring cases processed using supplied synthetic answers.
- Valid citation IDs were accepted; invalid citation IDs were rejected.

The simulated vectors and responses are deliberately not real models. These are implementation checks, not measured retrieval quality, answer accuracy, or proof of successful cloud deployment. Real semantic boundaries, vector counts, retrieval scores and answer behavior depend on the live run. The first production integration test is required before treating this project as deployed.
