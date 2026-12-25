/**
 * The number that stood in the Log last, and the recording it was. A recording that has just landed
 * drops all the phone was holding, and until it is read again the page would have a hole where the
 * number was: so it is this one that stands there, and rolls over to the new one. Only this visit,
 * only its own account, and never one that has been deleted: with every recording it goes as well
 * (lib/clear-phone.ts).
 */
import { withoutDeleted } from "./going";
import type { Caption } from "./log";
import { phoneAccount } from "./phone-session";

export interface LastInLog { id: string; number: string; caption: Caption }

let last: (LastInLog & { of: string | null }) | null = null;
export const holdLast = (it: LastInLog): void => { last = { ...it, of: phoneAccount() }; };
export const lastInLog = (): LastInLog | null => (last && last.of === phoneAccount() && withoutDeleted([{ id: last.id }]).length ? last : null);
export const forgetLast = (): void => { last = null; };
