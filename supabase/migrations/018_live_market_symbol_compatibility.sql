-- Batch 4.5 compatibility: existing schema uses NIFTY/BANKNIFTY symbols.
update public.instruments
set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('instrument_key', 'NSE_INDEX|Nifty 50')
where symbol = 'NIFTY' and exchange = 'NSE';

update public.instruments
set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('instrument_key', 'NSE_INDEX|Nifty Bank')
where symbol = 'BANKNIFTY' and exchange = 'NSE';
