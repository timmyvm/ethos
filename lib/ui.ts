/**
 * Class strings for the few places that cannot be a component of the kit
 * (components/press/Key.tsx): a label over a file picker, a link in a server
 * page. Everywhere else a tap is `<Key>` or `<KeyLink>`.
 *
 * They live here and not in a component because a "use client" module hands a
 * server page a reference instead of a string.
 */

/** The one tap on a page. */
export const ACTION_CLASS = "key";
/** The same on a coloured ground, cut from white. */
export const ACTION_TONAL_CLASS = "key key-card";
/** The way on is the key itself: no arrow, no other shape. */
export const ACTION_ARROW_CLASS = "key";
/** A key that cannot be pressed yet looks it by itself (`disabled`, `aria-disabled`). */
export const DISABLED_CLASS = "";
/** A tap that cannot work yet ("Sends at 3:40 pm"): the key, already down. Give it `aria-disabled`. */
export const WAITING_TAP_CLASS = "key key-waiting";

/** Somewhere to type. 18px, so iOS never zooms the page into it. */
export const INPUT_CLASS = "field";
export const INPUT_ANSWER_CLASS = "field";
