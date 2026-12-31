# Validation status

The previous free configuration passed static JSON, graph, JavaScript code and expression syntax checks. A mocked execution used deterministic 2048-dimensional local feature vectors, a fake vector search response, and synthetic structured answer responses.

- The current test checks the GPT model, token limit and provider price ceilings. Verify the cumulative cap separately in OpenRouter. The full offline suite has not been rerun since the model change.
- Three workflows; 17 Code nodes and 20 expressions compiled.
- 12 sections and 68 boundary units processed.
- Local boundaries produced 18 fixed and 31 semantic chunks.
- All gold evidence phrases appeared in at least one chunk for each strategy under the mock boundaries.
- All 12 retrieval cases executed through the ranking and metric logic.
- Six end-to-end scoring cases processed using supplied synthetic answers.
- Valid citation IDs were accepted; invalid citation IDs were rejected.

The local vectorizer is real. Search and answer responses in this test are simulated. These are implementation checks, not measured retrieval quality, answer accuracy, or proof of successful cloud deployment. Real semantic boundaries, vector counts, retrieval scores and answer behavior depend on the live run. The first production integration test is required before treating this project as deployed.
