import { Sprout } from "lucide-react";

export default function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const text = size === "lg" ? "text-2xl" : "text-xl";
  return (
    <span className="flex items-center gap-2">
      <span className={`flex ${box} items-center justify-center rounded-xl bg-brand text-on-brand`}>
        <Sprout className="h-5 w-5" aria-hidden />
      </span>
      <span className={`${text} font-extrabold tracking-tight text-ink`}>
        Fasal<span className="text-leaf">Niti</span>
      </span>
    </span>
  );
}
