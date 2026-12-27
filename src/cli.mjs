#!/usr/bin/env node
import { searchScience, fetchClimateSummary, toBibtex, toCsv } from './scilens.mjs';

function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}

function printUsage() {
  console.log(`SciLens CLI — Zero-Black-Box Open-Science Evidence & Trial Cross-Linker

Usage:
  node src/cli.mjs search "<query>" [--limit 10] [--oa] [--status RECRUITING] [--format json|bibtex|csv|md]
  node src/cli.mjs climate --lat <lat> --lon <lon> --start YYYY-MM-DD --end YYYY-MM-DD [--format json|csv]
`);
}

async function main() {
  const { flags, positional } = parseArgs(process.argv.slice(2));
  const cmd = positional[0];
  if (!cmd || flags.help) {
    printUsage();
    process.exit(0);
  }

  if (cmd === 'search') {
    const query = positional.slice(1).join(' ');
    if (!query) throw new Error('Missing search query');
    const result = await searchScience(query, {
      pageSize: flags.limit ? Number(flags.limit) : 10,
      openAccessOnly: Boolean(flags.oa),
      status: flags.status || '',
    });
    const fmt = String(flags.format || 'json').toLowerCase();
    if (fmt === 'bibtex') {
      console.log(toBibtex(result.literature.items));
    } else if (fmt === 'csv') {
      console.log(toCsv(result.literature.items, ['id', 'pubYear', 'journal', 'isOpenAccess', 'citedByCount', 'title', 'url']));
    } else if (fmt === 'md') {
      console.log(`# SciLens Report: ${result.query}\n`);
      console.log(`- **EuropePMC API:** ${result.literature.queryUrl} (${result.literature.hitCount} hits)`);
      console.log(`- **ClinicalTrials.gov v2 API:** ${result.trials.queryUrl} (${result.trials.items.length} shown)\n`);
      console.log('## Literature (EuropePMC)');
      for (const p of result.literature.items) {
        console.log(`- [${p.title}](${p.url}) (${p.journal}, ${p.pubYear}, OA=${p.isOpenAccess ? 'Y' : 'N'}, cites=${p.citedByCount})`);
      }
      console.log('\n## Clinical Trials (ClinicalTrials.gov v2)');
      for (const t of result.trials.items) {
        console.log(`- [${t.nctId}](${t.url}) **${t.status}** — ${t.title} (${t.sponsor})${t.whyStopped ? ` | Stopped: ${t.whyStopped}` : ''}`);
      }
    } else {
      console.log(JSON.stringify(result, null, 2));
    }
    return;
  }

  if (cmd === 'climate') {
    const result = await fetchClimateSummary({
      latitude: flags.lat,
      longitude: flags.lon,
      startDate: flags.start,
      endDate: flags.end,
    });
    const fmt = String(flags.format || 'json').toLowerCase();
    if (fmt === 'csv') {
      console.log(toCsv(result.days, ['date', 'tempMaxC', 'tempMinC', 'precipMm']));
    } else {
      console.log(JSON.stringify(result, null, 2));
    }
    return;
  }

  throw new Error(`Unknown command: ${cmd}`);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
