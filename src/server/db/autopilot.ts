export const autopilotMigration = [
  `CREATE TABLE autopilots (id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES product(id), recipe TEXT NOT NULL,
    zone TEXT NOT NULL, at_time TEXT NOT NULL, weekday INTEGER, budget INTEGER NOT NULL CHECK(budget BETWEEN 1 AND 5),
    enabled_at INTEGER, revision INTEGER NOT NULL DEFAULT 0, UNIQUE(product_id,recipe))`,
  "CREATE TABLE runners (id TEXT PRIMARY KEY, status TEXT NOT NULL, seen INTEGER NOT NULL)",
  "CREATE TABLE prompt_versions (id TEXT PRIMARY KEY, provider TEXT NOT NULL CHECK(provider='fake'))",
  "INSERT INTO prompt_versions VALUES ('preview-v1','fake')",
  `CREATE TABLE autopilot_runs (
    id TEXT PRIMARY KEY, job TEXT NOT NULL REFERENCES autopilots(id), slot INTEGER,
    created INTEGER NOT NULL DEFAULT (unixepoch()), dry INTEGER NOT NULL DEFAULT 1 CHECK(dry IN (0,1)),
    state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','waiting','failed','exhausted','done','cancelled')),
    budget INTEGER NOT NULL CHECK(budget BETWEEN 1 AND 5), fence INTEGER NOT NULL DEFAULT 0,
    worker TEXT, expires INTEGER, reason TEXT, output TEXT, digest TEXT, UNIQUE(job,slot))`,
  "CREATE UNIQUE INDEX active_job ON autopilot_runs(job) WHERE state IN ('queued','running','waiting','failed')",
  "CREATE TABLE run_steps (run_id TEXT PRIMARY KEY REFERENCES autopilot_runs(id), version TEXT NOT NULL REFERENCES prompt_versions(id))",
  `CREATE TABLE step_attempts (run_id TEXT REFERENCES run_steps(run_id), fence INTEGER, worker TEXT NOT NULL,
    started INTEGER NOT NULL, ended INTEGER, outcome TEXT, PRIMARY KEY(run_id,fence))`,
  "CREATE TABLE artifacts (run_id TEXT PRIMARY KEY REFERENCES autopilot_runs(id), digest TEXT NOT NULL, body TEXT NOT NULL)",
  "CREATE TABLE approvals (run_id TEXT PRIMARY KEY REFERENCES artifacts(run_id), digest TEXT NOT NULL, approved INTEGER NOT NULL)",
  `CREATE TABLE outward_actions (run_id TEXT PRIMARY KEY REFERENCES approvals(run_id), digest TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK(state IN ('UNKNOWN','verified')))`,
  // Log attempts in the same statement as the guarded update, even on process death.
  `CREATE TRIGGER preview_step AFTER INSERT ON autopilot_runs BEGIN
    INSERT INTO run_steps VALUES (NEW.id,'preview-v1');
  END`,
  `CREATE TRIGGER attempt_started AFTER UPDATE OF fence ON autopilot_runs BEGIN
    UPDATE step_attempts SET ended=OLD.expires,outcome='expired' WHERE run_id=NEW.id AND ended IS NULL;
    INSERT INTO step_attempts VALUES (NEW.id,NEW.fence,NEW.worker,unixepoch(),NULL,NULL);
  END`,
  `CREATE TRIGGER attempt_finished AFTER UPDATE OF state ON autopilot_runs WHEN NEW.state!='running' BEGIN
    UPDATE step_attempts SET ended=unixepoch(),outcome=coalesce(NEW.reason,NEW.state)
      WHERE run_id=NEW.id AND ended IS NULL;
    INSERT INTO artifacts SELECT NEW.id,NEW.digest,NEW.output WHERE NEW.state='done';
  END`,
];
