/**
 * A task's name as cards and lists show it: it starts with a capital however
 * it was typed. The saved title is left alone, and so are names such as
 * "iPhone" that have a capital of their own in the first word.
 */
export function taskTitle(title: string): string {
  const [first = ''] = title;
  const [word = ''] = title.split(/\s/, 1);
  return /\p{Lu}/u.test(word) ? title : first.toUpperCase() + title.slice(first.length);
}
