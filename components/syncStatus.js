export function syncStatus({ issue, failed, offline, syncing, stale, pending, syncedAt, complete, problem, storageError }) {
  if (issue) return 'Review required';
  if (storageError || failed) return 'Unavailable';
  if (offline) return 'Offline';
  if (syncing) return 'Syncing';
  if (problem === 'temporary' || problem === 'capacity') return 'Refresh failed';
  if (stale || (syncedAt && !complete)) return 'Stale';
  if (pending) return 'Saved locally';
  return syncedAt ? 'Synced' : 'Loading';
}
