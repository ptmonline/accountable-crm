const firstLetter = (word: string) => Array.from(word)[0] ?? "";

/**
 * The initials shown in the top bar: the first letters of the first and last words of
 * the display name, or the one letter of a one-word name. With no display name, the
 * first letter of the email. Always in capitals.
 */
export function initials(name: string | null, email: string): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return firstLetter(email.trim()).toUpperCase();
  const last = words.length > 1 ? firstLetter(words[words.length - 1]) : "";
  return (firstLetter(words[0]) + last).toUpperCase();
}
