-- Batch 4.4 final: contract lot sizes are stored against the actual initial-schema asset_class column.
-- These updates are intentionally scoped to index rows only.
update public.instruments set lot_size = 65 where symbol in ('NIFTY','NIFTY 50') and lower(asset_class) = 'index';
update public.instruments set lot_size = 30 where symbol in ('BANKNIFTY','BANK NIFTY') and lower(asset_class) = 'index';
update public.instruments set lot_size = 20 where symbol = 'SENSEX' and lower(asset_class) = 'index';
