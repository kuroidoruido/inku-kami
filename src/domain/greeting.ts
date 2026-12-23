/**
 * Greeting convention: "morning" before 18:00, "evening" from 18:00 local time
 * (docs/navigation.md §5.8). The domain manages only message KEYS — the UI resolves
 * `greeting.morning` / `greeting.evening` through the Translate service.
 */
export type GreetingKey = 'greeting.morning' | 'greeting.evening';

export function greetingAt(date: Date): GreetingKey {
  return date.getHours() >= 18 ? 'greeting.evening' : 'greeting.morning';
}
