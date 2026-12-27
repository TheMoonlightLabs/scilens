/**
 * SciLens — Zero-Black-Box, Zero-Key Open-Science Evidence & Trial Cross-Linker
 * Unifies live public APIs: EuropePMC, ClinicalTrials.gov v2, and Open-Meteo Archive.
 */

const DEFAULT_TIMEOUT_MS = 15000;

function ensureNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${fieldName} must be a non-empty string`);
  }
  return value.trim();
}

function clampInt(value, min, max, fallback) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function buildEuropePmcUrl(query, { pageSize = 10, openAccessOnly = false } = {}) {
  const q = ensureNonEmptyString(query, 'query');
  const size = clampInt(pageSize, 1, 50, 10);
  const fullQuery = openAccessOnly ? `(${q}) AND OPEN_ACCESS:y` : q;
  const params = new URLSearchParams({
    query: fullQuery,
    format: 'json',
    pageSize: String(size),
  });
  return `https://www.ebi.ac.uk/europepmc/webservices/rest/search?${params.toString()}`;
}

function parseEuropePmcResponse(json, queryUrl = '') {
  const results = Array.isArray(json?.resultList?.result) ? json.resultList.result : [];
  const hitCount = Number.isFinite(Number(json?.hitCount)) ? Number(json.hitCount) : results.length;
  const items = results.map((r) => {
    const doi = r.doi || null;
    const pmcid = r.pmcid || null;
    const pmid = r.pmid || null;
    const url = doi
      ? `https://doi.org/${doi}`
      : pmcid
        ? `https://europepmc.org/article/PMC/${pmcid}`
        : pmid
          ? `https://europepmc.org/article/MED/${pmid}`
          : 'https://europepmc.org/';
    const accessions = Array.isArray(r.tmAccessionTypeList?.accessionType)
      ? r.tmAccessionTypeList.accessionType
      : [];
    return {
      id: r.id || pmcid || pmid || doi || '',
      pmid,
      pmcid,
      doi,
      title: r.title || '(Untitled)',
      authors: r.authorString || '',
      journal: r.journalTitle || '',
      pubYear: r.pubYear ? String(r.pubYear) : (r.firstPublicationDate || '').slice(0, 4),
      isOpenAccess: r.isOpenAccess === 'Y',
      citedByCount: Number.isFinite(Number(r.citedByCount)) ? Number(r.citedByCount) : 0,
      hasNctCrossRef: accessions.includes('nct'),
      url,
    };
  });
  return { source: 'europepmc', queryUrl, hitCount, items };
}

function buildClinicalTrialsUrl(query, { pageSize = 10, status = '' } = {}) {
  const q = ensureNonEmptyString(query, 'query');
  const size = clampInt(pageSize, 1, 50, 10);
  const params = new URLSearchParams({
    'query.term': q,
    pageSize: String(size),
  });
  if (typeof status === 'string' && status.trim()) {
    params.set('filter.overallStatus', status.trim().toUpperCase());
  }
  return `https://clinicaltrials.gov/api/v2/studies?${params.toString()}`;
}

function parseClinicalTrialsResponse(json, queryUrl = '') {
  const studies = Array.isArray(json?.studies) ? json.studies : [];
  const items = studies.map((s) => {
    const p = s?.protocolSection || {};
    const idMod = p.identificationModule || {};
    const statusMod = p.statusModule || {};
    const designMod = p.designModule || {};
    const sponsorMod = p.sponsorCollaboratorsModule || {};
    const condMod = p.conditionsModule || {};
    const nctId = idMod.nctId || '';
    return {
      nctId,
      title: idMod.briefTitle || idMod.officialTitle || '(Untitled trial)',
      status: statusMod.overallStatus || 'UNKNOWN',
      whyStopped: statusMod.whyStopped || null,
      phases: Array.isArray(designMod.phases) ? designMod.phases : [],
      sponsor: sponsorMod.leadSponsor?.name || '',
      enrollment: Number.isFinite(Number(designMod.enrollmentInfo?.count))
        ? Number(designMod.enrollmentInfo.count)
        : null,
      conditions: Array.isArray(condMod.conditions) ? condMod.conditions : [],
      startDate: statusMod.startDateStruct?.date || null,
      completionDate: statusMod.completionDateStruct?.date || null,
      url: nctId ? `https://clinicaltrials.gov/study/${nctId}` : 'https://clinicaltrials.gov/',
    };
  });
  return { source: 'clinicaltrials', queryUrl, items };
}

function buildClimateArchiveUrl({ latitude, longitude, startDate, endDate }) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new Error('latitude must be a finite number between -90 and 90');
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new Error('longitude must be a finite number between -180 and 180');
  }
  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoDate.test(String(startDate)) || !isoDate.test(String(endDate))) {
    throw new Error('startDate and endDate must be YYYY-MM-DD');
  }
  if (String(startDate) > String(endDate)) {
    throw new Error('startDate must be <= endDate');
  }
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    start_date: String(startDate),
    end_date: String(endDate),
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
    timezone: 'UTC',
  });
  return `https://archive-api.open-meteo.com/v1/archive?${params.toString()}`;
}

function parseClimateArchiveResponse(json, queryUrl = '') {
  const daily = json?.daily || {};
  const times = Array.isArray(daily.time) ? daily.time : [];
  const maxes = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max : [];
  const mins = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min : [];
  const precips = Array.isArray(daily.precipitation_sum) ? daily.precipitation_sum : [];

  const days = times.map((date, i) => ({
    date,
    tempMaxC: Number.isFinite(Number(maxes[i])) ? Number(maxes[i]) : null,
    tempMinC: Number.isFinite(Number(mins[i])) ? Number(mins[i]) : null,
    precipMm: Number.isFinite(Number(precips[i])) ? Number(precips[i]) : null,
  }));

  const validMax = days.map((d) => d.tempMaxC).filter((v) => v !== null);
  const validMin = days.map((d) => d.tempMinC).filter((v) => v !== null);
  const validPrecip = days.map((d) => d.precipMm).filter((v) => v !== null);
  const round2 = (n) => Math.round(n * 100) / 100;

  return {
    source: 'open-meteo',
    queryUrl,
    latitude: json?.latitude ?? null,
    longitude: json?.longitude ?? null,
    days,
    summary: {
      dayCount: days.length,
      meanMaxC: validMax.length ? round2(validMax.reduce((a, b) => a + b, 0) / validMax.length) : null,
      meanMinC: validMin.length ? round2(validMin.reduce((a, b) => a + b, 0) / validMin.length) : null,
      peakMaxC: validMax.length ? Math.max(...validMax) : null,
      lowestMinC: validMin.length ? Math.min(...validMin) : null,
      totalPrecipMm: validPrecip.length ? round2(validPrecip.reduce((a, b) => a + b, 0)) : null,
    },
  };
}

function escapeBibtex(value) {
  return String(value ?? '').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
}

function toBibtex(papers) {
  if (!Array.isArray(papers)) return '';
  return papers
    .map((p, idx) => {
      const key = String(p.pmcid || p.pmid || p.id || `ref${idx + 1}`).replace(/[^A-Za-z0-9_-]/g, '');
      const lines = [
        `@article{${key},`,
        `  title = {${escapeBibtex(p.title)}},`,
      ];
      if (p.authors) lines.push(`  author = {${escapeBibtex(p.authors)}},`);
      if (p.journal) lines.push(`  journal = {${escapeBibtex(p.journal)}},`);
      if (p.pubYear) lines.push(`  year = {${escapeBibtex(p.pubYear)}},`);
      if (p.doi) lines.push(`  doi = {${escapeBibtex(p.doi)}},`);
      if (p.url) lines.push(`  url = {${escapeBibtex(p.url)}}`);
      lines.push('}');
      return lines.join('\n');
    })
    .join('\n\n');
}

function escapeCsvCell(value) {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(rows, columns) {
  if (!Array.isArray(columns) || columns.length === 0) return '';
  const header = columns.map(escapeCsvCell).join(',');
  const body = (Array.isArray(rows) ? rows : []).map((row) =>
    columns.map((col) => escapeCsvCell(row?.[col])).join(','),
  );
  return [header, ...body].join('\n');
}

async function fetchJson(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'SciLens/0.1.0 (+https://github.com/TheMoonlightLabs/scilens)' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return res.json();
}

function buildArxivUrl(query, { maxResults = 10 } = {}) {
  const q = ensureNonEmptyString(query, 'query');
  const size = clampInt(maxResults, 1, 50, 10);
  const params = new URLSearchParams({
    search_query: `all:${q}`,
    start: '0',
    max_results: String(size),
    sortBy: 'submittedDate',
    sortOrder: 'descending',
  });
  return `https://export.arxiv.org/api/query?${params.toString()}`;
}

function decodeXmlEntities(str) {
  return String(str ?? '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function extractTag(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? decodeXmlEntities(m[1]).replace(/\s+/g, ' ').trim() : '';
}

function parseArxivAtomXml(xml, queryUrl = '') {
  const text = String(xml ?? '');
  const totalMatch = text.match(/<opensearch:totalResults>(\d+)<\/opensearch:totalResults>/i);
  const hitCount = totalMatch ? Number(totalMatch[1]) : 0;
  const entries = text.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
  const items = entries.map((entry) => {
    const idUrl = extractTag(entry, 'id');
    const arxivId = idUrl.replace(/^https?:\/\/arxiv\.org\/abs\//i, '');
    const title = extractTag(entry, 'title') || '(Untitled preprint)';
    const summary = extractTag(entry, 'summary');
    const published = extractTag(entry, 'published');
    const updated = extractTag(entry, 'updated');
    const authorMatches = [...entry.matchAll(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/gi)];
    const authors = authorMatches.map((m) => decodeXmlEntities(m[1]).trim()).filter(Boolean).join(', ');
    const catMatches = [...entry.matchAll(/<category[^>]*term="([^"]+)"/gi)];
    const categories = catMatches.map((m) => m[1]);
    return {
      arxivId,
      title,
      authors,
      summary: summary.slice(0, 400),
      published,
      updated,
      categories,
      url: arxivId ? `https://arxiv.org/abs/${arxivId}` : idUrl,
      pdfUrl: arxivId ? `https://arxiv.org/pdf/${arxivId}` : '',
    };
  });
  return { source: 'arxiv', queryUrl, hitCount: hitCount || items.length, items };
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRss2({ title, link, description, items }) {
  const rows = (Array.isArray(items) ? items : []).map((it) => {
    const pubDate = it.pubDate ? `\n      <pubDate>${escapeXml(it.pubDate)}</pubDate>` : '';
    return `    <item>
      <title>${escapeXml(it.title)}</title>
      <link>${escapeXml(it.url)}</link>
      <guid isPermaLink="true">${escapeXml(it.url)}</guid>
      <description>${escapeXml(it.description || '')}</description>${pubDate}
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(link)}</link>
    <description>${escapeXml(description)}</description>
${rows.join('\n')}
  </channel>
</rss>`;
}

async function fetchText(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const res = await fetch(url, {
    headers: { Accept: 'application/atom+xml, application/xml, text/xml', 'User-Agent': 'SciLens/0.2.0 (+https://github.com/TheMoonlightLabs/scilens)' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return res.text();
}

async function searchScience(query, { pageSize = 10, openAccessOnly = false, status = '', includeArxiv = true } = {}) {
  const epmcUrl = buildEuropePmcUrl(query, { pageSize, openAccessOnly });
  const ctUrl = buildClinicalTrialsUrl(query, { pageSize, status });
  const arxivUrl = includeArxiv ? buildArxivUrl(query, { maxResults: pageSize }) : null;
  const tasks = [fetchJson(epmcUrl), fetchJson(ctUrl)];
  if (arxivUrl) tasks.push(fetchText(arxivUrl));
  const [epmcJson, ctJson, arxivXml] = await Promise.all(tasks);
  return {
    query: ensureNonEmptyString(query, 'query'),
    fetchedAt: new Date().toISOString(),
    literature: parseEuropePmcResponse(epmcJson, epmcUrl),
    trials: parseClinicalTrialsResponse(ctJson, ctUrl),
    preprints: arxivUrl ? parseArxivAtomXml(arxivXml, arxivUrl) : null,
  };
}

async function fetchClimateSummary(params) {
  const url = buildClimateArchiveUrl(params);
  const json = await fetchJson(url);
  return {
    fetchedAt: new Date().toISOString(),
    ...parseClimateArchiveResponse(json, url),
  };
}

/**
 * SciLens Live Open-Science API & RSS 2.0 Worker (Cloudflare Workers, zero deps)
 * Endpoints:
 *   GET /             — Service metadata & endpoint guide
 *   GET /api/search   — Unified EuropePMC + ClinicalTrials.gov v2 + arXiv JSON (?q=...&limit=8&oa=1)
 *   GET /api/rss      — Live RSS 2.0 feed of EuropePMC + arXiv for any scientific topic (?q=...&limit=8)
 *   GET /api/climate  — Open-Meteo Historical Climate Archive summary (?lat=...&lon=...&start=...&end=...)
 */


const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=120',
      ...CORS_HEADERS,
    },
  });
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    try {
      if (path === '/' || path === '/health') {
        return jsonResponse({
          ok: true,
          service: 'scilens-api',
          version: '0.2.0',
          zero_black_box: true,
          sources: ['EuropePMC', 'ClinicalTrials.gov v2', 'arXiv', 'Open-Meteo Archive'],
          web_ui: 'https://themoonlightlabs.github.io/scilens/',
          repo: 'https://github.com/TheMoonlightLabs/scilens',
          endpoints: {
            search: '/api/search?q=CRISPR+OTOF&limit=5&oa=1',
            rss: '/api/rss?q=CRISPR+OTOF&limit=5',
            climate: '/api/climate?lat=52.52&lon=13.41&start=2025-01-01&end=2025-01-31',
          },
        });
      }

      if (path === '/api/search') {
        const q = (url.searchParams.get('q') || '').trim();
        if (!q || q.length > 200) {
          return jsonResponse({ ok: false, error: 'Query param q is required (1..200 chars)' }, 400);
        }
        const limit = Number.parseInt(url.searchParams.get('limit') || '6', 10);
        const oa = url.searchParams.get('oa') === '1' || url.searchParams.get('oa') === 'true';
        const status = url.searchParams.get('status') || '';
        const data = await searchScience(q, { pageSize: limit, openAccessOnly: oa, status, includeArxiv: true });
        return jsonResponse({ ok: true, ...data });
      }

      if (path === '/api/rss') {
        const q = (url.searchParams.get('q') || '').trim();
        if (!q || q.length > 200) {
          return jsonResponse({ ok: false, error: 'Query param q is required (1..200 chars)' }, 400);
        }
        const limit = Number.parseInt(url.searchParams.get('limit') || '6', 10);
        const data = await searchScience(q, { pageSize: limit, openAccessOnly: false, includeArxiv: true });
        const rssItems = [
          ...data.literature.items.map((p) => ({
            title: `[EuropePMC] ${p.title}`,
            url: p.url,
            description: `${p.authors} (${p.journal}, ${p.pubYear}) — OA=${p.isOpenAccess ? 'Y' : 'N'}, cites=${p.citedByCount}`,
          })),
          ...(data.preprints?.items || []).map((a) => ({
            title: `[arXiv] ${a.title}`,
            url: a.url,
            description: `${a.authors} — ${a.summary}`,
            pubDate: a.published ? new Date(a.published).toUTCString() : '',
          })),
        ];
        const xml = toRss2({
          title: `SciLens Open-Science Feed: ${q}`,
          link: `https://themoonlightlabs.github.io/scilens/?q=${encodeURIComponent(q)}`,
          description: `Zero-black-box live EuropePMC + arXiv feed for "${q}"`,
          items: rssItems,
        });
        return new Response(xml, {
          status: 200,
          headers: {
            'Content-Type': 'application/rss+xml; charset=utf-8',
            'Cache-Control': 'public, max-age=300',
            ...CORS_HEADERS,
          },
        });
      }

      if (path === '/api/climate') {
        const data = await fetchClimateSummary({
          latitude: url.searchParams.get('lat'),
          longitude: url.searchParams.get('lon'),
          startDate: url.searchParams.get('start'),
          endDate: url.searchParams.get('end'),
        });
        return jsonResponse({ ok: true, ...data });
      }

      return jsonResponse({ ok: false, error: 'Not found' }, 404);
    } catch (err) {
      return jsonResponse({ ok: false, error: err?.message || 'Upstream error' }, 400);
    }
  },
};
