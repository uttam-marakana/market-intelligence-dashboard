begin;

create index if not exists option_chain_oi_analysis_idx
  on public.option_chain_snapshots (underlying_instrument_id, expiry_date, strike_price, captured_at desc);

create index if not exists option_chain_captured_idx
  on public.option_chain_snapshots (captured_at desc);

commit;
