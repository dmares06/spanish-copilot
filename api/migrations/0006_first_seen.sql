-- The UTC day each user was first seen. On that day the free plan is more generous.
-- Kept when someone deletes their data, like the usage counters, so it is not a way to reset limits.
create table first_seen (
  user_id text primary key,
  day     text not null
) without rowid;
