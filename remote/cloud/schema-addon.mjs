// Separate additive ledger: never append cloud-only tables to the Mac migrations.
export const cloudMigrations=[[
 "CREATE TABLE cloud_request_log(product_id TEXT NOT NULL,actor_id TEXT NOT NULL,request_key TEXT NOT NULL,fingerprint TEXT NOT NULL,nonce TEXT NOT NULL,status INTEGER NOT NULL,response TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(product_id,actor_id,request_key))",
 "CREATE TABLE cloud_media(asset_id TEXT PRIMARY KEY REFERENCES asset(id),product_id TEXT NOT NULL REFERENCES product(id),object_key TEXT NOT NULL,sha256 TEXT NOT NULL,byte_size INTEGER NOT NULL CHECK(byte_size>0))",
 "CREATE INDEX cloud_media_product ON cloud_media(product_id,object_key)"
]];
