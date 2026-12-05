import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-20">
      <h1 className="text-4xl font-extrabold">Bu sayfa bulunamadı</h1>
      <p className="text-ink-2 mt-4">Ürün takipten çıkarılmış ya da bağlantı hatalı olabilir.</p>
      <Link href="/" className="inline-flex mt-8 h-11 items-center rounded-xl bg-ink text-white px-5 font-semibold hover:bg-ink-2">
        Ana sayfaya dön
      </Link>
    </div>
  );
}
