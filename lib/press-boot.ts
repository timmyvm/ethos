/**
 * The press before the page has woken up: inlined in the head by the root
 * layout, so the first screen's button goes down on the first tap even while
 * its code is still loading. components/press/PressRoot.tsx takes over, and
 * says so with `window.__press`.
 *
 * A plain module, for the reason lib/theme-boot.ts gives.
 */
export const pressBootScript = `
(function(){try{
  var k=null,t=0,S="a[href],button,summary,[role='button'],label[data-press]";
  function up(){var e=k;k=null;if(e)setTimeout(function(){e.removeAttribute('data-down')},Math.max(0,95-(Date.now()-t)))}
  addEventListener('pointerdown',function(e){
    if(window.__press||!e.isPrimary||e.button)return;
    var b=e.target.closest&&e.target.closest(S);
    if(!b||b.disabled||b.getAttribute('aria-disabled')==='true')return;
    k=b;t=Date.now();b.setAttribute('data-down','');
  },{capture:true,passive:true});
  addEventListener('pointerup',up,{capture:true,passive:true});
  addEventListener('pointercancel',up,{capture:true,passive:true});
}catch(e){}})();
`;
