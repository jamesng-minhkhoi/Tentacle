import "server-only";
import { UserError } from "./action";
import { getSetting, saveChannels, setSetting } from "./db/products";
import { PublishError, publisher } from "./publisher";
import { secretName, usesStandIn } from "./publisher/http";
import { deleteSecret, writeSecret } from "./secrets";

export type BufferConnection = {
  state: "not-connected" | "connected" | "key-rejected" | "offline";
  checkedAt: number | null;
  /** Plain-language reason, when something is wrong. */
  error: string | null;
};

const none: BufferConnection = { state: "not-connected", checkedAt: null, error: null };

/** Reads the last known state. Does not call Buffer. */
export async function getConnection(): Promise<BufferConnection> {
  const saved = await getSetting("buffer");
  return saved ? JSON.parse(saved) as BufferConnection : none;
}

const save = (connection: BufferConnection) => setSetting("buffer", JSON.stringify(connection));

/** Records how the last call to Buffer went, so every screen can say so. */
export async function noteBuffer(error: PublishError | null) {
  const before = await getConnection();
  if (before.state === "not-connected") return;
  if (!error) return save({ state: "connected", checkedAt: Date.now(), error: null });
  if (error.kind === "unauthorized") return save({ state: "key-rejected", checkedAt: before.checkedAt, error: error.message });
  if (error.kind !== "rejected" && error.kind !== "missing") return save({ state: "offline", checkedAt: before.checkedAt, error: error.message });
}

/** Checks the key with Buffer, stores it in Keychain, then loads channels. Throws UserError when Buffer rejects it. */
export async function connectBuffer(key: string): Promise<{ channels: number }> {
  const clean = key.trim();
  if (!/^[A-Za-z0-9._~+/=-]{10,4096}$/.test(clean)) throw new UserError("That doesn't look like a Buffer API key. Copy it again from Buffer.");
  let channels;
  try {
    channels = await publisher.channels(clean);
  } catch (error) {
    if (error instanceof PublishError) throw new UserError(error.message);
    throw error;
  }
  if (!usesStandIn()) await writeSecret(secretName, clean);
  await saveChannels(channels);
  await save({ state: "connected", checkedAt: Date.now(), error: null });
  return { channels: channels.length };
}

export async function refreshChannels(): Promise<{ channels: number }> {
  try {
    const channels = await publisher.channels();
    await saveChannels(channels);
    await noteBuffer(null);
    return { channels: channels.length };
  } catch (error) {
    if (!(error instanceof PublishError)) throw error;
    await noteBuffer(error);
    throw new UserError(error.message);
  }
}

/** Forgets the key. Posts already in Buffer still go out. */
export async function disconnectBuffer(): Promise<void> {
  if (!usesStandIn()) await deleteSecret(secretName);
  await save(none);
}
