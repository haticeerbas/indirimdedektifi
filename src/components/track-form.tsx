"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";

/** Ürün bağlantısını yapıştırıp takibe alma formu. */
export function TrackForm({ initialUrl = "", size = "lg", loggedIn }: { initialUrl?: string; size?: "lg" | "md"; loggedIn: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<string | null>(null);
  const [needsExtension, setNeedsExtension] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!loggedIn) {
      router.push(`/giris?ekle=${encodeURIComponent(url)}`);
      return;
    }
    setBusy(true);
    setError(null);
    setNeedsExtension(false);
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNeedsExtension(Boolean(data.extension));
        throw new Error(data.error ?? "Bir sorun oluştu.");
      }
      router.push(`/urun/${data.productId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bir sorun oluştu.");
      setBusy(false);
    }
  }

  const h = size === "lg" ? "h-14 text-[1.05rem]" : "h-11";
  return (
    <form onSubmit={submit} className="w-full" noValidate>
      <label htmlFor="track-url" className="sr-only">
        Ürün bağlantısı
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id="track-url"
          type="text"
          inputMode="url"
          required
          placeholder="Trendyol ürün bağlantısı (uygulamadan paylaşılan da olur)"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "track-error" : undefined}
          className={`${h} flex-1 min-w-0 rounded-xl border border-line bg-surface px-4 placeholder:text-muted/70 focus:border-ink focus:outline-none focus-visible:outline-[3px] focus-visible:outline-link`}
        />
        <button
          type="submit"
          disabled={busy || url.trim().length < 8}
          className={`${h} rounded-xl bg-ink text-white font-semibold px-6 hover:bg-ink-2 disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {busy ? "Sayfa okunuyor…" : "İndirimi kontrol et"}
        </button>
      </div>
      <p id="track-error" role="alert" className={`mt-2 text-sm ${error ? "text-fake" : "text-muted"}`}>
        {error ?? "Trendyol ürünleri her 3 saatte bir otomatik kontrol edilir. Amazon, Hepsiburada ve n11 fiyatları tarayıcı eklentisiyle toplanır."}
      </p>
      {needsExtension ? (
        <Link href="/eklenti" className="inline-flex mt-2 h-10 items-center rounded-lg bg-tag px-4 font-semibold text-ink hover:brightness-95">
          Eklentiyi kur
        </Link>
      ) : null}
    </form>
  );
}
