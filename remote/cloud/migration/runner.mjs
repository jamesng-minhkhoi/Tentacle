// Executable offline synthetic runner contract. No DB file opener, credential loader,
// network deployment, CLI flags, real media filesystem loader or activation path.
import { expectedLayout,exportSnapshot,manifest } from "./schema.mjs";
import { validateReferences } from "./references.mjs";
import { assertFixtureBucket,inventory,localMediaRefs,stageObjects } from "./media.mjs";
import { quarantine } from "./quarantine.mjs";
import { assertFixtureTarget,importShadow } from "./import.mjs";

function assertFixtureSource(source,nonce){
 let rows;
 try{rows=source.prepare("SELECT nonce,mode FROM temp.migration_fixture_source_guard").all();}catch{throw Error("fixture-only source guard missing");}
 if(rows.length!==1||rows[0].nonce!==nonce||rows[0].mode!=="synthetic-only")throw Error("fixture-only source guard mismatch");
}
export async function runFixtureMigration({mode,source,migrations,archive,runtime,bucket,nonce,readSyntheticBytes}){
 if(mode!=="synthetic-only"||!source||!Array.isArray(migrations)||!archive||!runtime||archive===runtime||!bucket||typeof readSyntheticBytes!=="function")throw Error("synthetic-only migration required");
 // Verify both inaccessible shadow DBs before opening source transaction or staging anything.
 await assertFixtureTarget(archive,nonce,"archive");
 await assertFixtureTarget(runtime,nonce,"runtime");
 await assertFixtureBucket(bucket,nonce);
 assertFixtureSource(source,nonce);
 const expected=expectedLayout(migrations);
 const snapshot=exportSnapshot(source,expected);
 validateReferences(snapshot);
 const media=await inventory(snapshot,readSyntheticBytes);
 const {runtime:staged,omitted,dispatchEnabled}=quarantine(snapshot);
 validateReferences(staged);
 const runtimeRefs=new Set(localMediaRefs(staged).map(m=>m.ref));
 const runtimeMedia=media.items.filter(m=>runtimeRefs.has(m.ref));
 // Source archive exact. Real object data is not read or uploaded by this fixture runner.
 const archiveStatus=await importShadow(archive,snapshot,expected,migrations,media.items,nonce,"archive");
 // R2 has no cross-store transaction. Verified immutable private keys can be replayed after failure.
 // Do not delete preexisting objects on ambiguous failure: keep shadow inaccessible, reconcile separately.
 const objects=await stageObjects(bucket,media,nonce);
 const runtimeStatus=await importShadow(runtime,staged,expected,migrations,runtimeMedia,nonce,"runtime");
 return {mode,archiveStatus,runtimeStatus,archiveManifest:manifest(snapshot),runtimeManifest:manifest(staged),media:media.items,runtimeMediaCount:runtimeMedia.length,objects,omitted,dispatchEnabled};
}
