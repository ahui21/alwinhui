import { hero } from '../san-diego/js/hero.js';

// The hub's map plays fifty years of presidential races once, the first time it scrolls into view, and stops on 2024.
const el = document.getElementById('hubmap');
hero(el, { compact: true, onUnit: u => location.assign(`san-diego/geography/?place=${encodeURIComponent(u)}#explore`) }).then(h => {
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); h.autoplay(1976) } }, { threshold: 0.2 });
  io.observe(el);
}).catch(e => { console.error(e); el.innerHTML = '<p class="err">The map could not load.</p>' });
