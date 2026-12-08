-- Natural-voice replies used. Per user the period is a month ("2026-12");
-- the row with user_id '*' counts everyone together per day ("2026-12-08").
create table voice_usage (
  user_id text not null,
  period  text not null,
  replies integer not null,
  primary key (user_id, period)
) without rowid;
