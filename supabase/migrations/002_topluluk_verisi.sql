-- 002: Dört mağaza ve topluluk (eklenti) verisi
-- Daha önce schema.sql'i çalıştırdıysanız SQL Editor'de BU dosyayı bir kez çalıştırın.

alter table public.products drop constraint if exists products_store_check;
alter table public.products add constraint products_store_check
  check (store in ('trendyol', 'amazon', 'hepsiburada', 'n11'));

alter table public.price_snapshots
  add column if not exists source text not null default 'server';
alter table public.price_snapshots drop constraint if exists price_snapshots_source_check;
alter table public.price_snapshots add constraint price_snapshots_source_check
  check (source in ('server', 'extension'));
