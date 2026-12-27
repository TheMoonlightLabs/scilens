/**
 * SciLens Live Open-Science API & RSS 2.0 Worker (Cloudflare Workers, zero deps)
 * Endpoints:
 *   GET /             — Service metadata & endpoint guide
 *   GET /api/search   — Unified EuropePMC + ClinicalTrials.gov v2 + arXiv JSON (?q=...&limit=8&oa=1)
 *   GET /api/rss      — Live RSS 2.0 feed of EuropePMC + arXiv for any scientific topic (?q=...&limit=8)
 *   GET /api/climate  — Open-Meteo Historical Climate Archive summary (?lat=...&lon=...&start=...&end=...)
 */

import { searchScience, fetchClimateSummary, toRss2 } from './src/scilens.mjs';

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
