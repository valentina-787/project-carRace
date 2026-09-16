// helper functions to clean up user input before we use it anywhere

export const MAX_NAME_LEN = 15;

export const COLORS = [
  'red', 'orange', 'yellow', 'green', 'blue', 'indigo', 'violet'
];

const TIME_REGEX = /^\d{1,3}:[0-5]\d$/;

// weird invisible characters people can paste in that we don't want
// (using RegExp() instead of a normal regex so the \u escapes don't get messed up)
const BAD_CHARS = new RegExp(
  '[\\u0000-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u2028\\u2029\\ufeff]',
  'g'
);

// cleans up a name so it's safe to show on screen
export function cleanName(input, fallback = 'Player') {
  if (typeof input !== 'string') return fallback;
  const trimmed = input.replace(BAD_CHARS, '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, MAX_NAME_LEN);
}

// makes sure the color is actually one we support, otherwise default to red
export function checkColor(color) {
  return COLORS.includes(color) ? color : 'red';
}

// makes sure a finish time string looks like "1:23" before we trust it
export function checkTimeFormat(value) {
  if (typeof value !== 'string') return null;
  return TIME_REGEX.test(value) ? value : null;
}
