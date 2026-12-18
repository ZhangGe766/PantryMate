# Track 1 — AI ingredient recognition benchmark (how to run)

Proposal §3.9 Table 3.7: 50–60 curated kitchen photos (single and multi-item produce, dairy, pantry
goods, varied lighting and angles) labelled with ground truth. Targets: Precision ≥ 85 %, Recall ≥ 80 %,
F1 ≥ 82 %, category accuracy ≥ 90 %, 100 % valid JSON, latency mean ≤ 5 s / p95 ≤ 10 s.

Status: **NOT RUN** (tooling ready 2026-12-18; needs your own photos).

## 1. Photos

- Take 50–60 photos with the test phone in your own kitchen; mix single items (≈ 20) and 2–6 item
  scenes (≈ 35); vary light (daylight, lamp, dim) and angle. Packaged and loose food both.
- Do not use web images for the benchmark (PoC-4 used web samples; they are not evaluation data).
- Put them in one folder, e.g. `bench-2027-02/`, named `b01.jpg`, `b02.jpg`, …

## 2. Labels (`labels.json` in the same folder)

Label **before** running the model, so the ground truth is not influenced by its answers.

```json
{
  "b01.jpg": [{ "name": "tomato", "category": "vegetables" }],
  "b02.jpg": [
    { "name": "scallion", "category": "vegetables", "aliases": ["green onion", "spring onion"] },
    { "name": "egg", "category": "eggs" }
  ]
}
```

- One entry per distinct visible food item (two tomatoes = one "tomato").
- `category` must be one of: vegetables, fruits, dairy, eggs, meat, poultry, seafood, bakery,
  grains_pasta, canned_jarred, condiments_sauces, snacks, beverages, frozen_prepared, leftovers, other.
- `aliases` = other names you would accept as correct ("semantic match"). Decide them when labelling.

## 3. Run and re-score

```
cd apps/api
npm run bench:recognition -- <folder>
npm run bench:recognition -- --rescore data/bench-recognition-<timestamp>.json
```

Copy the photos, `labels.json` and the result JSON into `docs/test-records/raw/<date>/ai-benchmark/`
and write the record `docs/test-records/ai-benchmark/<date>-recognition.md`.

## Matching rule (ADR-033, `apps/api/src/eval/recognitionScore.ts`)

- Names are normalised: lower case, punctuation removed, simple plurals made singular.
- A predicted item is correct if it equals the label name or one of its aliases; one-to-one, so a
  duplicate of an already matched item counts as a false positive.
- Precision = TP / predicted, Recall = TP / labelled (micro-averaged over all photos), F1 from both.
- Category accuracy = matched items whose predicted category equals the labelled one / matched items.
- JSON validity = calls whose raw output passed the strict Zod schema without repair / calls.
  A failed call counts as zero predictions.
- Latency = server-side model call time (`latencyMs`), mean and nearest-rank p95.
