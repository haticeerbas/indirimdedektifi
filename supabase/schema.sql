-- İndirim Dedektifi — veritabanı şeması
-- Supabase panelinde: SQL Editor > New query > bu dosyanın tamamını yapıştırıp çalıştırın.

create extension if not exists "pgcrypto";

-- ÜRÜNLER: her mağaza ürünü bir kez saklanır, birden çok kullanıcı takip edebilir
create table if not exists public.products (
  id              uuid primary key default gen_random_uuid(),
  store           text not null check (store in ('trendyol', 'amazon', 'hepsiburada', 'n11')),
  external_id     text not null,
  url             text not null,
  title           text not null,
  brand           text,
  image_url       text,
  category        text,
  current_price   numeric(12,2) not null,
  list_price      numeric(12,2),
  currency        text not null default 'TRY',
  in_stock        boolean not null default true,
  match_group     uuid,                       -- farklı mağazalardaki aynı ürün
  last_checked_at timestamptz not null default now(),
  last_error      text,
  fail_count      int not null default 0,
  created_at      timestamptz not null default now(),
  unique (store, external_id)
);

-- FİYAT GEÇMİŞİ: zaman serisi. Analizlerin tamamı bu tablodan beslenir.
create table if not exists public.price_snapshots (
  id          bigint generated always as identity primary key,
  product_id  uuid not null references public.products(id) on delete cascade,
  price       numeric(12,2) not null,
  list_price  numeric(12,2),
  in_stock    boolean not null default true,
  source      text not null default 'server' check (source in ('server', 'extension')), -- sunucu mu, eklenti mi topladı
  captured_at timestamptz not null default now()
);
create index if not exists price_snapshots_product_time on public.price_snapshots (product_id, captured_at desc);

-- ANALİZ SONUÇLARI: her toplama turunda güncellenir; endeks sayfası buradan okur
create table if not exists public.analyses (
  product_id        uuid primary key references public.products(id) on delete cascade,
  verdict           text not null,
  claimed_pct       numeric(6,4),
  real_pct          numeric(6,4),
  reference_price   numeric(12,2),
  discount_started_at timestamptz,
  price_hike        boolean not null default false,
  summary           text not null,
  updated_at        timestamptz not null default now()
);
create index if not exists analyses_verdict on public.analyses (verdict);

-- KARAR GEÇMİŞİ: endeksin zaman içindeki değişimi için (her gün/ürün başına en fazla bir kayıt)
create table if not exists public.verdict_log (
  product_id  uuid not null references public.products(id) on delete cascade,
  day         date not null default current_date,
  verdict     text not null,
  claimed_pct numeric(6,4),
  real_pct    numeric(6,4),
  primary key (product_id, day)
);

-- TAKİPLER: kullanıcı <-> ürün
create table if not exists public.watches (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  product_id          uuid not null references public.products(id) on delete cascade,
  target_price        numeric(12,2),
  notify_on_drop      boolean not null default true,
  notify_on_fake      boolean not null default true,
  last_notified_price numeric(12,2),
  last_notified_verdict text,
  created_at          timestamptz not null default now(),
  unique (user_id, product_id)
);
create index if not exists watches_product on public.watches (product_id);

-- GÖNDERİLEN BİLDİRİMLER (aynı uyarının tekrar gitmesini önler, panelde geçmiş olarak gösterilir)
create table if not exists public.alerts (
  id         bigint generated always as identity primary key,
  watch_id   uuid not null references public.watches(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  kind       text not null check (kind in ('price_drop', 'target_hit', 'fake_discount', 'out_of_stock', 'back_in_stock', 'unavailable')),
  message    text not null,
  email_status text,
  created_at timestamptz not null default now()
);
create index if not exists alerts_user_time on public.alerts (user_id, created_at desc);

-- YAPAY ZEKÂ ÇIKTI ÖNBELLEĞİ (aynı analiz için API'yi tekrar çağırmamak için)
create table if not exists public.ai_cache (
  product_id uuid not null references public.products(id) on delete cascade,
  kind       text not null,
  cache_key  text not null,
  content    text not null,
  created_at timestamptz not null default now(),
  primary key (product_id, kind)
);

-- ===================== SATIR DÜZEYİ GÜVENLİK (RLS) =====================
alter table public.products        enable row level security;
alter table public.price_snapshots enable row level security;
alter table public.analyses        enable row level security;
alter table public.verdict_log     enable row level security;
alter table public.watches         enable row level security;
alter table public.alerts          enable row level security;
alter table public.ai_cache        enable row level security;

-- Ürün, fiyat geçmişi ve analizler herkese açık okunur (endeks şeffaf olmalı).
-- Yazma işlemleri yalnızca sunucudaki service role anahtarıyla yapılır (RLS'yi atlar).
drop policy if exists "public read products" on public.products;
create policy "public read products" on public.products for select using (true);
drop policy if exists "public read snapshots" on public.price_snapshots;
create policy "public read snapshots" on public.price_snapshots for select using (true);
drop policy if exists "public read analyses" on public.analyses;
create policy "public read analyses" on public.analyses for select using (true);
drop policy if exists "public read verdict_log" on public.verdict_log;
create policy "public read verdict_log" on public.verdict_log for select using (true);

-- Takip ve bildirimleri yalnızca sahibi görür/değiştirir.
drop policy if exists "own watches" on public.watches;
create policy "own watches" on public.watches for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own alerts" on public.alerts;
create policy "own alerts" on public.alerts for select using (auth.uid() = user_id);
-- ai_cache: politika yok => yalnızca service role erişir.

-- ===================== TABLO İZİNLERİ =====================
-- Yeni Supabase projeleri tablolara erişim iznini kendiliğinden vermiyor.
-- RLS kuralları yine geçerlidir; bu satırlar yalnızca rollerin tabloya erişebilmesini sağlar.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.products, public.price_snapshots, public.analyses, public.verdict_log to anon, authenticated;
grant select, insert, update, delete on public.watches to authenticated;
grant select on public.alerts to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
