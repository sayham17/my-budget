-- Grant required schema and table privileges to authenticated users.
-- Row Level Security (RLS) remains enabled on all tables and enforces auth.uid() = user_id.

begin;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

commit;
