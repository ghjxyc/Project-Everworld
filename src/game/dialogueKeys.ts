/**
 * Phase 15-A: maps a KeyboardEvent.code to a zero-based dialogue choice index.
 * Supports both the top-row digits and the numeric keypad (1-9 only).
 */
export function dialogueChoiceIndexFromCode(code: string): number | null {
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  if (!match) return null;
  return Number(match[1]) - 1;
}

/**
 * Phase 15-A: whether a pointer click on a dialogue choice should be ignored
 * because the choices were rendered less than `armDelayMs` ago (prevents a
 * rapid double-click used to advance text from selecting an option).
 */
export function isDialogueChoiceArmed(shownAt: number, now: number, armDelayMs: number): boolean {
  if (!Number.isFinite(shownAt) || shownAt <= 0) return true;
  return now - shownAt >= armDelayMs;
}
