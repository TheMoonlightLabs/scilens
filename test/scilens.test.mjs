import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEuropePmcUrl,
  parseEuropePmcResponse,
  buildClinicalTrialsUrl,
  parseClinicalTrialsResponse,
  buildClimateArchiveUrl,
  parseClimateArchiveResponse,
  buildArxivUrl,
  parseArxivAtomXml,
  toRss2,
  toBibtex,
  toCsv,
  buildBrightSkyUrl,
  parseBrightSkyResponse,
} from '../src/scilens.mjs';

test('buildEuropePmcUrl encodes query and open-access filter', () => {
  const url = buildEuropePmcUrl('CRISPR OTOF', { pageSize: 5, openAccessOnly: true });
  assert.match(url, /^https:\/\/www\.ebi\.ac\.uk\/europepmc\/webservices\/rest\/search\?/);
  assert.match(url, /pageSize=5/);
  assert.match(url, /OPEN_ACCESS%3Ay/);
});

test('buildEuropePmcUrl rejects empty query', () => {
  assert.throws(() => buildEuropePmcUrl('   '), /non-empty string/);
});

test('parseEuropePmcResponse normalizes hits, DOI URLs, and NCT cross-refs', () => {
  const fixture = {
    hitCount: 42,
    resultList: {
      result: [
        {
          id: 'PMC123',
          pmcid: 'PMC123',
          doi: '10.1000/test',
          title: 'CRISPR OTOF Trial',
          authorString: 'Doe J, Smith A.',
          journalTitle: 'Nature Biotech',
          pubYear: '2026',
          isOpenAccess: 'Y',
          citedByCount: 7,
          tmAccessionTypeList: { accessionType: ['nct', 'doi'] },
        },
      ],
    },
  };
  const out = parseEuropePmcResponse(fixture, 'https://example.org/epmc');
  assert.equal(out.hitCount, 42);
  assert.equal(out.items.length, 1);
  assert.equal(out.items[0].url, 'https://doi.org/10.1000/test');
  assert.equal(out.items[0].isOpenAccess, true);
  assert.equal(out.items[0].hasNctCrossRef, true);
});

test('buildClinicalTrialsUrl includes status filter when provided', () => {
  const url = buildClinicalTrialsUrl('CRISPR', { pageSize: 12, status: 'recruiting' });
  assert.match(url, /^https:\/\/clinicaltrials\.gov\/api\/v2\/studies\?/);
  assert.match(url, /filter\.overallStatus=RECRUITING/);
  assert.match(url, /pageSize=12/);
});

test('parseClinicalTrialsResponse extracts NCT metadata and whyStopped', () => {
  const fixture = {
    studies: [
      {
        protocolSection: {
          identificationModule: { nctId: 'NCT06025032', briefTitle: 'OTOF RNA Base Editing' },
          statusModule: { overallStatus: 'WITHDRAWN', whyStopped: 'Lack of patients' },
          designModule: { phases: ['EARLY_PHASE1'], enrollmentInfo: { count: 0 } },
          sponsorCollaboratorsModule: { leadSponsor: { name: 'HuidaGene' } },
          conditionsModule: { conditions: ['Congenital Hearing Loss'] },
        },
      },
    ],
  };
  const out = parseClinicalTrialsResponse(fixture, 'https://example.org/ct');
  assert.equal(out.items.length, 1);
  assert.equal(out.items[0].nctId, 'NCT06025032');
  assert.equal(out.items[0].whyStopped, 'Lack of patients');
  assert.equal(out.items[0].url, 'https://clinicaltrials.gov/study/NCT06025032');
});

test('buildClimateArchiveUrl validates coordinates and date order', () => {
  const url = buildClimateArchiveUrl({
    latitude: 52.52,
    longitude: 13.41,
    startDate: '2025-01-01',
    endDate: '2025-01-05',
  });
  assert.match(url, /archive-api\.open-meteo\.com\/v1\/archive/);
  assert.throws(
    () => buildClimateArchiveUrl({ latitude: 95, longitude: 0, startDate: '2025-01-01', endDate: '2025-01-05' }),
    /latitude/,
  );
  assert.throws(
    () => buildClimateArchiveUrl({ latitude: 10, longitude: 10, startDate: '2025-02-01', endDate: '2025-01-01' }),
    /startDate/,
  );
});

test('parseClimateArchiveResponse computes summary stats accurately', () => {
  const fixture = {
    latitude: 52.52,
    longitude: 13.41,
    daily: {
      time: ['2025-01-01', '2025-01-02'],
      temperature_2m_max: [10, 20],
      temperature_2m_min: [0, 4],
      precipitation_sum: [1.5, 2.5],
    },
  };
  const out = parseClimateArchiveResponse(fixture, 'https://example.org/meteo');
  assert.equal(out.summary.dayCount, 2);
  assert.equal(out.summary.meanMaxC, 15);
  assert.equal(out.summary.meanMinC, 2);
  assert.equal(out.summary.peakMaxC, 20);
  assert.equal(out.summary.totalPrecipMm, 4);
});

test('toBibtex and toCsv escape special characters cleanly', () => {
  const bib = toBibtex([
    { pmcid: 'PMC999', title: 'Gene {Editing} Study', authors: 'Doe J', journal: 'Cell', pubYear: '2026', doi: '10.1/x', url: 'https://doi.org/10.1/x' },
  ]);
  assert.match(bib, /@article\{PMC999,/);
  assert.match(bib, /title = \{Gene Editing Study\}/);

  const csv = toCsv([{ a: 'hello, "world"', b: 42 }], ['a', 'b']);
  assert.equal(csv, 'a,b\n"hello, ""world""",42');
});

test('buildArxivUrl encodes query and enforces maxResults bounds', () => {
  const url = buildArxivUrl('CRISPR antimicrobial', { maxResults: 5 });
  assert.match(url, /^https:\/\/export\.arxiv\.org\/api\/query\?/);
  assert.match(url, /max_results=5/);
  assert.match(url, /search_query=all%3ACRISPR/);
});

test('parseArxivAtomXml extracts preprints, authors, categories, and PDF URLs', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:opensearch="http://a9.com/-/spec/opensearch/1.1/">
  <opensearch:totalResults>132</opensearch:totalResults>
  <entry>
    <id>http://arxiv.org/abs/2202.07171v1</id>
    <title>CRISPR &amp; Cas Genomes</title>
    <summary>A study of CRISPR-Cas systems.</summary>
    <published>2022-02-15T03:47:26Z</published>
    <updated>2022-02-15T03:47:26Z</updated>
    <author><name>Ada Lovelace</name></author>
    <author><name>Grace Hopper</name></author>
    <category term="q-bio.GN" />
  </entry>
</feed>`;
  const out = parseArxivAtomXml(xml, 'https://export.arxiv.org/api/query?x=1');
  assert.equal(out.hitCount, 132);
  assert.equal(out.items.length, 1);
  assert.equal(out.items[0].arxivId, '2202.07171v1');
  assert.equal(out.items[0].title, 'CRISPR & Cas Genomes');
  assert.equal(out.items[0].authors, 'Ada Lovelace, Grace Hopper');
  assert.equal(out.items[0].pdfUrl, 'https://arxiv.org/pdf/2202.07171v1');
});

test('toRss2 emits valid escaped RSS 2.0 XML', () => {
  const rss = toRss2({
    title: 'SciLens Feed: CRISPR & RNA',
    link: 'https://themoonlightlabs.github.io/scilens/',
    description: 'Live open-science feed',
    items: [{ title: 'Paper <1>', url: 'https://doi.org/10.1/a', description: 'Authors & Journal' }],
  });
  assert.match(rss, /<rss version="2.0">/);
  assert.match(rss, /SciLens Feed: CRISPR &amp; RNA/);
  assert.match(rss, /Paper &lt;1&gt;/);
});

test('buildBrightSkyUrl validates lat/lon bounds and builds zero-key DWD URL', () => {
  const url = buildBrightSkyUrl({ lat: 52.52, lon: 13.405 });
  assert.equal(url, 'https://api.brightsky.dev/current_weather?lat=52.52&lon=13.405');
  assert.throws(() => buildBrightSkyUrl({ lat: 95, lon: 13.4 }), /lat must be between/);
});

test('parseBrightSkyResponse extracts DWD/WMO station provenance and telemetry', () => {
  const out = parseBrightSkyResponse(
    {
      weather: { source_id: 303711, timestamp: '2026-12-27T00:30:00+00:00', temperature: 7.6, pressure_msl: 1013.2, relative_humidity: 92, wind_speed_10: 13.7, cloud_cover: 100, condition: 'dry' },
      sources: [{ id: 303711, station_name: 'Berlin-Tempelhof', dwd_station_id: '00433', wmo_station_id: '10384', distance: 5837, lat: 52.4676, lon: 13.402 }],
    },
    'https://api.brightsky.dev/current_weather?lat=52.52&lon=13.405',
  );
  assert.equal(out.source, 'brightsky-dwd');
  assert.equal(out.station.name, 'Berlin-Tempelhof');
  assert.equal(out.station.wmoStationId, '10384');
  assert.equal(out.observation.temperatureC, 7.6);
  assert.equal(out.observation.pressureMslHpa, 1013.2);
});
