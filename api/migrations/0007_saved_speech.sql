-- Natural-voice audio for lines everyone hears the same way (phrases, words, quiz answers).
-- Made once, then replayed without calling the voice service or using anyone's allowance.
create table saved_speech (
  key   text primary key, -- hash of model, voice, language, speed and text
  audio blob not null
) without rowid;
