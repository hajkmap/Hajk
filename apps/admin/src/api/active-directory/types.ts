/** Whether the backend looks users up in AD (AD_LOOKUP_ACTIVE in its .env). */
export interface ActiveDirectoryStatus {
  lookupActive: boolean;
}

/** Whether the cache was flushed; false while the lookup is off. */
export interface ActiveDirectoryFlush {
  flushed: boolean;
}
