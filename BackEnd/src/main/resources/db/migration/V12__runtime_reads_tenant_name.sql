-- /api/me shows the name of the signed-in tenant. V2 created tenants without giving the runtime role
-- any access, so sign-in failed on a database built from these migrations alone.
GRANT SELECT (id, name) ON public.tenants TO app_runtime;
