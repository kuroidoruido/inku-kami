import { Injectable } from '@angular/core';
import { ClockPort } from '../domain/ports/clock.port.ts';

/** The system clock. */
@Injectable()
export class SystemClockAdapter extends ClockPort {
  override now(): Date {
    return new Date();
  }
}
