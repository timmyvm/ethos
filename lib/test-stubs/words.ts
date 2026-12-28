/** How many words a line is, as somebody reading it counts them: a number is one, a mark on its own is none. */
export const countWords = (text: string): number => text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
