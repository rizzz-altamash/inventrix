export function syncStatus({ issue, blocked, failed, offline, syncing, stale, pending, syncedAt, complete, problem, storageError }) {
  if (issue || blocked) return 'Review required';
  if (storageError || failed) return 'Unavailable';
  if (offline) return 'Offline';
  if (syncing) return 'Syncing';
  if (problem === 'temporary' || problem === 'capacity') return 'Refresh failed';
  if (stale || (syncedAt && !complete)) return 'Stale';
  if (pending) return 'Saved locally';
  return syncedAt ? 'Synced' : 'Loading';
}
