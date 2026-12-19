/* Framework-independent Selah Seed launch screen. */
(function (global) {
  "use strict";
  const DURATION = 2400;
  const PLANT = '<div class="selah-splash__plant" aria-hidden="true"><div class="selah-splash__halo"></div><div class="selah-splash__ground"></div><div class="selah-splash__seed"></div><div class="selah-splash__stem"></div><div class="selah-splash__leaf selah-splash__low"></div><div class="selah-splash__leaf selah-splash__left"></div><div class="selah-splash__leaf selah-splash__top"></div></div>';
  const MARKUP = '<div class="selah-splash__center">'+PLANT+'<div class="selah-splash__name">Selah Seed</div><div class="selah-splash__tagline">Pause. Reflect. Grow.</div></div>';
  function render(target, overlay = false) {
    const el = document.createElement("div");
    el.className = "selah-splash"+(overlay ? " is-overlay" : "");
    el.setAttribute("role","img");
    el.setAttribute("aria-label","Selah Seed. Pause. Reflect. Grow.");
    el.innerHTML = MARKUP;
    target.appendChild(el);
    return el;
  }
  function replay(el) {
    el.classList.remove("is-playing");
    void el.offsetWidth;
    el.classList.add("is-playing");
  }
  let active = null;
  function launch({ duration = DURATION } = {}) {
    if(active) return active.done;
    const el = render(document.body, true);
    const reduced = global.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const abort = new AbortController();
    // Readiness never extends the splash indefinitely; the existing app owns its loading/error UI.
    const wait = reduced ? 0 : Math.max(0, Math.min(Number(duration) || DURATION, 5000));
    const state = { el, abort, done:null };
    active = state;
    const finish = async () => {
      if (abort.signal.aborted) return;
      el.classList.add("is-exiting");
      if (!reduced) await new Promise(r => setTimeout(r,180));
      el.remove();
      if(active === state) active = null;
    };
    replay(el);
    state.done = new Promise(resolve=>{
      const id = setTimeout(()=>finish().then(resolve),wait);
      abort.signal.addEventListener("abort",()=>{clearTimeout(id);el.remove();if(active===state)active=null;resolve();},{once:true});
    });
    return state.done;
  }
  function dismiss(){ if(active) active.abort.abort(); }
  global.SelahSeedSplash = Object.freeze({render,replay,launch,dismiss,duration:DURATION});
})(window);
