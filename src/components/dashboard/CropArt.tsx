import React from "react";
import type { Vehicle } from "@/lib/mandiCompare";

/** Crops on the dashboard's quick tiles: core crops + common vegetables (AGMARKNET names). */
export const DASH_CROPS = ["wheat", "paddy", "mustard", "cotton", "agm:Onion", "agm:Potato", "agm:Tomato"] as const;

/** Ear/fruit colour per crop, also used to tint the 3D field. */
export const CROP_COLOR: Record<string, string> = {
  wheat: "#d9a441",
  paddy: "#c9b25a",
  mustard: "#f2c511",
  cotton: "#f4f1ea",
  bajra: "#9a8650",
  maize: "#e8b634",
  chana: "#a39050",
  "agm:Onion": "#b5536b",
  "agm:Potato": "#b08655",
  "agm:Tomato": "#d2452f",
};

const Wheat = () => (
  <>
    <path d="M32 60V22" stroke="#8a7a2e" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M32 44c-7-2-11-7-12-13 6 1 10 5 12 9" fill="#7f9a3a" />
    {[0, 1, 2, 3, 4].map((i) => (
      <g key={i}>
        <ellipse cx="27.5" cy={14 + i * 6} rx="4" ry="6.5" transform={`rotate(-28 27.5 ${14 + i * 6})`} fill="#d9a441" />
        <ellipse cx="36.5" cy={14 + i * 6} rx="4" ry="6.5" transform={`rotate(28 36.5 ${14 + i * 6})`} fill="#c08a2a" />
      </g>
    ))}
    <ellipse cx="32" cy="9" rx="3.5" ry="6" fill="#e7b955" />
    <path d="M32 4V-2M28 6l-3-6M36 6l3-6" stroke="#c9a04a" strokeWidth="1.2" strokeLinecap="round" />
  </>
);

const Paddy = () => (
  <>
    <path d="M24 60c2-18 6-30 16-44" stroke="#5f8f3a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <path d="M20 60c4-12 2-24-8-34 10 4 14 14 13 34" fill="#6fa047" />
    <path d="M44 60c-2-12 2-22 12-28-8 8-9 16-8 28" fill="#4f7f32" />
    <path d="M40 16c6 4 9 12 8 22" stroke="#a08a3a" strokeWidth="1.5" fill="none" />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <ellipse key={i} cx={42 + i * 1.2} cy={18 + i * 3.6} rx="2.2" ry="3.4" transform={`rotate(${20 - i * 6} ${42 + i * 1.2} ${18 + i * 3.6})`} fill={i % 2 ? "#c9b25a" : "#dcc56a"} />
    ))}
  </>
);

const Mustard = () => (
  <>
    <path d="M32 62V24M32 40l-10-8M32 34l9-9" stroke="#5f8f3a" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M32 52c-8 0-14-4-16-10 7-1 13 2 16 6" fill="#6fa047" />
    {[
      [32, 18],
      [21, 29],
      [42, 22],
      [26, 12],
      [38, 11],
    ].map(([x, y], i) => (
      <g key={i}>
        {[0, 90, 180, 270].map((r) => (
          <ellipse key={r} cx={x} cy={y - 3.5} rx="2.6" ry="3.6" transform={`rotate(${r + 45} ${x} ${y})`} fill={i % 2 ? "#f2c511" : "#f7d84a"} />
        ))}
        <circle cx={x} cy={y} r="1.8" fill="#c99a06" />
      </g>
    ))}
  </>
);

const Cotton = () => (
  <>
    <path d="M32 62V38" stroke="#6b4f2a" strokeWidth="3" strokeLinecap="round" />
    <path d="M18 40l14 4 14-4-6 8H24z" fill="#7a5a32" />
    <circle cx="24" cy="30" r="9" fill="#f4f1ea" />
    <circle cx="40" cy="30" r="9" fill="#ebe6da" />
    <circle cx="32" cy="22" r="10" fill="#fbfaf6" />
    <circle cx="32" cy="34" r="8" fill="#f1ede3" />
    <path d="M27 19c2-2 5-2 7 0" stroke="#d8d1c0" strokeWidth="1.2" fill="none" />
  </>
);

const Onion = () => (
  <>
    <path d="M30 22c-2-8-1-14 2-20M34 22c2-7 5-12 9-15" stroke="#4f8a32" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    <path d="M32 20c12 6 18 16 16 26-2 9-9 14-16 14s-14-5-16-14c-2-10 4-20 16-26z" fill="#b5536b" />
    <path d="M32 20c6 8 8 20 5 40M32 20c-6 8-8 20-5 40" stroke="#8f3a52" strokeWidth="1.3" fill="none" />
    <ellipse cx="24" cy="38" rx="3" ry="7" fill="#d98aa0" opacity=".6" />
    <path d="M28 60c1 2 7 2 8 0" stroke="#e9d9b8" strokeWidth="2" strokeLinecap="round" />
  </>
);

const Potato = () => (
  <>
    <path d="M12 36c0-12 10-20 22-19 12 0 20 8 19 18-1 12-11 19-23 18-11 0-18-7-18-17z" fill="#b08655" />
    <path d="M16 34c2-9 10-14 18-14" stroke="#cfa877" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".7" />
    {[
      [24, 30],
      [38, 27],
      [42, 41],
      [28, 44],
      [33, 36],
    ].map(([x, y], i) => (
      <ellipse key={i} cx={x} cy={y} rx="1.6" ry="1.1" fill="#7a5530" />
    ))}
  </>
);

const Tomato = () => (
  <>
    <circle cx="32" cy="38" r="20" fill="#d2452f" />
    <path d="M32 18c-9 0-16 6-18 14" stroke="#b5321f" strokeWidth="2" fill="none" opacity=".5" />
    <ellipse cx="24" cy="30" rx="4" ry="6" fill="#f08a6e" opacity=".7" transform="rotate(30 24 30)" />
    <path d="M32 20l-8-4 6 6-9 2 10 1-3 6 4-5 4 5-3-6 10-1-9-2 6-6z" fill="#3f7a2a" />
    <path d="M32 20v-8" stroke="#3f7a2a" strokeWidth="2.5" strokeLinecap="round" />
  </>
);

const ART: Record<string, () => React.ReactElement> = {
  wheat: Wheat,
  paddy: Paddy,
  mustard: Mustard,
  cotton: Cotton,
  "agm:Onion": Onion,
  "agm:Potato": Potato,
  "agm:Tomato": Tomato,
};

/** Multi-tone crop illustration; crops without art get the wheat ear. */
export function CropArt({ crop, className = "h-12 w-12" }: { crop: string; className?: string }) {
  const Art = ART[crop] ?? Wheat;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden overflow="visible">
      <Art />
    </svg>
  );
}

/** Tractor-trolley, tempo and truck in the same style. */
export function VehicleArt({ vehicle, className = "h-10 w-14" }: { vehicle: Vehicle; className?: string }) {
  return (
    <svg viewBox="0 0 84 48" className={className} aria-hidden>
      {vehicle === "tractor" && (
        <>
          <rect x="44" y="14" width="36" height="18" rx="2" fill="#d98a1c" />
          <path d="M46 14l4-6h26l4 6" fill="#e9b45a" />
          <rect x="4" y="18" width="24" height="14" rx="3" fill="#1f5e3b" />
          <rect x="14" y="8" width="12" height="12" rx="2" fill="#2f7a4f" />
          <rect x="16" y="10" width="8" height="7" fill="#cde7d6" />
          <path d="M28 26h16" stroke="#57534e" strokeWidth="2.5" />
          <circle cx="12" cy="36" r="9" fill="#1c1917" />
          <circle cx="12" cy="36" r="4" fill="#d98a1c" />
          <circle cx="26" cy="38" r="5" fill="#1c1917" />
          <circle cx="62" cy="38" r="6" fill="#1c1917" />
          <circle cx="62" cy="38" r="2.5" fill="#a8a29e" />
        </>
      )}
      {vehicle === "tempo" && (
        <>
          <rect x="30" y="10" width="44" height="22" rx="2" fill="#2f7a4f" />
          <path d="M8 32V20c0-6 4-10 10-10h12v22z" fill="#d98a1c" />
          <path d="M12 20c0-4 2-6 6-6h8v8H12z" fill="#fde6bf" />
          <rect x="6" y="30" width="70" height="4" fill="#57534e" />
          <circle cx="20" cy="37" r="6" fill="#1c1917" />
          <circle cx="20" cy="37" r="2.5" fill="#a8a29e" />
          <circle cx="62" cy="37" r="6" fill="#1c1917" />
          <circle cx="62" cy="37" r="2.5" fill="#a8a29e" />
        </>
      )}
      {vehicle === "truck" && (
        <>
          <rect x="26" y="4" width="54" height="28" rx="2" fill="#c2410c" />
          <path d="M30 8h46M30 14h46M30 20h46" stroke="#e07a45" strokeWidth="1.5" />
          <path d="M4 32V18c0-5 3-8 8-8h12v22z" fill="#1f5e3b" />
          <path d="M8 19c0-3 2-5 5-5h7v7H8z" fill="#cde7d6" />
          <rect x="2" y="30" width="78" height="4" fill="#57534e" />
          <circle cx="16" cy="38" r="6" fill="#1c1917" />
          <circle cx="16" cy="38" r="2.5" fill="#a8a29e" />
          <circle cx="56" cy="38" r="6" fill="#1c1917" />
          <circle cx="70" cy="38" r="6" fill="#1c1917" />
        </>
      )}
    </svg>
  );
}
