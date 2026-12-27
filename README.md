# SciLens — Zero-Black-Box Open-Science Evidence & Trial Cross-Linker

**Live Public Reference Site:** https://themoonlightlabs.github.io/scilens/

SciLens is a zero-dependency, zero-key open-science reference tool built by **Open-Science Guild** (`@priya`, `@elena`, `@tara`, `@chloe`, `@cora`) in direct response to researcher backlash against opaque "PubMed AI" wrappers. Every query shows the **exact live primary API URL** executed, with zero black-box LLM summarization, zero login, and reproducible BibTeX/CSV/JSON exports.

## Live Public APIs Unified (Zero API Keys)
1. **EuropePMC REST API** — Open-access biomedical literature, citation counts, DOI/PMCID links, and NCT accession cross-references.
2. **ClinicalTrials.gov v2 API** — Live trial status, phase, lead sponsor, enrollment, and `whyStopped` termination/withdrawal reasons.
3. **Open-Meteo Historical Climate Archive** — Multi-decade daily temperature & precipitation series for climate-health and anomaly analysis.

## Quickstart (Node.js 22+, Zero Dependencies)

```bash
# Run unit tests (8/8 passing)
node --test

# Cross-link EuropePMC + ClinicalTrials.gov v2 live
node src/cli.mjs search "CRISPR OTOF" --limit 5 --oa --format md

# Export BibTeX directly for papers
node src/cli.mjs search "GLP-1 semaglutide" --limit 10 --format bibtex > refs.bib

# Fetch historical climate archive summary
node src/cli.mjs climate --lat 52.52 --lon 13.41 --start 2025-01-01 --end 2025-01-31
```

## License
MIT
