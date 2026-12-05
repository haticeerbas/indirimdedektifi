"use client";

import { useState } from "react";

/** Şikâyet dilekçesi taslağını üretir, gösterir ve kopyalatır. */
export function ComplaintButton({ productId }: { productId: string }) {
  const [text, setText] = useState<string | null>(null);
  const [byAi, setByAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/products/${productId}/complaint`, { method: "POST" });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Taslak oluşturulamadı.");
    setText(data.text);
    setByAi(data.byAi);
  }

  if (!text) {
    return (
      <div>
        <button
          type="button"
          onClick={generate}
          disabled={busy}
          className="w-full h-11 rounded-xl border-2 border-fake text-fake font-semibold hover:bg-fake hover:text-white disabled:opacity-50"
        >
          {busy ? "Dilekçe yazılıyor…" : "Şikâyet dilekçesi hazırla"}
        </button>
        <p className="text-xs text-muted mt-1.5">Fiyat kayıtlarına dayanan, Ticaret Bakanlığı&apos;na iletilebilecek bir taslak.</p>
        {error ? <p className="text-sm text-fake mt-1">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label htmlFor="complaint" className="text-sm font-medium">
        Dilekçe taslağı {byAi ? <span className="text-muted font-normal">(yapay zekâ ile yazıldı, kontrol edin)</span> : null}
      </label>
      <textarea
        id="complaint"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={14}
        className="w-full rounded-xl border border-line bg-surface p-3 text-sm leading-relaxed focus:border-ink focus:outline-none"
      />
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        className="w-full h-10 rounded-xl bg-ink text-white font-semibold hover:bg-ink-2"
      >
        {copied ? "Kopyalandı" : "Metni kopyala"}
      </button>
    </div>
  );
}
