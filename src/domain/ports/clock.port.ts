/**
 * Port for the wall clock: the greeting and the PAL-year selection read `now()` through it
 * instead of calling `new Date()`, so tests can fix the time. The system implementation
 * (infrastructure/clock.adapter.ts) is just `new Date()`.
 */
export abstract class ClockPort {
  abstract now(): Date;
}
