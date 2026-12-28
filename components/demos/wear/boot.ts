/**
 * What he has on, before the page's own code is here (app/layout.tsx puts this in the head, as
 * the theme's). The server draws Demos with nothing on, because only the phone knows, so a page
 * opened from nothing had him bare and then, all at once, in a hat. Now the page is told first:
 * he is there the moment he is dressed (`data-dressing`, taken off by `useWorn`), and their
 * records are the right colour from the first paint.
 *
 * A plain string, as lib/theme-boot.ts says why. It does not know whose the phone is this
 * time, so what it says is looked at again as soon as the code is here (worn.ts); and where the
 * code never comes he is there all the same, two and a half seconds later.
 */
import { WEAR } from "./things";

const [disc, ghost] = WEAR.wear_vinyl.vinyl!;
export const wornBootScript = `
(function(){try{
  var w = (JSON.parse(localStorage.getItem('ethos.prefs')||'{}')||{}).worn, h = (w && w.has) || [], d = document.documentElement;
  if (h.some(function(id){ return id !== 'wear_vinyl'; })) d.setAttribute('data-dressing', '');
  if (h.indexOf('wear_vinyl') >= 0 && !(w.put && w.put.record === null)) { d.style.setProperty('--vinyl', '${disc}'); d.style.setProperty('--ghost', '${ghost}'); }
}catch(e){}})();
`;
