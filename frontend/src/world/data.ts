export type WebsiteState =
  | "NO_WEBSITE_LISTED"
  | "WEBSITE_FOUND"
  | "POSSIBLE_WEBSITE"
  | "WEBSITE_INACCESSIBLE"
  | "UNKNOWN";

export type LeadStage = "new" | "contacted" | "interested" | "follow_up" | "converted";

export interface SampleLead {
  id: string;
  name: string;
  category: string;
  city: string;
  lat: number;
  lng: number;
  phone: string;
  websiteState: WebsiteState;
  score: number;
  stage: LeadStage;
  reasons: string[];
  checkedAt: string;
  summary: string;
}

export const WEBSITE_STATES: Array<{
  value: WebsiteState;
  label: string;
  description: string;
}> = [
  {
    value: "NO_WEBSITE_LISTED",
    label: "NO WEBSITE LISTED",
    description: "No site in the source record. Not proof that none exists — run a check.",
  },
  {
    value: "WEBSITE_FOUND",
    label: "WEBSITE FOUND",
    description: "A reachable site answered the check. The lead is probably not a fit.",
  },
  {
    value: "POSSIBLE_WEBSITE",
    label: "POSSIBLE WEBSITE",
    description: "A social page or directory listing, not an owned site. Qualify before you pitch.",
  },
  {
    value: "WEBSITE_INACCESSIBLE",
    label: "WEBSITE INACCESSIBLE",
    description: "The link exists but did not answer. Retry, or treat with caution.",
  },
  {
    value: "UNKNOWN",
    label: "UNKNOWN",
    description: "Not checked yet, or the check was inconclusive.",
  },
];

export const SAMPLE_LEADS: SampleLead[] = [
  {
    id: "eixample",
    name: "Clínica Dental Eixample",
    category: "Dental clinic",
    city: "Barcelona, ES",
    lat: 41.39,
    lng: 2.16,
    phone: "+34 93 412 88 10",
    websiteState: "NO_WEBSITE_LISTED",
    score: 82,
    stage: "new",
    reasons: ["Phone present", "Category fit", "No site listed", "Complete address"],
    checkedAt: "2 min ago",
    summary: "A full address, a reachable phone, and no site in the source record.",
  },
  {
    id: "forn",
    name: "Forn de Pa Sant Antoni",
    category: "Bakery",
    city: "Barcelona, ES",
    lat: 41.38,
    lng: 2.16,
    phone: "+34 93 441 02 77",
    websiteState: "NO_WEBSITE_LISTED",
    score: 74,
    stage: "contacted",
    reasons: ["Phone present", "Neighbourhood anchor", "No site listed"],
    checkedAt: "8 min ago",
    summary: "A long-standing bakery with a phone number and no owned storefront.",
  },
  {
    id: "lumen",
    name: "Lumen Studio",
    category: "Photography",
    city: "Lisbon, PT",
    lat: 38.72,
    lng: -9.14,
    phone: "+351 21 887 33 40",
    websiteState: "POSSIBLE_WEBSITE",
    score: 68,
    stage: "interested",
    reasons: ["Phone present", "Social page only", "Category fit"],
    checkedAt: "14 min ago",
    summary: "A social page exists, but no owned domain answered the check.",
  },
  {
    id: "atlas",
    name: "Atlas Auto Repair",
    category: "Auto repair",
    city: "Lagos, NG",
    lat: 6.52,
    lng: 3.38,
    phone: "+234 802 445 1180",
    websiteState: "WEBSITE_INACCESSIBLE",
    score: 61,
    stage: "follow_up",
    reasons: ["Phone present", "Link did not answer", "Retry scheduled"],
    checkedAt: "21 min ago",
    summary: "A listed link timed out on the last check; the phone still works.",
  },
  {
    id: "norte",
    name: "Café Norte",
    category: "Café",
    city: "Mexico City, MX",
    lat: 19.43,
    lng: -99.13,
    phone: "+52 55 5207 4419",
    websiteState: "WEBSITE_FOUND",
    score: 44,
    stage: "converted",
    reasons: ["Site reachable", "Category fit", "Already online"],
    checkedAt: "26 min ago",
    summary: "Already has a reachable site, so the website opportunity is closed.",
  },
  {
    id: "harbor",
    name: "Harbor Tailors",
    category: "Tailor",
    city: "Mumbai, IN",
    lat: 19.07,
    lng: 72.88,
    phone: "+91 22 2287 5510",
    websiteState: "UNKNOWN",
    score: 52,
    stage: "new",
    reasons: ["Phone present", "Not checked yet", "Category fit"],
    checkedAt: "not checked",
    summary: "Imported from open map data and waiting for its first website check.",
  },
];

export const CITY_PINS: Array<{ name: string; lat: number; lng: number }> = [
  { name: "Barcelona", lat: 41.39, lng: 2.17 },
  { name: "Madrid", lat: 40.42, lng: -3.7 },
  { name: "Lisbon", lat: 38.72, lng: -9.14 },
  { name: "London", lat: 51.51, lng: -0.13 },
  { name: "Berlin", lat: 52.52, lng: 13.4 },
  { name: "Paris", lat: 48.86, lng: 2.35 },
  { name: "Rome", lat: 41.9, lng: 12.5 },
  { name: "Amsterdam", lat: 52.37, lng: 4.9 },
  { name: "Dublin", lat: 53.35, lng: -6.26 },
  { name: "Vienna", lat: 48.21, lng: 16.37 },
  { name: "Warsaw", lat: 52.23, lng: 21.01 },
  { name: "Athens", lat: 37.98, lng: 23.73 },
  { name: "Istanbul", lat: 41.01, lng: 28.98 },
  { name: "Moscow", lat: 55.76, lng: 37.62 },
  { name: "Cairo", lat: 30.04, lng: 31.24 },
  { name: "Lagos", lat: 6.52, lng: 3.38 },
  { name: "Nairobi", lat: -1.29, lng: 36.82 },
  { name: "Cape Town", lat: -33.92, lng: 18.42 },
  { name: "Accra", lat: 5.6, lng: -0.19 },
  { name: "Casablanca", lat: 33.57, lng: -7.59 },
  { name: "New York", lat: 40.71, lng: -74.01 },
  { name: "Los Angeles", lat: 34.05, lng: -118.24 },
  { name: "Chicago", lat: 41.88, lng: -87.63 },
  { name: "Toronto", lat: 43.65, lng: -79.38 },
  { name: "Mexico City", lat: 19.43, lng: -99.13 },
  { name: "São Paulo", lat: -23.55, lng: -46.63 },
  { name: "Buenos Aires", lat: -34.6, lng: -58.38 },
  { name: "Bogotá", lat: 4.71, lng: -74.07 },
  { name: "Lima", lat: -12.05, lng: -77.04 },
  { name: "Santiago", lat: -33.45, lng: -70.67 },
  { name: "Mumbai", lat: 19.07, lng: 72.88 },
  { name: "Delhi", lat: 28.61, lng: 77.21 },
  { name: "Bangalore", lat: 12.97, lng: 77.59 },
  { name: "Dubai", lat: 25.2, lng: 55.27 },
  { name: "Singapore", lat: 1.35, lng: 103.82 },
  { name: "Bangkok", lat: 13.76, lng: 100.5 },
  { name: "Jakarta", lat: -6.21, lng: 106.85 },
  { name: "Tokyo", lat: 35.68, lng: 139.69 },
  { name: "Seoul", lat: 37.57, lng: 126.98 },
  { name: "Shanghai", lat: 31.23, lng: 121.47 },
  { name: "Hong Kong", lat: 22.32, lng: 114.17 },
  { name: "Sydney", lat: -33.87, lng: 151.21 },
  { name: "Melbourne", lat: -37.81, lng: 144.96 },
  { name: "Auckland", lat: -36.85, lng: 174.76 },
];

export function primaryCta(user: unknown | null): { href: string; label: string } {
  return user
    ? { href: "/dashboard", label: "Open dashboard" }
    : { href: "/signup", label: "Start free" };
}
