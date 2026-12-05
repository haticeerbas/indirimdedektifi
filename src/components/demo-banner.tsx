import { isDemoMode } from "@/lib/env";

export function DemoBanner() {
  if (!isDemoMode) return null;
  return (
    <div className="bg-ink text-white text-sm">
      <p className="mx-auto max-w-6xl px-5 py-2">
        <strong className="font-semibold">Demo modu.</strong> Ürünler ve fiyatlar sistemi göstermek için üretilmiş örnek verilerdir; gerçek
        mağaza fiyatları değildir. Gerçek veri için Supabase bağlantısını kurun (README).
      </p>
    </div>
  );
}
