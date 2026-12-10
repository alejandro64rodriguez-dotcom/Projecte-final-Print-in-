create extension if not exists pg_cron;

select cron.schedule(
    'cleanup-security-events',
    '0 3 * * *',
    $$
        delete from private.security_events
        where created_at < now() - interval '90 days';
    $$
);