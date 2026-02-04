-- ==============================================================================
-- CONSOLIDATED SCHEMA AND MIGRATIONS
-- This file contains the base schema followed by all applied migrations and policies.
-- ==============================================================================

-- ==============================================================================
-- SECTION 1: BASE SCHEMA (from docs/schema.sql)
-- ==============================================================================
-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.businesses (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  industry_type text,
  currency text DEFAULT 'COP'::text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT businesses_pkey PRIMARY KEY (id)
);
CREATE TABLE public.categories (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  business_id uuid,
  name text NOT NULL,
  type text NOT NULL CHECK (type = ANY (ARRAY['income'::text, 'expense'::text])),
  icon text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT categories_pkey PRIMARY KEY (id),
  CONSTRAINT categories_business_id_fkey FOREIGN KEY (business_id) REFERENCES public.businesses(id)
);
CREATE TABLE public.clients (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  business_id uuid,
  name text NOT NULL,
  phone text,
  total_debt numeric DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT clients_pkey PRIMARY KEY (id),
  CONSTRAINT clients_business_id_fkey FOREIGN KEY (business_id) REFERENCES public.businesses(id)
);
CREATE TABLE public.payments (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  transaction_id uuid,
  method text NOT NULL CHECK (method = ANY (ARRAY['Efectivo'::text, 'Tarjeta'::text, 'Transferencia'::text, 'Crédito'::text])),
  amount numeric NOT NULL,
  payment_date timestamp with time zone DEFAULT now(),
  CONSTRAINT payments_pkey PRIMARY KEY (id),
  CONSTRAINT payments_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.transactions(id)
);
CREATE TABLE public.products (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  business_id uuid,
  category_id uuid,
  name text NOT NULL,
  description text,
  cost_price numeric DEFAULT 0,
  sale_price numeric NOT NULL,
  current_stock numeric DEFAULT 0,
  min_stock numeric DEFAULT 5,
  image_url text,
  is_active boolean DEFAULT true,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT products_pkey PRIMARY KEY (id),
  CONSTRAINT products_business_id_fkey FOREIGN KEY (business_id) REFERENCES public.businesses(id),
  CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id)
);
CREATE TABLE public.transaction_items (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  transaction_id uuid,
  product_id uuid,
  quantity numeric NOT NULL,
  unit_price numeric NOT NULL,
  subtotal numeric NOT NULL,
  CONSTRAINT transaction_items_pkey PRIMARY KEY (id),
  CONSTRAINT transaction_items_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.transactions(id),
  CONSTRAINT transaction_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id)
);
CREATE TABLE public.transactions (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  business_id uuid,
  client_id uuid,
  type text NOT NULL CHECK (type = ANY (ARRAY['sale'::text, 'expense'::text])),
  total_amount numeric NOT NULL,
  discount_amount numeric DEFAULT 0,
  description text,
  transaction_date timestamp with time zone DEFAULT now(),
  sync_status text DEFAULT 'synced'::text,
  CONSTRAINT transactions_pkey PRIMARY KEY (id),
  CONSTRAINT transactions_business_id_fkey FOREIGN KEY (business_id) REFERENCES public.businesses(id),
  CONSTRAINT transactions_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id)
);
CREATE TABLE public.user_businesses (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  user_id uuid,
  business_id uuid,
  role text DEFAULT 'member'::text CHECK (role = ANY (ARRAY['owner'::text, 'admin'::text, 'member'::text])),
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT user_businesses_pkey PRIMARY KEY (id),
  CONSTRAINT user_businesses_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id),
  CONSTRAINT user_businesses_business_id_fkey FOREIGN KEY (business_id) REFERENCES public.businesses(id)
);

-- ==============================================================================
-- SECTION 2: INITIAL RLS POLICIES (from docs/rls-policies.sql)
-- ==============================================================================
-- =====================================================
-- Festeasy POS - Row Level Security (RLS) Policies
-- =====================================================
-- This file contains the SQL commands to set up RLS
-- in your Supabase project for multi-tenant isolation.
-- 
-- Run these commands in the Supabase SQL Editor after
-- creating your tables.
-- =====================================================

-- Enable RLS on all tables
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_items ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- Option 1: Simple approach (user owns one business)
-- =====================================================
-- This assumes each user has a single business and the
-- business.id is stored in the user's metadata.

-- Businesses: Users can only see their own business
CREATE POLICY "Users can view own business" ON businesses
  FOR SELECT USING (
    id = (auth.jwt() -> 'user_metadata' ->> 'business_id')::uuid
  );

CREATE POLICY "Users can update own business" ON businesses
  FOR UPDATE USING (
    id = (auth.jwt() -> 'user_metadata' ->> 'business_id')::uuid
  );

-- =====================================================
-- Option 2: Junction table approach (recommended)
-- =====================================================
-- Create a user_businesses junction table for many-to-many
-- relationship between users and businesses.

-- First, create the junction table
CREATE TABLE IF NOT EXISTS user_businesses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, business_id)
);

ALTER TABLE user_businesses ENABLE ROW LEVEL SECURITY;

-- Users can see their business memberships
CREATE POLICY "Users can view own memberships" ON user_businesses
  FOR SELECT USING (user_id = auth.uid());

-- =====================================================
-- Policies using junction table
-- =====================================================

-- Helper function to get user's business IDs
CREATE OR REPLACE FUNCTION get_user_business_ids()
RETURNS SETOF UUID AS $$
  SELECT business_id FROM user_businesses WHERE user_id = auth.uid();
$$ LANGUAGE SQL SECURITY DEFINER;

-- Categories
CREATE POLICY "Users can view own business categories" ON categories
  FOR SELECT USING (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can insert categories in own business" ON categories
  FOR INSERT WITH CHECK (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can update own business categories" ON categories
  FOR UPDATE USING (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can delete own business categories" ON categories
  FOR DELETE USING (business_id IN (SELECT get_user_business_ids()));

-- Products
CREATE POLICY "Users can view own business products" ON products
  FOR SELECT USING (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can insert products in own business" ON products
  FOR INSERT WITH CHECK (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can update own business products" ON products
  FOR UPDATE USING (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can delete own business products" ON products
  FOR DELETE USING (business_id IN (SELECT get_user_business_ids()));

-- Clients
CREATE POLICY "Users can view own business clients" ON clients
  FOR SELECT USING (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can insert clients in own business" ON clients
  FOR INSERT WITH CHECK (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can update own business clients" ON clients
  FOR UPDATE USING (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can delete own business clients" ON clients
  FOR DELETE USING (business_id IN (SELECT get_user_business_ids()));

-- Transactions
CREATE POLICY "Users can view own business transactions" ON transactions
  FOR SELECT USING (business_id IN (SELECT get_user_business_ids()));

CREATE POLICY "Users can insert transactions in own business" ON transactions
  FOR INSERT WITH CHECK (business_id IN (SELECT get_user_business_ids()));

-- Payments (accessed through transactions)
CREATE POLICY "Users can view payments for own transactions" ON payments
  FOR SELECT USING (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

CREATE POLICY "Users can insert payments for own transactions" ON payments
  FOR INSERT WITH CHECK (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

-- Transaction Items (accessed through transactions)
CREATE POLICY "Users can view items for own transactions" ON transaction_items
  FOR SELECT USING (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

CREATE POLICY "Users can insert items for own transactions" ON transaction_items
  FOR INSERT WITH CHECK (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

-- =====================================================
-- Stock decrement function
-- =====================================================
CREATE OR REPLACE FUNCTION decrement_stock(
  p_product_id UUID,
  p_quantity DECIMAL
)
RETURNS VOID AS $$
BEGIN
  UPDATE products 
  SET current_stock = current_stock - p_quantity
  WHERE id = p_product_id
    AND business_id IN (SELECT get_user_business_ids());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- Useful indexes for performance
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_user_businesses_user_id ON user_businesses(user_id);
CREATE INDEX IF NOT EXISTS idx_user_businesses_business_id ON user_businesses(business_id);
CREATE INDEX IF NOT EXISTS idx_products_business_id ON products(business_id);
CREATE INDEX IF NOT EXISTS idx_categories_business_id ON categories(business_id);
CREATE INDEX IF NOT EXISTS idx_clients_business_id ON clients(business_id);
CREATE INDEX IF NOT EXISTS idx_transactions_business_id ON transactions(business_id);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
CREATE INDEX IF NOT EXISTS idx_products_low_stock ON products(business_id) 
  WHERE current_stock < min_stock;


-- ==============================================================================
-- SECTION 3: MIGRATIONS
-- ==============================================================================

-- --- migration_add_category_id.sql ---
-- Add category_id to transactions table
ALTER TABLE public.transactions 
ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.categories(id);

-- Add index for performance
CREATE INDEX IF NOT EXISTS idx_transactions_category_id ON public.transactions(category_id);


-- --- migration_add_category_price.sql ---
-- Add price column to categories for package pricing
ALTER TABLE public.categories
ADD COLUMN IF NOT EXISTS price numeric DEFAULT 0;

-- Ensure existing rows have a numeric value
UPDATE public.categories SET price = COALESCE(price, 0);


-- --- migration_add_income_type.sql ---
-- Update the check constraint for transaction type to include 'income'
ALTER TABLE public.transactions 
DROP CONSTRAINT IF EXISTS transactions_type_check;

ALTER TABLE public.transactions 
ADD CONSTRAINT transactions_type_check 
CHECK (type IN ('sale', 'expense', 'income'));


-- --- migration_add_item_description.sql ---
-- Add description column to transaction_items for custom/free sales
ALTER TABLE public.transaction_items 
ADD COLUMN IF NOT EXISTS description text;


-- --- migration_add_service_status.sql ---
-- Add service_status to transactions to track if service is finalized (items returned)
ALTER TABLE public.transactions
ADD COLUMN service_status text CHECK (service_status IN ('active', 'completed')) DEFAULT 'active';


-- --- migration_add_transaction_items_description.sql ---
-- Add description column to transaction_items table if it doesn't exist
ALTER TABLE public.transaction_items 
ADD COLUMN IF NOT EXISTS description text;


-- --- migration_fix_rls_policies.sql ---
-- Allow authenticated users to create new businesses
CREATE POLICY "Users can create businesses" ON businesses
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Allow authenticated users to create their own business memberships
CREATE POLICY "Users can insert own memberships" ON user_businesses
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Verify and fix any existing policies that might conflict
-- (Optional: cleanup duplicate policies if you ran previous scripts multiple times)
-- DROP POLICY IF EXISTS "Users can create businesses" ON businesses;
-- DROP POLICY IF EXISTS "Users can insert own memberships" ON user_businesses;


-- --- migration_fix_rls_final.sql ---
-- =====================================================
-- FIX & VERIFY ALL RLS POLICIES
-- =====================================================

-- 1. Ensure the helper function exists and is secure
CREATE OR REPLACE FUNCTION get_user_business_ids()
RETURNS SETOF UUID AS $$
  SELECT business_id FROM user_businesses WHERE user_id = auth.uid();
$$ LANGUAGE SQL SECURITY DEFINER;

-- 2. Businesses Table Policies (The anchor)
-- Allow users to view businesses they belong to
DROP POLICY IF EXISTS "Users can view own business" ON businesses;
CREATE POLICY "Users can view own business" ON businesses
  FOR SELECT USING (
    id IN (SELECT get_user_business_ids())
  );

-- Allow authenticated users to create a NEW business
DROP POLICY IF EXISTS "Users can create businesses" ON businesses;
CREATE POLICY "Users can create businesses" ON businesses
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Allow users to update their own business (e.g. settings)
DROP POLICY IF EXISTS "Users can update own business" ON businesses;
CREATE POLICY "Users can update own business" ON businesses
  FOR UPDATE USING (
    id IN (SELECT get_user_business_ids())
  );

-- 3. User_Businesses Junction Table Policies
-- Allow users to view their own memberships
DROP POLICY IF EXISTS "Users can view own memberships" ON user_businesses;
CREATE POLICY "Users can view own memberships" ON user_businesses
  FOR SELECT USING (user_id = auth.uid());

-- Allow users to insert their own membership (when creating a business)
DROP POLICY IF EXISTS "Users can insert own memberships" ON user_businesses;
CREATE POLICY "Users can insert own memberships" ON user_businesses
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- 4. Data Tables Policies (Strictly anchored to business_id)

-- Products
DROP POLICY IF EXISTS "Users can view own business products" ON products;
CREATE POLICY "Users can view own business products" ON products
  FOR SELECT USING (business_id IN (SELECT get_user_business_ids()));

DROP POLICY IF EXISTS "Users can insert products in own business" ON products;
CREATE POLICY "Users can insert products in own business" ON products
  FOR INSERT WITH CHECK (business_id IN (SELECT get_user_business_ids()));

DROP POLICY IF EXISTS "Users can update own business products" ON products;
CREATE POLICY "Users can update own business products" ON products
  FOR UPDATE USING (business_id IN (SELECT get_user_business_ids()));

DROP POLICY IF EXISTS "Users can delete own business products" ON products;
CREATE POLICY "Users can delete own business products" ON products
  FOR DELETE USING (business_id IN (SELECT get_user_business_ids()));

-- Clients
DROP POLICY IF EXISTS "Users can view own business clients" ON clients;
CREATE POLICY "Users can view own business clients" ON clients
  FOR SELECT USING (business_id IN (SELECT get_user_business_ids()));

DROP POLICY IF EXISTS "Users can insert clients in own business" ON clients;
CREATE POLICY "Users can insert clients in own business" ON clients
  FOR INSERT WITH CHECK (business_id IN (SELECT get_user_business_ids()));

DROP POLICY IF EXISTS "Users can update own business clients" ON clients;
CREATE POLICY "Users can update own business clients" ON clients
  FOR UPDATE USING (business_id IN (SELECT get_user_business_ids()));

DROP POLICY IF EXISTS "Users can delete own business clients" ON clients;
CREATE POLICY "Users can delete own business clients" ON clients
  FOR DELETE USING (business_id IN (SELECT get_user_business_ids()));

-- Transactions
DROP POLICY IF EXISTS "Users can view own business transactions" ON transactions;
CREATE POLICY "Users can view own business transactions" ON transactions
  FOR SELECT USING (business_id IN (SELECT get_user_business_ids()));

DROP POLICY IF EXISTS "Users can insert transactions in own business" ON transactions;
CREATE POLICY "Users can insert transactions in own business" ON transactions
  FOR INSERT WITH CHECK (business_id IN (SELECT get_user_business_ids()));

-- Categories
DROP POLICY IF EXISTS "Users can view own business categories" ON categories;
CREATE POLICY "Users can view own business categories" ON categories
  FOR SELECT USING (business_id IN (SELECT get_user_business_ids()));

DROP POLICY IF EXISTS "Users can insert categories in own business" ON categories;
CREATE POLICY "Users can insert categories in own business" ON categories
  FOR INSERT WITH CHECK (business_id IN (SELECT get_user_business_ids()));

-- 5. Child Tables (Payments, Items) - Anchored via Transaction -> Business

-- Payments
DROP POLICY IF EXISTS "Users can view payments for own transactions" ON payments;
CREATE POLICY "Users can view payments for own transactions" ON payments
  FOR SELECT USING (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

DROP POLICY IF EXISTS "Users can insert payments for own transactions" ON payments;
CREATE POLICY "Users can insert payments for own transactions" ON payments
  FOR INSERT WITH CHECK (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

-- Transaction Items
DROP POLICY IF EXISTS "Users can view items for own transactions" ON transaction_items;
CREATE POLICY "Users can view items for own transactions" ON transaction_items
  FOR SELECT USING (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

DROP POLICY IF EXISTS "Users can insert items for own transactions" ON transaction_items;
CREATE POLICY "Users can insert items for own transactions" ON transaction_items
  FOR INSERT WITH CHECK (
    transaction_id IN (
      SELECT id FROM transactions 
      WHERE business_id IN (SELECT get_user_business_ids())
    )
  );

-- ==============================================================================
-- SECTION 4: ADDITIONAL MIGRATIONS
-- ==============================================================================

-- --- add_service_status.sql ---
-- Add service_status column to transactions table
alter table public.transactions 
add column if not exists service_status text default 'active';

-- Update existing sales to have 'active' status if null
update public.transactions 
set service_status = 'active' 
where type = 'sale' and service_status is null;


-- --- add_address_column.sql ---
-- Migration to add address column to clients table
alter table public.clients 
add column if not exists address text;


-- --- cambios.sql ---
-- Tabla para categorías de gastos personalizadas por negocio
create table if not exists public.expense_categories (
  id uuid not null default gen_random_uuid (),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  is_default boolean default false,
  created_at timestamp with time zone not null default now(),
  primary key (id)
);

-- RLS (Row Level Security)
alter table public.expense_categories enable row level security;

create policy "Users can view expense categories for their business"
on public.expense_categories
for select
using (
  business_id in (
    select business_id from public.user_businesses where user_id = auth.uid()
  )
);

create policy "Users can insert expense categories for their business"
on public.expense_categories
for insert
with check (
  business_id in (
    select business_id from public.user_businesses where user_id = auth.uid()
  )
);

create policy "Users can update expense categories for their business"
on public.expense_categories
for update
using (
  business_id in (
    select business_id from public.user_businesses where user_id = auth.uid()
  )
);

create policy "Users can delete expense categories for their business"
on public.expense_categories
for delete
using (
  business_id in (
    select business_id from public.user_businesses where user_id = auth.uid()
  )
);

-- Trigger para crear categorías por defecto al crear un negocio (opcional/future proofing)
-- Por ahora, insertaremos categorías por defecto para los negocios existentes si no tienen.

insert into public.expense_categories (business_id, name, is_default)
select 
  b.id,
  cat.name,
  true
from public.businesses b
cross join (
  values 
    ('Servicios Públicos'), 
    ('Mantenimiento'), 
    ('Suministros'), 
    ('Nómina'), 
    ('Publicidad'), 
    ('Impuestos'), 
    ('Otros')
) as cat(name)
where not exists (
  select 1 from public.expense_categories ec where ec.business_id = b.id
);