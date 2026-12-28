-- 0046: a picture and a thing to wear are bought once. A day off stays
-- something that can be bought again. The Shop already reads the ledger
-- before it spends (decision 974); two devices, or two calls, can both
-- pass that read. The lock below is the same one 0015 takes, so the
-- second call sees the first one's row.
--
-- A spend proves a purchase only when it paid the catalog's price in
-- full, as lib/shop.ts ownedFrom has it. An older row at the wrong
-- price does not keep them from buying it now.

create or replace function public.spend_coins(p_reason text, p_amount integer)
returns table (ok boolean, balance integer, detail text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_price integer;
  bal integer;
begin
  if uid is null then
    return query select false, 0, 'not signed in';
    return;
  end if;

  select sp.price into v_price
  from public.shop_prices sp
  where sp.reason = p_reason;
  if v_price is null then
    return query select false, 0, 'unknown item';
    return;
  end if;
  if p_amount is distinct from v_price then
    return query select false, 0, 'wrong price';
    return;
  end if;

  -- Lock this user's ledger rows for the duration of the transaction so
  -- two taps can't both read the same balance and both succeed.
  perform 1 from public.coin_ledger where user_id = uid for update;

  select coalesce(sum(case when kind = 'earned' then amount else -amount end), 0)
    into bal
  from public.coin_ledger
  where user_id = uid;

  -- A day off is the one thing the Shop sells more than once.
  if p_reason is distinct from 'shop:streak_freeze' then
    if exists (
      select 1
      from public.coin_ledger
      where user_id = uid
        and kind = 'spent'
        and reason = p_reason
        and amount >= v_price
    ) then
      return query select false, bal, 'already owned';
      return;
    end if;
  end if;

  if bal < v_price then
    return query select false, bal, 'not enough coins';
    return;
  end if;

  insert into public.coin_ledger (user_id, kind, amount, reason)
  values (uid, 'spent', v_price, p_reason);

  return query select true, bal - v_price, 'ok';
end;
$$;

revoke all on function public.spend_coins(text, integer) from public, anon;
grant execute on function public.spend_coins(text, integer) to authenticated;
