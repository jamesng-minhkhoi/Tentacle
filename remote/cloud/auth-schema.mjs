// Separate AUTH_DB. Never store raw tokens, private keys, Mac access.json or password hashes.
export const authMigrations=[[
 "CREATE TABLE auth_device(device_id TEXT PRIMARY KEY,owner_sub TEXT NOT NULL,revoked_at INTEGER)",
 "CREATE TABLE auth_token(jti TEXT PRIMARY KEY,device_id TEXT NOT NULL REFERENCES auth_device(device_id),issuer TEXT NOT NULL,audience TEXT NOT NULL,kid TEXT NOT NULL,issued_at INTEGER NOT NULL,expires_at INTEGER NOT NULL CHECK(expires_at>issued_at AND expires_at-issued_at<=900),revoked_at INTEGER)",
 "CREATE TABLE auth_product_grant(device_id TEXT NOT NULL REFERENCES auth_device(device_id),product_id TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('reader','editor')),revoked_at INTEGER,PRIMARY KEY(device_id,product_id))",
 "CREATE INDEX auth_token_device ON auth_token(device_id,revoked_at)"
]];
