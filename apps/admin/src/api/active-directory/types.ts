/** The latest flush of what the backend keeps from AD, on any instance. */
export interface ActiveDirectoryFlushRecord {
  at: string;
  /** The name of the user who flushed, as AD knows them. */
  by: string | null;
}

/**
 * Whether the backend looks users up in AD (AD_LOOKUP_ACTIVE in its .env),
 * and its latest flush; null if there has been none or nothing is kept.
 */
export interface ActiveDirectoryStatus {
  lookupActive: boolean;
  lastFlush: ActiveDirectoryFlushRecord | null;
}

/** Whether the cache was flushed; false while the lookup is off. */
export interface ActiveDirectoryFlush {
  flushed: boolean;
  lastFlush: ActiveDirectoryFlushRecord | null;
}
