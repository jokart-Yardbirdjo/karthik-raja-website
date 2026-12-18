// A light deterrent against saving the photographs: no right-click menu, no drag-to-save and no
// long-press "Save image" on SmugMug photos. When someone tries, a short note offers the photo for sale.
// Taps, double-tap to love, swipes and the slideshow flip are untouched: only the context menu,
// drag start and the iOS callout are stopped. A determined visitor can still take a screenshot.
import site from '../data/site.json';

export const photoGuardCss = `img[src*="smugmug.com"]{-webkit-touch-callout:none;-webkit-user-drag:none;user-select:none;-webkit-user-select:none}
.kr-pg{position:fixed;left:50%;bottom:max(22px,env(safe-area-inset-bottom));z-index:2147483000;transform:translate(-50%,12px);opacity:0;pointer-events:none;transition:opacity .25s,transform .25s;
  width:max-content;max-width:min(92vw,440px);box-sizing:border-box;padding:14px 18px;border-radius:12px;background:#171513;color:#ece7de;border:1px solid #3a3733;box-shadow:0 10px 34px rgba(0,0,0,.35);
  font:400 14px/1.45 "Inter",system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center}
.kr-pg.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
.kr-pg b{display:block;font-weight:600;margin-bottom:2px}
.kr-pg a{display:inline-block;margin-top:8px;padding:7px 14px;border-radius:999px;background:#ece7de;color:#171614;font-weight:600;text-decoration:none}`;

export const photoGuardJs = `(function(){
var SHOP=${JSON.stringify(site.shopUrl || '')};
function photo(t){return t&&t.tagName==='IMG'&&/smugmug\\.com/.test(t.currentSrc||t.src||'')?t:null}
function buyOf(im){var b=im.dataset.buy||'';if(!b){var c=im.closest('[data-buy]');if(c)b=c.dataset.buy||''}return b}
var box,hideT,last=0;
function note(im){var now=Date.now();if(now-last<400)return;last=now;
  if(!box){box=document.createElement('div');box.className='kr-pg';box.setAttribute('role','status');document.body.appendChild(box)}
  var b=buyOf(im),url=b||SHOP;box.innerHTML='';
  var t=document.createElement('b');t.textContent='These photographs are protected';box.appendChild(t);
  box.appendChild(document.createTextNode(b?'Love this one? You can buy it as a print or a download.':'Prints and downloads are available in the shop.'));
  if(url){box.appendChild(document.createElement('br'));var a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent=b?'Buy this photo \\u2197':'Visit the shop \\u2197';box.appendChild(a)}
  box.classList.add('on');clearTimeout(hideT);hideT=setTimeout(function(){box.classList.remove('on')},6000)}
document.addEventListener('contextmenu',function(e){var im=photo(e.target);if(!im)return;e.preventDefault();note(im)});
document.addEventListener('dragstart',function(e){var im=photo(e.target);if(!im)return;e.preventDefault();note(im)});
// iOS shows no context menu event, so a still press of about 0.6s on a photo shows the note instead.
var lp=null,x0=0,y0=0;
function stop(){clearTimeout(lp);lp=null}
document.addEventListener('touchstart',function(e){stop();if(e.touches.length!==1)return;var im=photo(e.target);if(!im)return;
  x0=e.touches[0].clientX;y0=e.touches[0].clientY;lp=setTimeout(function(){lp=null;note(im)},600)},{passive:true});
document.addEventListener('touchmove',function(e){if(lp&&(Math.abs(e.touches[0].clientX-x0)>10||Math.abs(e.touches[0].clientY-y0)>10))stop()},{passive:true});
document.addEventListener('touchend',stop,{passive:true});document.addEventListener('touchcancel',stop,{passive:true});
})();`;
