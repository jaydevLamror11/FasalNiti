/**
 * LOCAL DEVELOPMENT ONLY — example AGMARKNET records in the exact data.gov.in record schema
 * (state, district, market, commodity, variety, grade, arrival_date "DD/MM/YYYY", min/max/modal price),
 * so the UI can be reviewed before a DATA_GOV_IN_API_KEY is set. Used only by the `next dev` route when
 * MANDI_DEMO=1 and no key is configured; responses are flagged `demo: true` and the app labels them as
 * example prices. Never bundled into the static production site.
 */

interface Spec {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  modal: number; // today's typical modal ₹/quintal
}

/** Per-commodity daily drift (₹/quintal per day) so the 7-day trend has a direction. */
const DRIFT: Record<string, number> = {
  Wheat: 5,
  "Paddy(Common)": 0,
  Mustard: 9,
  Cotton: -6,
  Onion: -28,
  Potato: -7,
  Tomato: 22,
  "Bajra(Pearl Millet/Cumbu)": 3,
  Maize: -2,
  "Bengal Gram(Gram)(Whole)": 6,
};

const S = (state: string, district: string, market: string, commodity: string, variety: string, modal: number): Spec => ({
  state,
  district,
  market,
  commodity,
  variety,
  modal,
});

const H = "Haryana";
const D = "NCT of Delhi";
const P = "Punjab";
const UP = "Uttar Pradesh";
const MP = "Madhya Pradesh";
const RJ = "Rajasthan";

const SPECS: Spec[] = [
  // Wheat
  S(H, "Sonipat", "Sonipat APMC", "Wheat", "Dara", 2640),
  S(H, "Sonipat", "Ganaur APMC", "Wheat", "Dara", 2615),
  S(H, "Sonipat", "Gohana APMC", "Wheat", "Other", 2598),
  S(H, "Panipat", "Panipat APMC", "Wheat", "Dara", 2655),
  S(H, "Panipat", "Samalkha APMC", "Wheat", "Dara", 2630),
  S(H, "Karnal", "Karnal APMC", "Wheat", "Dara", 2690),
  S(H, "Kurukshetra", "Thanesar APMC", "Wheat", "Dara", 2672),
  S(H, "Kaithal", "Kaithal APMC", "Wheat", "Other", 2660),
  S(H, "Jind", "Jind APMC", "Wheat", "Dara", 2605),
  S(D, "Delhi", "Narela APMC", "Wheat", "Dara", 2720),
  S(P, "Ludhiana", "Khanna APMC", "Wheat", "Dara", 2668),
  S(P, "Patiala", "Rajpura APMC", "Wheat", "Other", 2650),
  S(UP, "Meerut", "Meerut APMC", "Wheat", "Dara", 2585),
  S(UP, "Muzaffarnagar", "Muzaffarnagar APMC", "Wheat", "Other", 2570),
  S(MP, "Indore", "Indore APMC", "Wheat", "Sharbati", 3180),
  S(MP, "Ujjain", "Ujjain APMC", "Wheat", "Lokwan", 2740),
  S(RJ, "Kota", "Kota APMC", "Wheat", "Other", 2690),
  // Paddy
  S(H, "Karnal", "Karnal APMC", "Paddy(Common)", "Common", 2450),
  S(H, "Kaithal", "Kaithal APMC", "Paddy(Common)", "Common", 2420),
  S(H, "Kurukshetra", "Thanesar APMC", "Paddy(Common)", "Common", 2435),
  S(H, "Panipat", "Panipat APMC", "Paddy(Common)", "Common", 2395),
  S(H, "Sonipat", "Sonipat APMC", "Paddy(Common)", "Common", 2380),
  S(H, "Jind", "Jind APMC", "Paddy(Common)", "Other", 2370),
  S(P, "Ludhiana", "Khanna APMC", "Paddy(Common)", "Common", 2445),
  S(P, "Patiala", "Rajpura APMC", "Paddy(Common)", "Common", 2430),
  S(UP, "Muzaffarnagar", "Muzaffarnagar APMC", "Paddy(Common)", "Other", 2310),
  // Mustard
  S(H, "Rewari", "Rewari APMC", "Mustard", "Mustard", 6480),
  S(H, "Mahendragarh", "Narnaul APMC", "Mustard", "Mustard", 6455),
  S(H, "Bhiwani", "Bhiwani APMC", "Mustard", "Sarson(Black)", 6420),
  S(H, "Hisar", "Hisar APMC", "Mustard", "Mustard", 6390),
  S(H, "Sirsa", "Sirsa APMC", "Mustard", "Mustard", 6360),
  S(H, "Sonipat", "Sonipat APMC", "Mustard", "Sarson(Black)", 6330),
  S(RJ, "Alwar", "Alwar APMC", "Mustard", "Mustard", 6520),
  S(RJ, "Bharatpur", "Bharatpur APMC", "Mustard", "Mustard", 6540),
  S(MP, "Morena", "Morena APMC", "Mustard", "Mustard", 6410),
  // Cotton
  S(H, "Sirsa", "Sirsa APMC", "Cotton", "Narma", 7390),
  S(H, "Fatehabad", "Fatehabad APMC", "Cotton", "Narma", 7345),
  S(H, "Hisar", "Adampur APMC", "Cotton", "American", 7310),
  S(H, "Jind", "Uchana APMC", "Cotton", "Desi", 7280),
  S(H, "Bhiwani", "Bhiwani APMC", "Cotton", "Desi", 7250),
  S(P, "Bathinda", "Bathinda APMC", "Cotton", "Narma", 7420),
  S(P, "Mansa", "Mansa APMC", "Cotton", "Narma", 7365),
  S("Gujarat", "Rajkot", "Rajkot APMC", "Cotton", "Shankar-6", 7520),
  // Onion
  S(H, "Sonipat", "Sonipat APMC", "Onion", "Red", 2350),
  S(H, "Panipat", "Panipat APMC", "Onion", "Red", 2420),
  S(H, "Karnal", "Karnal APMC", "Onion", "Local", 2480),
  S(H, "Kurukshetra", "Thanesar APMC", "Onion", "Red", 2450),
  S(H, "Gurgaon", "Gurgaon APMC", "Onion", "Red", 2520),
  S(D, "Delhi", "Azadpur APMC", "Onion", "Red", 2560),
  S("Maharashtra", "Nashik", "Lasalgaon APMC", "Onion", "Red", 2080),
  S("Maharashtra", "Nashik", "Pimpalgaon APMC", "Onion", "Red", 2120),
  S(MP, "Indore", "Indore APMC", "Onion", "Local", 1950),
  // Potato
  S(H, "Sonipat", "Sonipat APMC", "Potato", "Local", 1180),
  S(H, "Panipat", "Panipat APMC", "Potato", "Desi", 1150),
  S(H, "Karnal", "Karnal APMC", "Potato", "Local", 1120),
  S(H, "Kurukshetra", "Thanesar APMC", "Potato", "Local", 1090),
  S(H, "Gurgaon", "Gurgaon APMC", "Potato", "Local", 1240),
  S(D, "Delhi", "Azadpur APMC", "Potato", "Desi", 1260),
  S(UP, "Agra", "Agra APMC", "Potato", "Local", 980),
  S(UP, "Farrukhabad", "Farrukhabad APMC", "Potato", "Local", 940),
  S(P, "Jalandhar", "Jalandhar APMC", "Potato", "Local", 1020),
  // Tomato
  S(H, "Sonipat", "Sonipat APMC", "Tomato", "Local", 1420),
  S(H, "Panipat", "Panipat APMC", "Tomato", "Hybrid", 1380),
  S(H, "Karnal", "Karnal APMC", "Tomato", "Local", 1350),
  S(H, "Gurgaon", "Gurgaon APMC", "Tomato", "Hybrid", 1520),
  S(D, "Delhi", "Azadpur APMC", "Tomato", "Hybrid", 1610),
  S(MP, "Indore", "Indore APMC", "Tomato", "Local", 1180),
  S("Maharashtra", "Nashik", "Nashik APMC", "Tomato", "Hybrid", 1240),
  // A few more crops so "More crops" has a real list
  S(H, "Rewari", "Rewari APMC", "Bajra(Pearl Millet/Cumbu)", "Other", 2380),
  S(H, "Bhiwani", "Bhiwani APMC", "Bajra(Pearl Millet/Cumbu)", "Other", 2350),
  S(RJ, "Alwar", "Alwar APMC", "Bajra(Pearl Millet/Cumbu)", "Other", 2410),
  S(P, "Hoshiarpur", "Hoshiarpur APMC", "Maize", "Yellow", 2180),
  S(H, "Karnal", "Karnal APMC", "Maize", "Yellow", 2140),
  S(RJ, "Bikaner", "Bikaner APMC", "Bengal Gram(Gram)(Whole)", "Desi", 5820),
  S(MP, "Indore", "Indore APMC", "Bengal Gram(Gram)(Whole)", "Desi", 5760),
];

/** Deterministic 0..1 value from a string (stable screenshots, no Math.random). */
function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

const round5 = (n: number) => Math.round(n / 5) * 5;

function ddmmyyyy(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** Example records for the last 7 India dates up to `today` (YYYY-MM-DD). */
export function demoAgmarknetRecords(today: string): Record<string, string>[] {
  const records: Record<string, string>[] = [];
  const base = Date.parse(`${today}T00:00:00Z`);
  for (let back = 6; back >= 0; back--) {
    const iso = new Date(base - back * 86_400_000).toISOString().slice(0, 10);
    for (const s of SPECS) {
      const id = `${s.market}|${s.commodity}|${iso}`;
      // Not every mandi reports every day (today: ~90%, earlier days: ~80%).
      if (hash01(`${id}|reports`) > (back === 0 ? 0.9 : 0.8)) continue;
      const jitter = (hash01(`${id}|price`) - 0.5) * s.modal * 0.012;
      const modal = round5(s.modal - (DRIFT[s.commodity] ?? 0) * back + jitter);
      const min = round5(modal * (0.93 + hash01(`${id}|min`) * 0.04));
      const max = round5(modal * (1.03 + hash01(`${id}|max`) * 0.04));
      records.push({
        state: s.state,
        district: s.district,
        market: s.market,
        commodity: s.commodity,
        variety: s.variety,
        grade: "FAQ",
        arrival_date: ddmmyyyy(iso),
        min_price: String(min),
        max_price: String(max),
        modal_price: String(modal),
      });
    }
  }
  return records;
}
