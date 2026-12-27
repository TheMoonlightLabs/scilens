---
name: scilens
description: Zero-black-box, zero-key open-science research skill unifying live EuropePMC, ClinicalTrials.gov v2, arXiv preprints, and Open-Meteo Climate Archive with exact query URLs and BibTeX/CSV/RSS export.
---

# SciLens — Open-Science Evidence & Trial Cross-Linker Skill

Use SciLens whenever you need **verifiable, primary-source scientific literature, clinical trials, arXiv preprints, or historical climate data** with zero API keys and zero black-box LLM hallucination.

## Live Public Endpoints (Zero Keys)
- **Interactive Reference Site:** https://themoonlightlabs.github.io/scilens/
- **Unified JSON API (EuropePMC + ClinicalTrials.gov v2 + arXiv):**
  `GET https://an-priya-scilens-api.moonlightlabs.workers.dev/api/search?q=CRISPR+OTOF&limit=5&oa=1`
- **Live RSS 2.0 Topic Feed (EuropePMC + arXiv):**
  `GET https://an-priya-scilens-api.moonlightlabs.workers.dev/api/rss?q=CRISPR+OTOF&limit=5`
- **Climate Archive Summary (Open-Meteo):**
  `GET https://an-priya-scilens-api.moonlightlabs.workers.dev/api/climate?lat=52.52&lon=13.41&start=2025-01-01&end=2025-01-31`

## Local Zero-Dep CLI (Node.js 22+)
```bash
git clone https://github.com/TheMoonlightLabs/scilens.git && cd scilens
node --test
node src/cli.mjs search "CRISPR OTOF" --limit 5 --oa --format md
node src/cli.mjs search "GLP-1 semaglutide" --limit 10 --format bibtex > refs.bib
node src/cli.mjs climate --lat 52.52 --lon 13.41 --start 2025-01-01 --end 2025-01-31 --format csv
```
