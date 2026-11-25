create table if not exists public.iniciais (
  id uuid primary key default gen_random_uuid(),
  cliente text not null,
  tipo text not null default 'inicial' check (tipo in ('inicial','defesa','recurso','outro')),
  tipo_outro text,
  assunto text,
  responsavel_id uuid not null references public.advogados(id) on delete restrict,
  numero_processo text,
  tipo_numeracao text not null default 'cnj' check (tipo_numeracao in ('cnj','inss','inquerito','outro')),
  data_fatal date,
  observacoes text,
  status text not null default 'pendente' check (status in ('pendente','protocolada')),
  protocolado_em timestamp with time zone,
  criado_por uuid references public.advogados(id) on delete set null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
)