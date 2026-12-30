import { useAsha } from "@/lib/asha/store";

/**
 * Help comes first. On the Help screen, and for a while after she has started a call for help, nothing else speaks
 * or flies about: no reminder over "I'm calling now", no chatter. A reminder held back this way is not marked as
 * said, so it is said once things are calm again.
 */
const HOLD = 10 * 60_000;
let opened = 0;
let called = 0;

/** The Help screen was opened. (Left open and forgotten, it stops holding reminders back after ten minutes.) */
export const helpOpened = () => void (opened = Date.now());
/** She has started a call for help. */
export const helpCalled = () => void (called = Date.now());

export function helpFirst(now = Date.now()) {
  return now - called < HOLD || (useAsha.getState().tab === "sos" && now - opened < HOLD);
}
