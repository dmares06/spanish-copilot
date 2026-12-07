-- The cache now also holds translated vocabulary, so it gets a general name.
-- Content the model produced once and everyone reuses: scene openings ("start:…") and word groups ("vocab:…").
alter table scene_starts rename to generated;
