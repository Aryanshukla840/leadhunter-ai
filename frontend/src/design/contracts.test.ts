import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(ROOT, p), "utf8");

const CONTRACTS: Array<{ file: string; must: string[] }> = [
  {
    file: "app/(app)/discover/page.tsx",
    must: [
      'mode:', 'provider:', 'country_code:', 'state:', 'city:',
      'cities:', 'category:', 'keyword:', 'radius_km:',
      'results_per_page:', 'verify_websites:', 'limit_cities:',
      'website_filter:', 'phone_required:', 'business_status:',
      'min_rating:', 'min_reviews:', 'google_places_acknowledged:',
      '/geo/resolve', '/saved-searches', 'maxLength={160}',
      '"overpass"', '"google_places"', '"multi_city"',
    ],
  },
  {
    file: "app/(app)/leads/page.tsx",
    must: [
      'website_status', 'min_score', 'country_code', 'category_key',
      'page_size: 25', 'page_size: 200', 'lead_ids',
      '/leads/bulk', '/export/leads', 'FormData', 'append("file"',
      'accept=".csv,.xlsx,.xls"',
    ],
  },
  {
    file: "app/(app)/leads/[id]/page.tsx",
    must: [
      'key: "overview"', 'key: "ai"', 'key: "outreach"',
      'key: "activity"', 'key: "website"', 'second_stage=true',
    ],
  },
  {
    file: "app/(app)/searches/[id]/page.tsx",
    must: [
      'refreshInterval', '2500', 'page_size: 25', 'lead_ids',
      'setPage(1)', '350',
    ],
  },
  {
    file: "app/(app)/map/page.tsx",
    must: ['has_coords', 'has_phone', 'page_size: 200', 'sort: "score_desc"'],
  },
  {
    file: "components/leads/LeadTable.tsx",
    must: ['export function LeadAvatar', 'new Set(selected)', 'overflow-x-auto'],
  },
  {
    file: "components/map/LeadMap.tsx",
    must: ['markerClusterGroup', 'maxClusterRadius: 48', 'escapeHtml', 'fitBounds'],
  },
  {
    file: "components/charts/Charts.tsx",
    must: ['export const CHART_COLORS', 'ResponsiveContainer'],
  },
  {
    file: "lib/utils.ts",
    must: [
      'NO_WEBSITE_LISTED', 'WEBSITE_FOUND', 'POSSIBLE_WEBSITE',
      'WEBSITE_INACCESSIBLE', 'UNKNOWN', 'not_interested', 'converted',
      'follow_up',
    ],
  },
];

describe("frozen functional contracts", () => {
  for (const { file, must } of CONTRACTS) {
    it(`preserves ${file}`, () => {
      const source = read(file);
      for (const token of must) {
        expect(source, `${file} lost ${token}`).toContain(token);
      }
    });
  }

  it("keeps the landing globe client boundary intact", () => {
    expect(read("components/map/LeadMapClient.tsx")).toContain("ssr: false");
  });
});
