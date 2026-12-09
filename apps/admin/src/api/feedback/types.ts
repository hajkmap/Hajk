/** One piece of feedback that a user sent from the Feedback tool in the Client. */
export interface FeedbackEntry {
  id: string;
  /** When the feedback was sent, ISO 8601 */
  timestamp: string;
  /** Name of the map that it was sent from */
  map: string;
  /** Plain text, never render it as HTML */
  message: string;
  context: {
    /** The Client's URL when the feedback was sent */
    anchorUrl: string | null;
    clientVersion: string | null;
    userAgent: string | null;
  };
  /** Only set if FEEDBACK_STORE_AUTH_USER is true in the backend's .env */
  user: string | null;
  answered: boolean;
  answeredAt: string | null;
  answeredBy: string | null;
}

export interface FeedbackStats {
  /** Whether FEEDBACK_ACTIVE is true in the backend's .env */
  active: boolean;
  entryCount: number;
  answeredCount: number;
  unansweredCount: number;
  limits: {
    maxMessageLength: number;
  };
}
