-- Batch 4.5: canonical Upstox instrument keys for primary Indian indices.
-- These keys are used only for market-data reads; broker order symbols remain separate.
update public.instruments
set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('instrument_key', 'NSE_INDEX|Nifty 50')
where symbol = 'NIFTY 50' and exchange = 'NSE';

update public.instruments
set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('instrument_key', 'NSE_INDEX|Nifty Bank')
where symbol = 'BANK NIFTY' and exchange = 'NSE';

update public.instruments
set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('instrument_key', 'BSE_INDEX|SENSEX')
where symbol = 'SENSEX' and exchange = 'BSE';

create index if not exists instruments_live_instrument_key_idx
on public.instruments ((metadata->>'instrument_key'));
