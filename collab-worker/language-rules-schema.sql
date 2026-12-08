CREATE TABLE IF NOT EXISTS language_rule_revisions (
  version INTEGER PRIMARY KEY,
  rules_json TEXT NOT NULL,
  actor_id TEXT,
  changed_at TEXT NOT NULL,
  change_json TEXT NOT NULL
);

INSERT OR IGNORE INTO language_rule_revisions (version, rules_json, actor_id, changed_at, change_json)
VALUES (1, '{"schema":"checkform-shared-language-rules-v1","version":1,"updatedAt":null,"profiles":{}}', NULL, '2026-12-07T00:00:00.000Z', '{}');
