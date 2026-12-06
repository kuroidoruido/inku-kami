/**
 * French greeting convention: "Bonjour" before 18:00, "Bonsoir" from 18:00 local time
 * (docs/navigation.md §5.8).
 */
export function greetingAt(date: Date): 'Bonjour' | 'Bonsoir' {
  return date.getHours() >= 18 ? 'Bonsoir' : 'Bonjour';
}
