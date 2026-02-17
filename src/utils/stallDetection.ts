import { type Session } from '@/types/session';

/**
 * Default threshold in minutes for considering a session stalled
 */
export const DEFAULT_STALL_THRESHOLD_MINUTES = 5;

/**
 * List of model name patterns that are excluded from stall detection.
 * These models are known to have longer processing times.
 */
export const EXCLUDED_MODELS = ['llama'];

/**
 * Check if a model should be excluded from stall detection
 * @param model - The model name to check
 * @returns True if the model is excluded from stall detection
 */
export function isExcludedModel(model: string): boolean {
  const modelLower = model.toLowerCase();
  return EXCLUDED_MODELS.some(excluded => modelLower.includes(excluded.toLowerCase()));
}

/**
 * Check if a session is potentially stalled based on its last update time.
 * 
 * A session is considered stalled if:
 * - It hasn't been updated in more than the threshold minutes (default: 5)
 * - AND the model is not in the excluded list (e.g., llama models)
 * 
 * @param session - The session to check
 * @param thresholdMinutes - Minutes since last update to consider stalled (default: 5)
 * @returns True if the session is considered stalled
 */
export function isStalled(
  session: Session,
  thresholdMinutes: number = DEFAULT_STALL_THRESHOLD_MINUTES
): boolean {
  // Excluded models are never considered stalled
  if (isExcludedModel(session.model)) {
    return false;
  }

  const now = Date.now();
  const updatedAt = new Date(session.updatedAt).getTime();
  const diffMs = now - updatedAt;
  const diffMinutes = diffMs / (1000 * 60);

  return diffMinutes > thresholdMinutes;
}

/**
 * Get the stall duration in minutes for a session
 * @param session - The session to check
 * @returns Minutes since last update, or 0 if session is not stalled
 */
export function getStallDuration(session: Session): number {
  const now = Date.now();
  const updatedAt = new Date(session.updatedAt).getTime();
  const diffMs = now - updatedAt;
  return Math.max(0, Math.floor(diffMs / (1000 * 60)));
}

/**
 * Partition sessions into stalled and active groups
 * @param sessions - Array of sessions to partition
 * @param thresholdMinutes - Stall threshold in minutes (default: 5)
 * @returns Object with stalledSessions and activeSessions arrays
 */
export function partitionSessions(
  sessions: Session[],
  thresholdMinutes: number = DEFAULT_STALL_THRESHOLD_MINUTES
): { stalledSessions: Session[]; activeSessions: Session[] } {
  const stalledSessions: Session[] = [];
  const activeSessions: Session[] = [];

  for (const session of sessions) {
    if (isStalled(session, thresholdMinutes)) {
      stalledSessions.push(session);
    } else {
      activeSessions.push(session);
    }
  }

  return { stalledSessions, activeSessions };
}
