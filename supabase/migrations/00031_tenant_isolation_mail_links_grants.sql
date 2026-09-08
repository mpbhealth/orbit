-- mail_links is insert/select/delete only. UPDATE was leftover from default grants.
REVOKE UPDATE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.mail_links FROM authenticated;
