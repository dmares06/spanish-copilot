-- Model calls used per user per day. The row with user_id '*' counts everyone together.
create table usage (
  user_id text not null,
  day     text not null,
  turns   integer not null,
  primary key (user_id, day)
) without rowid;

-- Scene openings, generated once per scenario, language, country and level.
create table scene_starts (
  key   text primary key,
  value text not null
) without rowid;
