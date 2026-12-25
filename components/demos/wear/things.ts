/**
 * What there is to put on Demos: each thing drawn once, in the rig's own units (rig.ts:
 * 420 by 450, his middle at x 200, his eyes at y 163 and x 146 and 254, his nose at 200 200),
 * flat, one base, one shade, one small light. Nothing here knows React or a phone, so the
 * rig, a test and a server can all read it.
 *
 * They are sold in the Shop for coins (lib/shop.ts has the names and the prices), and each
 * goes to one place on him, so he can have six on at once and never two hats. No drawing
 * names anything inside itself: there may be any number of him on a page.
 */

/** Where a thing goes. `record` is not on him: it is what his records are pressed in. */
export const PLACES = ["head", "eyes", "lip", "neck", "ears", "record"] as const;
export type Place = (typeof PLACES)[number];

/** These are ledger keys (`shop:wear_beanie`), written down when somebody buys one, so they never change. */
export type WearId = "wear_moustache" | "wear_glasses" | "wear_bowtie" | "wear_beanie" | "wear_scarf" | "wear_phones" | "wear_hat" | "wear_vinyl";

export interface Thing {
  place: Place;
  /** what is drawn of it in that place, as the inside of an <svg>. A record has none. */
  on: string;
  /** the part of the rig's grid it fills, x, y, wide and tall: what a picture of it by itself shows */
  box: string;
  /** what is only seen of it when he is not in it: the back of a scarf */
  behind?: string;
  /** headphones only: round his neck, in a pose that has none on his ears */
  round?: string;
  /** headphones only: the colour of the lead he finds the end of (`unplugged`) */
  lead?: string;
  /** a record only: what it is pressed in, and the grooves nobody has cut yet (`--vinyl` and `--ghost`, lib/groove.ts) */
  vinyl?: readonly [disc: string, ghost: string];
}

const MOUSTACHE = `<g transform="translate(200 226) rotate(-4)"><path d="M0-1C7-3 13-9 21-13C36-20 47-12 55-3C62 4 72 3 74-7C75-13 82-13 83-7C86 13 73 23 57 22C42 21 28 17 16 11C9 8 4 6 0 5Z" fill="#2A1310"/><path d="M0-1C-7-3-13-9-21-13C-36-20-47-12-55-3C-62 4-72 3-74-7C-75-13-82-13-83-7C-86 13-73 23-57 22C-42 21-28 17-16 11C-9 8-4 6 0 5Z" fill="#2A1310"/><path d="M-46-4C-40-10-31-11-22-6M24-6C31-10 37-9 43-4" fill="none" stroke="#6B4033" stroke-width="5" stroke-linecap="round"/></g>`;
const GLASSES = `<path d="M106 149L67 138M294 149L333 138" fill="none" stroke="#3B1D12" stroke-width="11"/><path d="M155 128.200L168.500 134.700L122.500 190.300L113 177.500ZM263 128.200L276.500 134.700L230.500 190.300L221 177.500Z" fill="#fff" fill-opacity=".3"/><path d="M185 154Q200 141 215 154" fill="none" stroke="#3B1D12" stroke-width="11"/><g fill="none" stroke="#3B1D12" stroke-width="12"><circle cx="146" cy="163" r="42"/><circle cx="254" cy="163" r="42"/></g><path d="M106.500 149A42 42 0 0 1 131 124M214.500 149A42 42 0 0 1 239 124" fill="none" stroke="#80503A" stroke-width="4" stroke-linecap="round"/>`;
const BOWTIE = `<g transform="translate(200 291) rotate(-6)"><path d="M6-8C18-20 33-29 45-29C51-29 52-22 52 0C52 22 51 29 45 29C33 29 18 20 6 8ZM-6-8C-18-20-33-29-45-29C-51-29-52-22-52 0C-52 22-51 29-45 29C-33 29-18 20-6 8Z" fill="#2B66FF"/><path d="M6 2C22 3 38 7 52 14C51 26 50 29 45 29C33 29 18 20 6 8ZM-6 2C-22 3-38 7-52 14C-51 26-50 29-45 29C-33 29-18 20-6 8Z" fill="#1C49C4"/><path d="M19-7Q28-12 37-13M-19-7Q-28-12-37-13" fill="none" stroke="#1C49C4" stroke-width="5" stroke-linecap="round"/><rect x="-15" y="-16" width="30" height="32" rx="11" fill="#1C49C4"/><rect x="-15" y="-16" width="25" height="26" rx="10" fill="#5B8AFF"/></g>`;
const BEANIE = `<path d="M98 86C94 32 142-7 200-7C260-7 306 32 302 86Z" fill="#1F6B57"/><path d="M226-4C272 4 305 36 302 86H268C275 44 258 12 226-4Z" fill="#185543"/><path d="M135 68C134 38 148 18 168 4M169 60C167 36 175 16 188 0M202 58V-3M236 60C238 38 231 16 217-1M268 66C270 42 259 20 238 7" fill="none" stroke="#185543" stroke-width="6" stroke-linecap="round"/><path d="M113 54C116 32 131 15 149 6" fill="none" stroke="#2C8A71" stroke-width="7" stroke-linecap="round"/><path d="M104 68Q200 40 296 68Q312 73 311 89Q310 106 293 103Q200 78 107 103Q90 106 89 89Q88 73 104 68Z" fill="#2C8A71"/><path d="M296 68Q312 73 311 89Q310 106 293 103Q282 100 270 97.500Q284 84 280 63.500Z" fill="#1F6B57"/><path d="M118 68L121 95M144 62L146 89M171 58L172 85M200 56.500V83.500M229 58L228 85M256 62L254 89M282 68L279 95" fill="none" stroke="#1F6B57" stroke-width="6" stroke-linecap="round"/>`;
const SCARF = `<path d="M134 417l-2 13M143.500 419l-1 14M153 420v14M162.500 420l1 13M171.500 419l2 12" fill="none" stroke="#FFF3E3" stroke-width="6.500" stroke-linecap="round"/><path d="M177 320L175.9 324.2L175.2 328.5L174.8 333.2L174.7 338.1L174.8 343.3L175.1 348.8L175.4 354.5L175.8 360.4L176.2 366.5L176.5 372.7L176.7 379L176.8 385.4L176.7 391.9L176.5 398.4L176 404.9L175.4 411.5L174.6 418L173.5 424.4L130.5 415.6L131.7 410.4L132.7 405.2L133.7 400L134.4 394.7L135 389.4L135.5 384L135.8 378.6L136.1 373L136.2 367.4L136.3 361.6L136.3 355.6L136.4 349.4L136.6 343.1L137 336.4L137.7 329.5L138.9 322.4L140.6 315.2L143 308Z" fill="#FFF3E3"/><path d="M174.9 332.5L174.7 337.8L174.8 343.3L175.1 349.2L136.4 349.9L136.6 343.1L137 336L137.8 328.6ZM176.4 370.2L176.7 376.9L176.8 383.8L176.8 390.7L135.1 388.4L135.6 382.6L135.9 376.8L136.1 370.8ZM175.1 413.8L174.7 417.4L174.1 420.9L173.5 424.4L130.5 415.6L131.1 412.7L131.8 409.9L132.4 407Z" fill="#1C2F6E"/><path d="M177 320L175.9 324.2L175.2 328.5L174.8 333.2L174.7 338.1L174.8 343.3L175.1 348.8L175.4 354.5L175.8 360.4L176.2 366.5L176.5 372.7L176.7 379L176.8 385.4L176.7 391.9L176.5 398.4L176 404.9L175.4 411.5L174.6 418L173.5 424.4L165.4 422.8L166.4 416.5L167.3 410.3L168 404L168.5 397.7L168.8 391.4L169 385.1L169 378.9L168.8 372.7L168.6 366.6L168.3 360.6L168 354.7L167.7 348.9L167.6 343.3L167.6 337.8L167.8 332.5L168.3 327.4L169.2 322.5L170.5 317.7Z" fill="#2A1310" fill-opacity=".16"/><path d="M145.5 246.4L138.9 255.4L136.1 263.9L137 271.3L141.9 278.6L150.4 285.2L161.3 290.4L173.5 293.9L186.6 295.9L200 296.5L213.4 295.9L226.5 293.9L238.7 290.4L249.6 285.2L258.1 278.6L263 271.3L263.9 263.9L261.1 255.4L254.5 246.4L277.5 225.6L288.4 240.7L294.7 260.5L291.9 282.5L280.5 300.1L265.5 311.9L249.4 319.5L233 324.2L216.4 326.7L200 327.5L183.6 326.7L167 324.2L150.6 319.5L134.5 311.9L119.5 300.1L108.1 282.5L105.3 260.5L111.6 240.7L122.5 225.6Z" fill="#FFF3E3"/><path d="M136.7 260.7L136 264.3L136.1 267.7L136.9 270.9L107.7 281.3L105.3 271.6L105.1 261.6L106.9 252.2ZM145 281.5L149 284.4L153.5 287L158.4 289.2L146.5 317.9L139.3 314.5L132.2 310.5L125.4 305.6ZM176.4 294.4L182.2 295.4L188.1 296L194 296.4L192.8 327.4L185.4 326.9L178.1 326.1L170.7 324.9ZM213.8 295.8L219.7 295.1L225.5 294.1L231.1 292.8L239 322.7L231.6 324.5L224.3 325.8L216.9 326.7ZM248 286.2L252.3 283.5L256.1 280.5L259.3 277.4L282.9 297.5L276.7 303.8L270 309L263 313.3ZM264 266.6L263.8 263.2L262.9 259.5L261.2 255.6L288.6 241L292.2 249.3L294.5 258.5L295 268.4Z" fill="#1C2F6E"/><path d="M129.2 231.6L119.5 245L114.2 261.5L116.5 279.2L126 293.9L139.1 304.1L153.7 311L168.9 315.4L184.4 317.8L200 318.5L215.6 317.8L231.1 315.4L246.3 311L260.9 304.1L274 293.9L283.5 279.2L285.8 261.5L280.5 245L270.8 231.6L277.5 225.6L288.4 240.7L294.7 260.5L291.9 282.5L280.5 300.1L265.5 311.9L249.4 319.5L233 324.2L216.4 326.7L200 327.5L183.6 326.7L167 324.2L150.6 319.5L134.5 311.9L119.5 300.1L108.1 282.5L105.3 260.5L111.6 240.7L122.5 225.6Z" fill="#2A1310" fill-opacity=".16"/><path d="M152.1 243.1L147.1 248.8L145.8 252.4L146.7 254.8L151.4 259.2L159.1 263.3L168.5 266.4L178.6 268.4L189.2 269.6L200 270L210.8 269.6L221.4 268.4L231.5 266.4L240.9 263.3L248.6 259.2L253.3 254.8L254.2 252.4L252.9 248.8L247.9 243.1L268.1 220.9L278.5 233.2L284.2 252L278 271.9L265.6 283.9L252.4 291L239.2 295.4L226 298.1L213 299.5L200 300L187 299.5L174 298.1L160.8 295.4L147.6 291L134.4 283.9L122 271.9L115.8 252L121.5 233.2L131.9 220.9Z" fill="#FFF3E3"/><path d="M146.8 249.3L145.9 251.5L145.8 252.7L146.1 253.8L118.9 266.5L115.9 255.5L116.8 244.1L120.7 234.6ZM154.6 261.1L159 263.2L163.9 265L169 266.5L161.5 295.6L154.5 293.5L147.5 290.9L140.4 287.5ZM187.2 269.5L193 269.8L198.7 270L204.5 269.9L205.4 299.9L198.5 300L191.6 299.8L184.7 299.4ZM223.3 268.1L228.7 267L233.9 265.7L238.9 264L249.5 292.1L242.4 294.5L235.4 296.3L228.4 297.7ZM251.7 256.7L253.5 254.5L254.2 253.1L254.2 252.1L284.1 249L283.2 260.5L278.8 270.6L272.6 278.2Z" fill="#1C2F6E"/><path d="M137.7 227.4L128.9 237.7L124.5 252.1L129.2 266.9L139.3 276.7L151 282.9L163.1 287L175.3 289.5L187.7 290.9L200 291.3L212.3 290.9L224.7 289.5L236.9 287L249 282.9L260.7 276.7L270.8 266.9L275.5 252.1L271.1 237.7L262.3 227.4L268.1 220.9L278.5 233.2L284.2 252L278 271.9L265.6 283.9L252.4 291L239.2 295.4L226 298.1L213 299.5L200 300L187 299.5L174 298.1L160.8 295.4L147.6 291L134.4 283.9L122 271.9L115.8 252L121.5 233.2L131.9 220.9Z" fill="#2A1310" fill-opacity=".16"/>`;
const PHONES_ON = `<path d="M62 150C52 2 348 2 338 150" fill="none" stroke="#8A5A34" stroke-width="22" stroke-linecap="round"/><path d="M83 90C109 20 291 20 317 90" fill="none" stroke="#C08A58" stroke-width="6" stroke-linecap="round"/><g transform="translate(70 160)"><path d="M-12-62C-44-58-58-32-58 0C-58 32-44 58-12 62Z" fill="#8A5A34"/><path d="M-58 0C-58 32-44 58-12 62V48C-34 42-45 28-50 6Q-54 1-58 0Z" fill="#6B4426"/><rect x="-24" y="-64" width="46" height="128" rx="23" fill="#DFC9AC"/><rect x="-24" y="-64" width="35" height="128" rx="17.500" fill="#F6E9DA"/></g><g transform="translate(330 160)"><path d="M12-62C44-58 58-32 58 0C58 32 44 58 12 62Z" fill="#8A5A34"/><path d="M42-44C49-36 52-20 50 0C47 26 34 42 12 48V62C44 58 58 32 58 0C58-18 53-34 42-44Z" fill="#6B4426"/><rect x="-22" y="-64" width="46" height="128" rx="23" fill="#DFC9AC"/><rect x="-22" y="-64" width="35" height="128" rx="17.500" fill="#F6E9DA"/></g>`;
const PHONES_ROUND = `<path d="M112 264C120 334 280 334 288 264" fill="none" stroke="#8A5A34" stroke-width="21" stroke-linecap="round"/><path d="M130 295C152 319 200 323 230 316" fill="none" stroke="#C08A58" stroke-width="5" stroke-linecap="round"/><g transform="translate(109 272) rotate(15) scale(.68)"><path d="M-12-62C-44-58-58-32-58 0C-58 32-44 58-12 62Z" fill="#8A5A34"/><path d="M-58 0C-58 32-44 58-12 62V48C-34 42-45 28-50 6Q-54 1-58 0Z" fill="#6B4426"/><rect x="-24" y="-64" width="46" height="128" rx="23" fill="#DFC9AC"/><rect x="-24" y="-64" width="35" height="128" rx="17.500" fill="#F6E9DA"/></g><g transform="translate(291 272) rotate(-15) scale(.68)"><path d="M12-62C44-58 58-32 58 0C58 32 44 58 12 62Z" fill="#8A5A34"/><path d="M42-44C49-36 52-20 50 0C47 26 34 42 12 48V62C44 58 58 32 58 0C58-18 53-34 42-44Z" fill="#6B4426"/><rect x="-22" y="-64" width="46" height="128" rx="23" fill="#DFC9AC"/><rect x="-22" y="-64" width="35" height="128" rx="17.500" fill="#F6E9DA"/></g>`;
const HAT = `<g transform="rotate(-7 200 60)"><path d="M130 64L135 14C136 5 142 2 152 1C184-3 216-3 248 1C258 2 264 5 265 14L270 64Z" fill="#35313B"/><path d="M236 0C258 1 264 5 265 14L270 64H243Z" fill="#26232B"/><path d="M149 12C180 8 218 8 248 11.500" fill="none" stroke="#5C5666" stroke-width="5" stroke-linecap="round"/><path d="M130 64L132.500 38Q200 29 267.500 38L270 64Z" fill="#2B66FF"/><path d="M246 35.500L267.500 38L270 64H243Z" fill="#1C49C4"/><path d="M86 67C86 56 95 53 106 52C166 43 234 43 294 52C305 53 314 56 314 67C314 78 304 82 293 80C234 68 166 68 107 80C96 82 86 78 86 67Z" fill="#46414E"/><path d="M294 52C305 53 314 56 314 67C314 78 304 82 293 80C282 78 272 76 260 74.500C278 69 288 61 294 52Z" fill="#35313B"/></g>`;

/** The far side of the scarf, which his neck is in the way of. */
const SCARF_BACK = `<path d="M126 246C140 214 260 214 274 246L258 262C240 240 160 240 142 262Z" fill="#D9C2A2"/><path d="M156 229L166 224L172 245L163 249ZM196 222.500H214L213 243.500L196 243.200ZM240 226L250 232L240 250L231 246Z" fill="#14224F"/>`;

/** A record of theirs, held up in both his paws, and it is in whatever their records are in. */
export const RECORD = `<circle cx="200" cy="342" r="84" fill="var(--vinyl,#2A2523)"/><g fill="none" stroke="var(--ghost,#403937)" stroke-width="3.500"><circle cx="200" cy="342" r="74"/><circle cx="200" cy="342" r="64"/><circle cx="200" cy="342" r="54"/><circle cx="200" cy="342" r="44"/></g><path d="M146.500 300.500A67.700 67.700 0 0 1 171 280.800" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/><circle cx="200" cy="342" r="30" fill="#F6EEE3"/><circle cx="200" cy="342" r="5.500" fill="var(--vinyl,#2A2523)"/>`;

export const WEAR: Record<WearId, Thing> = {
  wear_moustache: { place: "lip", on: MOUSTACHE, box: "112 190 176 76" },
  wear_glasses: { place: "eyes", on: GLASSES, box: "64 112 272 104" },
  wear_bowtie: { place: "neck", on: BOWTIE, box: "136 250 128 82" },
  wear_beanie: { place: "head", on: BEANIE, box: "86 -10 228 118" },
  wear_scarf: { place: "neck", on: SCARF, box: "106 220 188 216", behind: SCARF_BACK },
  wear_phones: { place: "ears", on: PHONES_ON, box: "10 34 380 192", round: PHONES_ROUND, lead: "#8A5A34" },
  wear_hat: { place: "head", on: HAT, box: "78 -10 246 102" },
  wear_vinyl: { place: "record", on: "", box: "116 258 168 168", vinyl: ["#16224f", "#2c3b78"] },
};

export const isWear = (id: string): id is WearId => id in WEAR;

/**
 * What goes in each place on him, ready to be put into a drawing. An empty string is nothing
 * there.
 *
 *   neck    over his trunk, under his face and under any arm that crosses in front
 *   round   the same place, only where the pose has no headphones on his ears
 *   ears    in place of the blue headphones, where a pose has them
 *   lip     over his face, in the head's own group
 *   eyes    over that, over an eye that is shut too
 *   head    over all of it, the inner edge of his ears and the headphones' band with it, and not where he has the hard hat on
 */
export interface Dressed { neck: string; round: string; ears: string; lip: string; eyes: string; head: string }

/** Nothing on him at all. */
export const BARE: Dressed = { neck: "", round: "", ears: "", lip: "", eyes: "", head: "" };

/** What a list of things comes to on him. Two for one place: the later one. */
export function dressed(ids: readonly WearId[]): Dressed {
  if (!ids.length) return BARE;
  const on: Dressed = { ...BARE };
  for (const id of ids) {
    const { place, on: drawn, round = "" } = WEAR[id];
    if (place === "record") continue;
    on[place] = drawn;
    if (place === "ears") on.round = round;
  }
  /* the big headphones hang round his neck only where nothing else is on it */
  if (on.neck) on.round = "";
  return on;
}
