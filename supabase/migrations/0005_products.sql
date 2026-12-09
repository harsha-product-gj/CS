-- Product master (from "SH Product Master" sheet). Agents pick products from here on tickets.
create table if not exists public.products (
  sku             text primary key,
  category        text not null,
  model           text not null,
  variation       text,
  color           text,
  size            text,
  dimensions      text,                 -- inches, e.g. 72x36
  height          numeric,              -- inches
  asin            text,
  fsn             text,
  product_length  numeric,
  product_width   numeric,
  product_height  numeric,
  package_length  numeric,
  package_width   numeric,
  package_height  numeric,
  cogs            numeric,
  mrp             numeric,
  selling_price   numeric,
  listing_price   numeric,
  active          boolean not null default true,
  updated_at      timestamptz not null default now()
);
create index if not exists products_asin_idx on public.products (upper(asin)) where asin is not null;
create index if not exists products_fsn_idx  on public.products (upper(fsn)) where fsn is not null;
create index if not exists products_model_idx on public.products (category, model);
alter table public.products enable row level security;

alter table public.ticket_items add column if not exists in_master boolean not null default false;
