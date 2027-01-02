import { objects,withRows,manifest } from "./schema.mjs";
// Exact historical source is preserved separately in archive. Serving candidate never imports
// old leases, approval batches, runner/provider state or outward action authorization.
const archiveOnly=["lock","batch","autopilots","runners","autopilot_runs","run_steps","step_attempts","artifacts","approvals","outward_actions","setting"];
export function quarantine(snapshot){
 const runtime=structuredClone(snapshot);
 const omitted={},sourceManifest=manifest(snapshot);
 for(const table of archiveOnly){
  omitted[table]=sourceManifest.tables[table];
  withRows(runtime,table,[]);
 }
 // Exact version seed is needed for future independently authorized fixture work, but no run exists.
 const versions=objects(snapshot,"prompt_versions").filter(v=>v.id==="preview-v1"&&v.provider==="fake");
 omitted.prompt_versions={source:sourceManifest.tables.prompt_versions,kept:versions.length};
 if(versions.length!==1)throw Error("missing required preview schema seed");
 withRows(runtime,"prompt_versions",versions);
 // Cloud never uses Mac product folders for scanning/writing. Preserve them in exact archive only.
 withRows(runtime,"product",objects(snapshot,"product").map(p=>({...p,folder_path:""})));
 return {runtime,omitted,dispatchEnabled:false};
}
