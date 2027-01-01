import { autopilotMigration } from "./autopilot";

/** Append-only list: each entry runs once, in order. Never edit an entry that has shipped. */
export const migrations: string[][] = [
  [
    `CREATE TABLE setting (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
    `CREATE TABLE product (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, folder_path TEXT NOT NULL,
      site_url TEXT, repo_url TEXT, areas TEXT NOT NULL, icon_asset_id TEXT, created_at INTEGER NOT NULL, removed_at INTEGER)`,
    `CREATE TABLE channel (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, service TEXT NOT NULL, name TEXT NOT NULL,
      display_name TEXT NOT NULL, avatar_url TEXT, product_id TEXT, timezone TEXT NOT NULL, schedule TEXT NOT NULL,
      disconnected INTEGER NOT NULL DEFAULT 0, queue_paused INTEGER NOT NULL DEFAULT 0, removed_at INTEGER)`,
    `CREATE TABLE asset (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL, file TEXT, mime TEXT,
      width INTEGER, height INTEGER, text TEXT, source TEXT NOT NULL, used_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL, removed_at INTEGER)`,
    `CREATE TABLE memory_item (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, part TEXT NOT NULL, text TEXT NOT NULL,
      evidence TEXT NOT NULL, created_at INTEGER NOT NULL, removed_at INTEGER)`,
    `CREATE TABLE format (id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, example TEXT NOT NULL, why TEXT NOT NULL,
      has_image INTEGER NOT NULL, source TEXT NOT NULL, created_at INTEGER NOT NULL, removed_at INTEGER)`,
    `CREATE TABLE remix_session (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, format_id TEXT NOT NULL, asset_id TEXT,
      rounds TEXT NOT NULL, learned TEXT NOT NULL, draft_id TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
    `CREATE TABLE draft (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, title TEXT NOT NULL, caption TEXT NOT NULL, media TEXT NOT NULL,
      channel_ids TEXT NOT NULL, format_name TEXT, remix_id TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, removed_at INTEGER)`,
    `CREATE TABLE post (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, product_id TEXT NOT NULL, channel_id TEXT NOT NULL,
      title TEXT NOT NULL, caption TEXT NOT NULL, media TEXT NOT NULL, format_name TEXT, state TEXT NOT NULL, buffer_post_id TEXT UNIQUE,
      due_at INTEGER, sent_at INTEGER, error TEXT, url TEXT, metrics TEXT NOT NULL DEFAULT '{}', metrics_at INTEGER, created_at INTEGER NOT NULL)`,
    `CREATE INDEX post_by_product ON post (product_id, state, due_at)`,
    `CREATE TABLE metric_day (post_id TEXT NOT NULL, day TEXT NOT NULL, metrics TEXT NOT NULL, PRIMARY KEY (post_id, day))`,
  ],
  [
    `CREATE TABLE search_day (product_id TEXT NOT NULL, source TEXT NOT NULL, metric TEXT NOT NULL, day TEXT NOT NULL, value REAL NOT NULL,
      PRIMARY KEY (product_id, source, metric, day))`,
  ],
  // Growth became three modules, so a product without a website or an app can switch those off.
  [`UPDATE product SET areas = replace(areas, '"growth"', '"posts","website","mobile"')`],
  // Replaces icon_asset_id, which was never filled in.
  [`ALTER TABLE product ADD COLUMN icon TEXT`],
  // Threads: the parts after the first, channels that get them as one post, and what the owner told Remix.
  [
    `ALTER TABLE draft ADD COLUMN more TEXT NOT NULL DEFAULT '[]'`,
    `ALTER TABLE draft ADD COLUMN joined TEXT NOT NULL DEFAULT '[]'`,
    `ALTER TABLE draft ADD COLUMN source TEXT`,
    `ALTER TABLE post ADD COLUMN more TEXT NOT NULL DEFAULT '[]'`,
    `ALTER TABLE post ADD COLUMN joined INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE remix_session ADD COLUMN brief TEXT NOT NULL DEFAULT '{"story":null,"answers":{},"facts":[],"kept":null}'`,
  ],
  // Formats by channel, and Knowledge replaces Taste.
  [
    `ALTER TABLE memory_item ADD COLUMN channel TEXT`,
    `ALTER TABLE format ADD COLUMN channel TEXT NOT NULL DEFAULT 'threads'`,
    `UPDATE memory_item SET part = 'voice' WHERE part = 'taste' AND (text LIKE 'Never use:%' OR text LIKE 'Sounds like%')`,
    `UPDATE memory_item SET part = 'never' WHERE part = 'taste' AND text LIKE 'Never %'`,
    `UPDATE memory_item SET part = 'rule', channel = 'threads' WHERE part = 'taste'`,
    `UPDATE memory_item SET part = 'hook', channel = 'threads' WHERE part = 'pick'`,
    `UPDATE memory_item SET part = 'never' WHERE part = 'context' AND (text LIKE 'Not released%' OR text LIKE '%. Never say %')`,
  ],
  [
    `ALTER TABLE memory_item ADD COLUMN scope TEXT`,
    `ALTER TABLE format ADD COLUMN parts TEXT`,
    `ALTER TABLE format ADD COLUMN edited INTEGER NOT NULL DEFAULT 0`,
  ],
  [
    `ALTER TABLE product ADD COLUMN knowledge_kind TEXT NOT NULL DEFAULT 'app'`,
    `ALTER TABLE memory_item ADD COLUMN topic TEXT`,
    `ALTER TABLE asset ADD COLUMN topic TEXT`,
    `CREATE TABLE knowledge_topic (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, name TEXT NOT NULL, removed_at INTEGER)`,
    `CREATE UNIQUE INDEX topic_name ON knowledge_topic(product_id, name COLLATE NOCASE) WHERE removed_at IS NULL`,
    `CREATE TABLE release_decision (asset_id TEXT PRIMARY KEY, line_id TEXT)`,
  ],
  // Places to promote products, shared by every product, and where each product stands with each one.
  [
    `CREATE TABLE place (id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL, submit_url TEXT, region TEXT NOT NULL, kind TEXT NOT NULL,
      cost TEXT NOT NULL, barrier TEXT NOT NULL, fits TEXT NOT NULL, audience TEXT, requirements TEXT, rules TEXT, best_format TEXT,
      priority INTEGER NOT NULL, verified TEXT NOT NULL, checked TEXT, added INTEGER NOT NULL DEFAULT 0, removed_at INTEGER)`,
    `CREATE TABLE place_skip (id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT, reason TEXT NOT NULL)`,
    `CREATE TABLE place_use (place_id TEXT NOT NULL, product_id TEXT NOT NULL, state TEXT NOT NULL, posted_at INTEGER, link TEXT, result TEXT,
      text TEXT, updated_at INTEGER NOT NULL, PRIMARY KEY (place_id, product_id))`,
    `ALTER TABLE product ADD COLUMN fits TEXT`,
  ],
  // The app and the `tentacle` command take turns, and a list of posts is approved once.
  [
    `CREATE TABLE lock (key TEXT PRIMARY KEY, owner TEXT NOT NULL, expires_at INTEGER NOT NULL)`,
    `CREATE TABLE batch (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, items TEXT NOT NULL, created_at INTEGER NOT NULL, sent_at INTEGER, outcome TEXT, replaced_by TEXT)`,
  ],
  // Languages: product list/current/provider, rule/format labels & examples, posting hours, draft/post metadata, and asset versions.
  [
    `ALTER TABLE product ADD COLUMN languages TEXT NOT NULL DEFAULT '["en"]'`,
    `ALTER TABLE product ADD COLUMN language TEXT`,
    `ALTER TABLE product ADD COLUMN apple_campaign TEXT`,
    `ALTER TABLE memory_item ADD COLUMN languages TEXT`,
    `ALTER TABLE memory_item ADD COLUMN hours TEXT`,
    `ALTER TABLE format ADD COLUMN languages TEXT`,
    `ALTER TABLE format ADD COLUMN examples TEXT`,
    `ALTER TABLE draft ADD COLUMN language TEXT`,
    `ALTER TABLE draft ADD COLUMN hook TEXT`,
    `ALTER TABLE post ADD COLUMN language TEXT`,
    `ALTER TABLE post ADD COLUMN hook TEXT`,
    `ALTER TABLE asset ADD COLUMN language TEXT`,
    `ALTER TABLE asset ADD COLUMN version_of TEXT`,
    `UPDATE memory_item SET hours = '{"from":"18:00","to":"21:00","zone":null}' WHERE id LIKE 'starter:%:threads:evening' AND hours IS NULL`,
  ],
  autopilotMigration,
];
