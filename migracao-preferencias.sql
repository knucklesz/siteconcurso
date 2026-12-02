alter table public.push_subscriptions add column if not exists preferencias jsonb not null default '{"modo":"fixo","horarios":[8,18],"inicio":5,"fim":22,"intervalo":1,"ativa":true}'::jsonb;
