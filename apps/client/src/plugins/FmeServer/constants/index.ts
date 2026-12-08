export const POLLING_INTERVAL = 5000;

// Tells the backend's FME proxy which map a request comes from, so that it can
// check that the requested product is available to the user in that map.
export const FME_MAP_HEADER = "X-Hajk-Map";

export const FME_FAIL_MESSAGES = ["ABORTED", "FME_FAILURE", "JOB_FAILURE"];

export const FME_SUCCESS_MESSAGES = ["SUCCESS"];

export const FME_DONE_STATUSES = [
  ...FME_FAIL_MESSAGES,
  ...FME_SUCCESS_MESSAGES,
] as const;
