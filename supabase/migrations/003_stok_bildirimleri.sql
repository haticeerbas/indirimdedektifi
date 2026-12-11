-- Stok ve kaldırılma bildirimleri için yeni bildirim türleri.
-- Supabase > SQL Editor'de bir kez çalıştırın.
alter table public.alerts drop constraint if exists alerts_kind_check;
alter table public.alerts
  add constraint alerts_kind_check
  check (kind in ('price_drop', 'target_hit', 'fake_discount', 'out_of_stock', 'back_in_stock', 'unavailable'));
