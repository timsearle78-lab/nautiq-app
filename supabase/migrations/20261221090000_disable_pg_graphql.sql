-- Switch off Supabase's GraphQL API (pg_graphql).
-- NautIQ doesn't use GraphQL; this stops anyone with the public app key
-- from listing table and column names through /graphql/v1.
-- Row data was never exposed (row security still applies).
-- To undo: Database -> Extensions -> pg_graphql -> enable.

drop extension if exists pg_graphql;

-- Check: should return no rows.
select extname from pg_extension where extname = 'pg_graphql';
