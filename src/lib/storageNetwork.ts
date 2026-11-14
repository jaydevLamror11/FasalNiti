import type { Crop } from "./data";

/**
 * EXAMPLE warehouses to show how "Find storage" works. When FasalNiti goes live these come
 * from the partner-warehouse database, with live free space.
 */
export type Facility = "registered" | "insured" | "cctv" | "fumigation" | "loan";

export interface Warehouse {
  id: string;
  name: string;
  district: string;
  state: string;
  crops: Crop[];
  freeQuintals: number;
  rentPerQtlMonth: number;
  facilities: Facility[];
}

export const WAREHOUSES: Warehouse[] = [
  { id: "wh-sonipat", name: "Sonipat Agri Warehouse", district: "Sonipat", state: "Haryana", crops: ["wheat", "paddy", "mustard", "bajra"], freeQuintals: 4200, rentPerQtlMonth: 9, facilities: ["registered", "insured", "cctv", "fumigation", "loan"] },
  { id: "wh-karnal", name: "Karnal Grain Store", district: "Karnal", state: "Haryana", crops: ["wheat", "paddy"], freeQuintals: 1800, rentPerQtlMonth: 8, facilities: ["registered", "insured", "fumigation", "loan"] },
  { id: "wh-khanna", name: "Khanna Cold & Dry Storage", district: "Ludhiana", state: "Punjab", crops: ["wheat", "paddy", "maize"], freeQuintals: 6500, rentPerQtlMonth: 10, facilities: ["registered", "insured", "cctv", "fumigation", "loan"] },
  { id: "wh-kota", name: "Kota Mandi Warehouse", district: "Kota", state: "Rajasthan", crops: ["wheat", "mustard", "chana"], freeQuintals: 2600, rentPerQtlMonth: 7, facilities: ["insured", "fumigation"] },
  { id: "wh-indore", name: "Indore Village Storage", district: "Indore", state: "Madhya Pradesh", crops: ["wheat", "chana", "maize"], freeQuintals: 3100, rentPerQtlMonth: 8, facilities: ["registered", "insured", "cctv", "loan"] },
  { id: "wh-latur", name: "Latur Pulses Godown", district: "Latur", state: "Maharashtra", crops: ["chana"], freeQuintals: 900, rentPerQtlMonth: 9, facilities: ["insured", "fumigation"] },
  { id: "wh-bardhaman", name: "Bardhaman Paddy Store", district: "Purba Bardhaman", state: "West Bengal", crops: ["paddy", "mustard"], freeQuintals: 5000, rentPerQtlMonth: 7, facilities: ["registered", "insured", "fumigation", "loan"] },
  { id: "wh-davangere", name: "Davangere Maize Warehouse", district: "Davangere", state: "Karnataka", crops: ["maize", "paddy"], freeQuintals: 3800, rentPerQtlMonth: 8, facilities: ["registered", "insured", "cctv", "loan"] },
  { id: "wh-nizamabad", name: "Nizamabad Agri Godown", district: "Nizamabad", state: "Telangana", crops: ["maize", "paddy"], freeQuintals: 2200, rentPerQtlMonth: 8, facilities: ["insured", "cctv", "fumigation"] },
  { id: "wh-guntur", name: "Guntur Cotton & Grain Yard", district: "Guntur", state: "Andhra Pradesh", crops: ["cotton", "paddy", "maize"], freeQuintals: 4600, rentPerQtlMonth: 11, facilities: ["registered", "insured", "cctv", "fumigation", "loan"] },
  { id: "wh-erode", name: "Erode Farmers Storage", district: "Erode", state: "Tamil Nadu", crops: ["maize", "cotton"], freeQuintals: 1500, rentPerQtlMonth: 9, facilities: ["insured", "fumigation"] },
];

export const FACILITIES: Facility[] = ["registered", "insured", "cctv", "fumigation", "loan"];

export const WAREHOUSE_STATES = Array.from(new Set(WAREHOUSES.map((w) => w.state))).sort();
