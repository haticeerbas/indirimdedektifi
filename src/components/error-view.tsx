"use client";

import { useEffect, useState } from "react";

/**
 * Sayfa hatası görünümü. İlk hatada sayfayı bir kez kendiliğinden yeniler (kısa süreli
 * ağ ya da yükleme aksaklıkları kullanıcıya hiç görünmesin); yine olursa Türkçe mesajı
 * ve teşhis için kısa bir teknik kodu gösterir.
 */
export function ErrorView({ error }: { error: Error & { digest?: string } }) {
  const [retrying, setRetrying] = useState(true);

  useEffect(() => {
    console.error(error);
    let key = "";
    try {
      key = "id-hata-yenile:" + window.location.pathname;
      if (!window.sessionStorage.getItem(key)) {
        window.sessionStorage.setItem(key, "1");
        const t = window.setTimeout(() => window.location.reload(), 600);
        return () => window.clearTimeout(t);
      }
    } catch {
      // sessionStorage kullanılamıyorsa yenileme döngüsüne girmemek için doğrudan mesajı göster
    }
    setRetrying(false);
  }, [error]);

  const code = [error?.digest, error?.message].filter(Boolean).join(" · ").slice(0, 160);

  return (
    <div className="mx-auto max-w-xl px-5 pt-20">
      {retrying ? (
        <p className="text-ink-2">Sayfa yükleniyor…</p>
      ) : (
        <>
          <h1 className="text-3xl font-extrabold">Sayfa şu anda açılamadı</h1>
          <p className="text-ink-2 mt-4">Birkaç saniye sonra yeniden deneyin. Sorun sürerse aşağıdaki kodu bize iletin.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex mt-8 h-11 items-center rounded-xl bg-ink text-white px-5 font-semibold hover:bg-ink-2"
          >
            Yeniden dene
          </button>
          {code ? <p className="mt-8 text-xs text-muted break-all">Teknik kod: {code}</p> : null}
        </>
      )}
    </div>
  );
}
