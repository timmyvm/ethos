/**
 * The phone's text size, followed (#451, Apple's Dynamic Type).
 *
 * Someone who has turned their iPhone's text up has said how big they
 * need words to be, and every app on the phone answers. Ethos set its
 * type in fixed sizes and did not. It follows now, the way the phone's
 * own Display Zoom does: the page is laid out as a narrower phone and
 * shown larger, so the words, the numbers, the marks and the taps all
 * grow together, and every layout rule the app has (they are written
 * against the width and height of the screen) reads the room it really
 * has. A 390pt iPhone with its text two steps up lays Ethos out at 320
 * and shows it 1.22 times the size: the layout the 320 gates already
 * hold to.
 *
 * How: the viewport tag's `initial-scale`. With no width beside it the
 * browser infers the layout width as device-width / scale, in portrait
 * and landscape alike. The tag is written by the head's boot script
 * before anything is laid out, from the size iOS sets body text at
 * (`font: -apple-system-body` on a probe: 17 at the default, 19, 21 and
 * 23 up the Text Size slider, 28 to 53 under Larger Accessibility
 * Sizes). The app owns the tag: the root layout tells Next to emit no
 * viewport tag of its own, because Next re-inserts its tag on every
 * client navigation and the last tag in the head wins.
 *
 * What it does not do:
 *  - shrink. A text size under the default leaves Ethos as it is drawn:
 *    11px is its floor (#450);
 *  - go past the room there is. The layout never gets narrower than
 *    320, so a 390pt phone tops out at 1.22 and a 430pt one at 1.34,
 *    whatever the slider says;
 *  - change while the app is open. It is read when the page loads; a
 *    new text size is followed the next time Ethos opens. Changing the
 *    viewport of a running page is the part of this that iOS has broken
 *    before, and it is not needed: the switch in Settings opens its page
 *    again (`openAgain`).
 *
 * In the iPhone app the scale is locked where it lands (Timothy, 17 Dec,
 * #832): the tag adds `maximum-scale` at the same scale and
 * `user-scalable=no`, so a pinch, a double tap and a tap into a field
 * with small type zoom nothing, and a phone with its text up still gets
 * Ethos at the size it asks for. The web view honours both (WKWebView
 * keeps `ignoresViewportScaleLimits` off), and capacitor.config.ts
 * `zoomEnabled: false` stops a pinch natively as well. In a browser the
 * page never locks: zooming a website is the reader's (#451).
 *
 * A plain module, never a "use client" one: the root layout inlines the
 * script as a string (see lib/theme-boot.ts for why that matters).
 */

/** The size iOS sets body text at when Text Size is at its default. */
export const BODY_DEFAULT_PX = 17;
/** The narrowest layout the app is cut for. */
export const MIN_LAYOUT_WIDTH = 320;
/** Under this much, the page is left exactly as it is. */
export const ZOOM_FLOOR = 1.03;
/** Where there is room to spare (an iPad), no more than this. */
export const ZOOM_CEILING = 1.5;

/** What the viewport tag says when nothing is followed: the app as it has always been laid out. */
export const VIEWPORT_PLAIN = "width=device-width, initial-scale=1, viewport-fit=cover";

/**
 * The layout width for a body text size on a device `deviceWidth`
 * points across (its narrow side): the device's own width at or under
 * the default size, narrower as the text grows, never under 320.
 */
export function layoutWidthFor(bodyPx: number, deviceWidth: number): number {
  if (!(bodyPx > BODY_DEFAULT_PX) || !(deviceWidth > MIN_LAYOUT_WIDTH)) return deviceWidth;
  const want = Math.min(bodyPx / BODY_DEFAULT_PX, ZOOM_CEILING);
  const width = Math.max(MIN_LAYOUT_WIDTH, Math.round(deviceWidth / want));
  return deviceWidth / width < ZOOM_FLOOR ? deviceWidth : width;
}

/** How much larger the page is shown: device width over layout width, 1 when nothing is followed. */
export function textZoom(bodyPx: number, deviceWidth: number): number {
  const width = layoutWidthFor(bodyPx, deviceWidth);
  return width === deviceWidth ? 1 : Math.round((deviceWidth / width) * 100000) / 100000;
}

/** The iPhone app's user agent, as lib/native.ts `inEthosShell` reads it. */
const APP_AGENT = /\bEthosApp\//;

/**
 * The boot script. Writes the page's one viewport tag, and says the zoom
 * on <html> (`data-text-zoom`) for the code that reads the visual
 * viewport. Kept in step with `layoutWidthFor` above by
 * lib/text-size.test.ts, which runs both on the same inputs.
 *
 * `document.write` only while the page is still being parsed: called
 * later it would replace the document. If the script ever runs late it
 * sets the tag through the DOM instead.
 */
export const textSizeBootScript = `
(function(){
  var plain = '${VIEWPORT_PLAIN}';
  var content = plain, zoom = 1, app = false;
  try { app = ${APP_AGENT}.test((window.navigator && window.navigator.userAgent) || ''); } catch (e) {}
  var p = {};
  /* storage blocked throws at its name, and the phone's text is no smaller for it */
  try { p = JSON.parse(localStorage.getItem('ethos.prefs')||'{}') || {}; } catch (e) {}
  try {
    if (p.followTextSize !== false && window.CSS && CSS.supports && CSS.supports('font','-apple-system-body')) {
      var probe = document.createElement('span');
      probe.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden;pointer-events:none';
      document.documentElement.appendChild(probe);
      var body = parseFloat(getComputedStyle(probe).fontSize);
      document.documentElement.removeChild(probe);
      var device = Math.min(screen.width, screen.height);
      if (body > ${BODY_DEFAULT_PX} && device > ${MIN_LAYOUT_WIDTH}) {
        var want = Math.min(body / ${BODY_DEFAULT_PX}, ${ZOOM_CEILING});
        var width = Math.max(${MIN_LAYOUT_WIDTH}, Math.round(device / want));
        if (device / width >= ${ZOOM_FLOOR}) {
          zoom = Math.round((device / width) * 100000) / 100000;
          content = 'initial-scale=' + zoom + ', viewport-fit=cover';
        }
      }
    }
  } catch (e) { content = plain; zoom = 1; }
  if (app) content += ', maximum-scale=' + zoom + ', user-scalable=no';
  try {
    if (zoom > 1) document.documentElement.setAttribute('data-text-zoom', String(zoom));
    if (document.readyState === 'loading') {
      document.write('<meta name="viewport" data-text-size content="' + content + '">');
    } else {
      var m = document.querySelector('meta[name="viewport"][data-text-size]');
      if (!m) { m = document.createElement('meta'); m.name = 'viewport'; m.setAttribute('data-text-size', ''); document.head.appendChild(m); }
      m.setAttribute('content', content);
    }
  } catch (e) {}
})();
`;

/** The zoom the boot script applied to this page: read off <html>, 1 where there is none. */
export function appliedTextZoom(): number {
  if (typeof document === "undefined") return 1;
  const z = Number(document.documentElement.getAttribute("data-text-zoom"));
  return z > 1 ? z : 1;
}

/**
 * Whether this browser can follow a text size at all: WebKit on an
 * Apple device, which is the one place `-apple-system-body` means
 * anything.
 */
function textSizeFollowed(): boolean {
  try {
    return typeof CSS !== "undefined" && CSS.supports("font", "-apple-system-body");
  } catch {
    return false;
  }
}

/** What this phone's text size asks of Ethos, whether or not it is being followed: nothing, bigger words, or bigger words on a phone that has no room for them. */
export type AskedText = "no" | "grows" | "narrow";
export const askedTextOf = (bodyPx: number, deviceWidth: number): AskedText => (textZoom(bodyPx, deviceWidth) > 1 ? "grows" : bodyPx > BODY_DEFAULT_PX * ZOOM_FLOOR && deviceWidth <= MIN_LAYOUT_WIDTH ? "narrow" : "no");

/**
 * The same, of the phone in their hand. Settings has a row only where it is
 * not "no": a switch that could change nothing is not offered (#446), and one
 * somebody has reason to look for says why it cannot.
 */
export function askedText(): AskedText {
  if (typeof document === "undefined" || !textSizeFollowed()) return "no";
  try {
    const probe = document.createElement("span");
    probe.style.cssText = "font:-apple-system-body;position:absolute;visibility:hidden;pointer-events:none";
    document.documentElement.appendChild(probe);
    const body = parseFloat(getComputedStyle(probe).fontSize);
    probe.remove();
    return askedTextOf(body, Math.min(window.screen.width, window.screen.height));
  } catch {
    return "no";
  }
}

/** In the address of a page that opens itself again: how far down the glass what was pressed stood. */
const STOOD = "stood";

/**
 * Opens this page again in the size it asks for now. A fresh address and never
 * a reload: a browser gives a page it loads again the zoom it had, and a page
 * laid out anew under the old zoom hangs off the edge of the phone.
 */
export function openAgain(pressed: Element | null): void {
  const to = new URL(window.location.href);
  to.searchParams.set(STOOD, String(Math.round((pressed?.getBoundingClientRect().top ?? 0) * appliedTextZoom())));
  window.location.replace(to);
}

/** And once it has: what was pressed is as far down the glass as it was, and the address is the page's own. */
export function cameBack(pressed: Element | null): void {
  const at = new URL(window.location.href), stood = Number(at.searchParams.get(STOOD));
  if (!at.searchParams.has(STOOD)) return;
  at.searchParams.delete(STOOD);
  window.history.replaceState(window.history.state, "", at);
  if (pressed && Number.isFinite(stood)) window.scrollBy(0, pressed.getBoundingClientRect().top - stood / appliedTextZoom());
}
