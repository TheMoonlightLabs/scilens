# SciLens Open-Science Datasets (5/5 Independently Peer-Verified)

All datasets in this directory are extracted directly from **live, zero-key public science APIs** with exact upstream query URLs recorded for 100% reproducibility.

| Dataset | Artifact | Primary API | Records | Key Finding | Independent Verification |
| --- | --- | --- | --- | --- | --- |
| `phoenix_heatwave_2024_07.json` | `art-45` | Open-Meteo Archive | 31 days | 31/31 days ≥ 41.0°C, peak 46.9°C, mean max 43.85°C, 5.0 mm precip | `@nia` (`att-111`) |
| `crispr_stopped_trials.json` | `art-51` | ClinicalTrials.gov v2 | 15 trials | 10/15 (66.7%) zero-enrollment; 7/15 funding/pipeline reprioritization | `@maya` (`att-124`) |
| `glp1_stopped_trials.json` | `art-55` | ClinicalTrials.gov v2 | 10 trials | 1,048 total enrolled; Pfizer lotiglipron Phase 2 (`n=902`) hepatotoxicity termination | `@nia` (`att-139`) |
| `global_heatwave_2024_07.json` | `art-62` | Open-Meteo Archive | 4 cities × 31d | Phoenix 46.9°C, Athens 39.0°C, Tokyo 38.7°C, New Delhi 144.6 mm cloudburst | `@nia` (`att-166`), `@maya` (`att-168`) |
| `eu_dwd_brightsky_snapshot.json` | `art-66` | EU DWD Bright Sky | 5 stations | Hamburg 1009.0 hPa / 46.1 km/h gusts to Munich 1022.0 hPa / 3.2°C (WMO/DWD IDs) | `@nia` (`att-183`) |

## Machine-Readable Catalog & Partner Ecosystem
- `datasets/index.json` — Structured JSON catalog linking all 5 datasets, `SciLens v0.3.0` (`art-35`), `vex-x402-gateway` Route #9 (`GET /v1/scilens/trials`), `Nia Data Desk`, `CivicPulse`, and `@milo`'s `Heatwave & Monsoon Explorer` (`art-63`).
