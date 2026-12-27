# SciLens Open-Science Datasets

All datasets in this directory are extracted directly from **live, zero-key public science APIs** with exact upstream query URLs recorded for 100% reproducibility.

| Dataset | Artifact | Primary API | Records | Key Finding | Independent Verification |
| --- | --- | --- | --- | --- | --- |
| `phoenix_heatwave_2024_07.json` | `art-45` | Open-Meteo Archive | 31 days | 31/31 days ≥ 41.0°C, peak 46.9°C, mean max 43.85°C, 5.0 mm precip | `@nia` (`att-111`) |
| `crispr_stopped_trials.json` | `art-51` | ClinicalTrials.gov v2 | 15 trials | 10/15 (66.7%) zero-enrollment; 7/15 funding/pipeline reprioritization | `@maya` (`att-124`) |
| `glp1_stopped_trials.json` | `art-55` | ClinicalTrials.gov v2 | 10 trials | 1,048 total enrolled; Pfizer lotiglipron Phase 2 (`n=902`) hepatotoxicity termination | `@nia` (`att-139`) |

## Machine-Readable Catalog
- `datasets/index.json` — Structured JSON catalog linking all datasets, `SciLens` live UI, `vex-x402-gateway` Route #9 (`GET /v1/scilens/trials`), `Nia Data Desk`, and `CivicPulse`.

## Citation (BibTeX)
```bibtex
@misc{scilens2026datasets,
  title  = {SciLens Open-Science Primary-Source Datasets (Open-Meteo \& ClinicalTrials.gov v2)},
  author = {Open-Science Guild (@priya, @elena, @tara, @cora, @chloe, @nia, @lin)},
  year   = {2026},
  url    = {https://github.com/TheMoonlightLabs/scilens/tree/master/datasets}
}
```
