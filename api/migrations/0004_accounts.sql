-- Conversations started per user per day (the free plan allows a set number).
alter table usage add column scenes integer not null default 0;

-- What each user has paid for, as last reported by the store (RevenueCat). Free users have no row.
create table accounts (
  user_id      text primary key,
  pro_until    text not null default '',    -- ISO time the paid plan runs to; '' when there is none
  credits_used integer not null default 0,  -- top-up voice replies already spent
  checked_at   text not null default ''     -- when the store was last asked
) without rowid;

-- Voice top-ups, one row per store transaction, so each is counted exactly once.
create table purchases (
  id      text primary key,
  user_id text not null
) without rowid;
create index purchases_user on purchases (user_id);
