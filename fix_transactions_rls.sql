/* Enable RLS on transactions table */
alter table public.transactions enable row level security;

/* Drop existing policies to avoid conflicts */
drop policy if exists "Enable update for users based on business_id" on public.transactions;
drop policy if exists "Enable insert for authenticated users only" on public.transactions;

/* Allow authenticated users to UPDATE transactions */
create policy "Enable update for users based on business_id"
on public.transactions
for update
to authenticated
using (true)
with check (true);

/* Allow authenticated users to INSERT transactions */
create policy "Enable insert for authenticated users only"
on public.transactions
for insert
to authenticated
with check (true);
