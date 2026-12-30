namespace Workgraph.ReleaseSync

structure Manifest where
  valid : Bool
  version : Nat
  payload : Nat
  deriving DecidableEq

def prepare (version : Nat) : List Manifest → Option (List Manifest)
  | [] => some []
  | m :: rest =>
    if m.valid then (prepare version rest).map (fun updates => { m with version := version } :: updates)
    else none

def synchronize (version : Nat) (manifests : List Manifest) : List Manifest :=
  (prepare version manifests).getD manifests

theorem failed_preflight_is_unchanged (version : Nat) (manifests : List Manifest)
    (h : prepare version manifests = none) : synchronize version manifests = manifests := by
  simp [synchronize, h]

theorem prepare_exact (version : Nat) (manifests : List Manifest) :
    prepare version manifests =
      if manifests.all Manifest.valid then some (manifests.map (fun m => { m with version := version }))
      else none := by
  induction manifests with
  | nil => rfl
  | cons m rest ih =>
    cases hv : m.valid <;> cases hr : rest.all Manifest.valid <;> simp [prepare, hv, hr, ih]

theorem successful_versions (version : Nat) (manifests updates : List Manifest)
    (h : prepare version manifests = some updates) :
    updates.map Manifest.version = manifests.map (fun _ => version) := by
  rw [prepare_exact] at h
  split at h
  · cases h
    simp [List.map_map, Function.comp_def]
  · contradiction

theorem successful_payloads (version : Nat) (manifests updates : List Manifest)
    (h : prepare version manifests = some updates) :
    updates.map Manifest.payload = manifests.map Manifest.payload := by
  rw [prepare_exact] at h
  split at h
  · cases h
    simp [List.map_map, Function.comp_def]
  · contradiction

end Workgraph.ReleaseSync
