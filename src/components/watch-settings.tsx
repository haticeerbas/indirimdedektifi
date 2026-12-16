"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface Props {
  productId: string;
  tracked: boolean;
  loggedIn: boolean;
  productUrl: string;
  targetPrice: number | null;
  notifyOnDrop: boolean;
  notifyOnFake: boolean;
  /** false: kullanıcı adıyla açılmış hesap; bildirimler e-postayla değil yalnızca panelde görünür. */
  emailAlerts?: boolean;
}

export function WatchSettings(p: Props) {
  const router = useRouter();
  const [target, setTarget] = useState(p.targetPrice ? String(p.targetPrice) : "");
  const [drop, setDrop] = useState(p.notifyOnDrop);
  const [fake, setFake] = useState(p.notifyOnFake);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!p.tracked) {
    return (
      <div className="space-y-3">
        <p className="text-ink-2">Fiyat düştüğünde ya da yanıltıcı indirim başladığında haber almak için ürünü takibe alın.</p>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            if (!p.loggedIn) return router.push(`/giris?ekle=${encodeURIComponent(p.productUrl)}`);
            setBusy(true);
            const res = await fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: p.productUrl }) });
            setBusy(false);
            if (res.ok) router.refresh();
            else setStatus((await res.json()).error ?? "Takibe alınamadı.");
          }}
          className="w-full h-11 rounded-xl bg-ink text-white font-semibold hover:bg-ink-2 disabled:opacity-50"
        >
          {busy ? "Takibe alınıyor…" : "Takibe al"}
        </button>
        {status ? <p className="text-sm text-fake">{status}</p> : null}
      </div>
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const t = target.trim() ? Number(target.replace(/\./g, "").replace(",", ".")) : null;
    if (t !== null && (!Number.isFinite(t) || t <= 0)) {
      setStatus("Hedef fiyatı sayı olarak yazın, örneğin 1250.");
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/watch/${p.productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetPrice: t, notifyOnDrop: drop, notifyOnFake: fake }),
    });
    setBusy(false);
    setStatus(res.ok ? "Bildirim ayarları kaydedildi." : "Kaydedilemedi, tekrar deneyin.");
    if (res.ok) router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div>
        <label htmlFor="target" className="block text-sm font-medium mb-1">
          Hedef fiyat
        </label>
        <div className="relative">
          <input
            id="target"
            inputMode="decimal"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="Boş bırakabilirsiniz"
            className="w-full h-11 rounded-xl border border-line bg-surface pl-4 pr-12 num focus:border-ink focus:outline-none"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted text-sm">TL</span>
        </div>
        <p className="text-xs text-muted mt-1">
          {p.emailAlerts === false ? "Fiyat bu tutarın altına inince panelde bildirim görünür." : "Fiyat bu tutarın altına inince e-posta gelir."}
        </p>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium mb-1">{p.emailAlerts === false ? "Panelde bildir" : "E-posta gönder"}</legend>
        <Check checked={drop} onChange={setDrop} label="Fiyat en az %3 düştüğünde" />
        <Check checked={fake} onChange={setFake} label="Yanıltıcı indirim tespit edildiğinde" />
      </fieldset>
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="flex-1 h-11 rounded-xl bg-ink text-white font-semibold hover:bg-ink-2 disabled:opacity-50">
          Ayarları kaydet
        </button>
        <button
          type="button"
          onClick={async () => {
            await fetch(`/api/watch/${p.productId}`, { method: "DELETE" });
            router.refresh();
          }}
          className="h-11 px-4 rounded-xl border border-line text-ink-2 hover:border-fake hover:text-fake"
        >
          Takibi bırak
        </button>
      </div>
      <p role="status" className="text-sm text-muted min-h-5">
        {status}
      </p>
    </form>
  );
}

function Check({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[#14213d]" />
      <span>{label}</span>
    </label>
  );
}
