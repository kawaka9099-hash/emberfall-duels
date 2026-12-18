// Code-drawn card art: one small inline SVG scene per card, built from
// shapes in the card's element colours. No image files anywhere.

import { ELEMENTS } from "./cards.js";

function sky(el, extra = "") {
  return `<rect width="100" height="72" fill="${el.dark}"/>
    <circle cx="78" cy="16" r="10" fill="${el.color}" opacity="0.85"/>
    <path d="M0 64 Q25 54 50 62 T100 60 V72 H0 Z" fill="#000" opacity="0.28"/>${extra}`;
}

const SCENES = {
  imp: (el) => sky(el, `<circle cx="50" cy="40" r="13" fill="${el.color}"/><path d="M40 30 L34 16 L46 26 M60 30 L66 16 L54 26" fill="#ffd9a0"/><circle cx="45" cy="39" r="2.4" fill="#20100a"/><circle cx="55" cy="39" r="2.4" fill="#20100a"/><path d="M44 48 Q50 52 56 48" stroke="#20100a" stroke-width="2.4" fill="none"/>`),
  knight: (el) => sky(el, `<path d="M50 12 L66 24 V46 Q66 60 50 66 Q34 60 34 46 V24 Z" fill="#d8dde6"/><path d="M50 12 V66 M34 34 H66" stroke="${el.color}" stroke-width="5"/><path d="M50 4 L56 14 H44 Z" fill="${el.color}"/>`),
  golem: (el) => sky(el, `<rect x="32" y="24" width="36" height="34" rx="7" fill="#6b5546"/><rect x="22" y="30" width="12" height="26" rx="5" fill="#59453a"/><rect x="66" y="30" width="12" height="26" rx="5" fill="#59453a"/><circle cx="44" cy="38" r="3" fill="${el.color}"/><circle cx="56" cy="38" r="3" fill="${el.color}"/><path d="M38 52 L48 46 L56 54 L64 48" stroke="${el.color}" stroke-width="3" fill="none"/>`),
  phoenix: (el) => sky(el, `<path d="M50 58 Q30 44 18 18 Q38 26 46 40 Q50 22 62 10 Q64 30 58 42 Q74 30 86 32 Q70 52 50 58Z" fill="${el.color}"/><circle cx="52" cy="44" r="6" fill="#ffd9a0"/>`),
  bolt: (el) => sky(el, `<path d="M56 4 L30 42 H47 L40 68 L72 28 H54 Z" fill="#ffe08a" stroke="${el.color}" stroke-width="3"/>`),
  sprite: (el) => sky(el, `<circle cx="50" cy="38" r="14" fill="#cfeffb"/><path d="M38 32 Q18 20 14 36 Q28 42 38 40 M62 32 Q82 20 86 36 Q72 42 62 40" fill="${el.color}" opacity="0.8"/><circle cx="45" cy="37" r="2.2" fill="#0d2c3d"/><circle cx="55" cy="37" r="2.2" fill="#0d2c3d"/>`),
  oracle: (el) => sky(el, `<circle cx="50" cy="34" r="17" fill="#eaf7ff"/><path d="M28 62 Q50 40 72 62 L72 70 H28Z" fill="${el.color}"/><circle cx="50" cy="34" r="7" fill="${el.dark}"/><circle cx="50" cy="34" r="3" fill="#fff"/>`),
  serpent: (el) => sky(el, `<path d="M8 56 Q28 30 48 50 T92 34" stroke="${el.color}" stroke-width="11" fill="none" stroke-linecap="round"/><circle cx="90" cy="32" r="8" fill="${el.color}"/><circle cx="92" cy="30" r="2" fill="#06222f"/><path d="M84 24 L78 12 M92 23 L92 10" stroke="#cfeffb" stroke-width="3"/>`),
  rain: (el) => sky(el, `<ellipse cx="50" cy="22" rx="26" ry="12" fill="#eaf7ff"/><g stroke="${el.color}" stroke-width="3.4" stroke-linecap="round"><path d="M32 40 L28 54"/><path d="M48 42 L44 58"/><path d="M64 40 L60 54"/></g><path d="M50 58 l3 6 h-6Z" fill="#7ee2a8"/>`),
  wave: (el) => sky(el, `<path d="M6 60 Q20 24 52 22 Q84 20 78 46 Q74 60 58 56 Q70 44 58 36 Q40 28 34 52 Q30 64 6 60Z" fill="${el.color}"/><circle cx="30" cy="30" r="4" fill="#eaf7ff"/><circle cx="70" cy="16" r="3" fill="#eaf7ff"/>`),
  cub: (el) => sky(el, `<circle cx="50" cy="42" r="16" fill="#8a5a33"/><circle cx="36" cy="28" r="7" fill="#8a5a33"/><circle cx="64" cy="28" r="7" fill="#8a5a33"/><circle cx="44" cy="40" r="2.4" fill="#1c1208"/><circle cx="56" cy="40" r="2.4" fill="#1c1208"/><ellipse cx="50" cy="49" rx="6" ry="4.4" fill="#d9b98c"/><path d="M30 58 Q50 48 70 58" stroke="${el.color}" stroke-width="4" fill="none"/>`),
  dryad: (el) => sky(el, `<path d="M50 66 V34" stroke="#6b4a2a" stroke-width="7"/><circle cx="50" cy="26" r="17" fill="${el.color}"/><circle cx="36" cy="34" r="11" fill="${el.color}" opacity="0.8"/><circle cx="64" cy="34" r="11" fill="${el.color}" opacity="0.8"/><circle cx="45" cy="25" r="2" fill="#12331a"/><circle cx="55" cy="25" r="2" fill="#12331a"/>`),
  treant: (el) => sky(el, `<path d="M42 68 L46 36 H54 L58 68Z" fill="#5d4128"/><path d="M46 40 L26 24 M54 40 L74 22" stroke="#5d4128" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="24" r="19" fill="${el.color}"/><circle cx="44" cy="23" r="2.6" fill="#0f2b15"/><circle cx="56" cy="23" r="2.6" fill="#0f2b15"/><path d="M44 32 Q50 35 56 32" stroke="#0f2b15" stroke-width="2.4" fill="none"/>`),
  snare: (el) => sky(el, `<circle cx="50" cy="40" r="20" fill="none" stroke="${el.color}" stroke-width="5"/><path d="M34 28 L26 16 M50 20 L50 6 M66 28 L74 16 M32 52 L20 58 M68 52 L80 58" stroke="${el.color}" stroke-width="4" stroke-linecap="round"/>`),
  growth: (el) => sky(el, `<path d="M50 68 V40" stroke="${el.color}" stroke-width="5"/><path d="M50 48 Q28 48 24 28 Q46 28 50 48 M50 40 Q72 40 76 20 Q54 20 50 40" fill="${el.color}"/>`),
  pupil: (el) => sky(el, `<path d="M50 8 L57 28 L78 28 L61 41 L67 62 L50 49 L33 62 L39 41 L22 28 L43 28Z" fill="#ffe9a8" stroke="${el.color}" stroke-width="3"/><circle cx="45" cy="38" r="2.2" fill="#3a2a05"/><circle cx="55" cy="38" r="2.2" fill="#3a2a05"/>`),
  archer: (el) => sky(el, `<path d="M34 8 Q62 36 34 64" stroke="#d9c8ff" stroke-width="5" fill="none"/><path d="M34 8 V64" stroke="#fff" stroke-width="2"/><path d="M20 36 H66 M66 36 L56 29 M66 36 L56 43" stroke="${el.color}" stroke-width="4.4" fill="none"/>`),
  dragon: (el) => sky(el, `<path d="M18 52 Q40 20 66 30 L86 16 L80 36 Q92 44 78 52 Q50 66 18 52Z" fill="${el.color}"/><path d="M44 34 Q34 12 16 10 Q28 28 36 40" fill="#e6dcff"/><circle cx="76" cy="34" r="2.6" fill="#221040"/><path d="M84 44 Q94 48 88 56" stroke="#ffe9a8" stroke-width="4" fill="none"/>`),
  starfall: (el) => sky(el, `<g stroke="#ffe9a8" stroke-width="3.4" stroke-linecap="round"><path d="M24 10 L14 34"/><path d="M52 4 L42 32"/><path d="M80 12 L70 38"/></g><g fill="#fff"><circle cx="13" cy="38" r="4"/><circle cx="41" cy="36" r="5"/><circle cx="69" cy="42" r="4"/></g>`),
  dawn: (el) => sky(el, `<path d="M22 62 A28 28 0 0 1 78 62Z" fill="#ffe9a8"/><g stroke="${el.color}" stroke-width="4" stroke-linecap="round"><path d="M50 14 V24"/><path d="M24 26 L32 34"/><path d="M76 26 L68 34"/></g><rect x="8" y="62" width="84" height="5" fill="${el.color}"/>`),
};

export function cardArtSvg(card) {
  const el = ELEMENTS[card.element];
  const scene = SCENES[card.art] || SCENES.pupil;
  return `<svg viewBox="0 0 100 72" role="img" aria-label="${card.name} artwork">${scene(el)}</svg>`;
}

export function heroPortraitSvg(side) {
  if (side === "enemy") {
    return `<svg viewBox="0 0 100 100" role="img" aria-label="The Ash Warden">
      <rect width="100" height="100" fill="#2a1408"/>
      <path d="M50 12 Q78 26 76 58 Q74 84 50 92 Q26 84 24 58 Q22 26 50 12Z" fill="#4a2c17"/>
      <path d="M32 34 L22 12 L42 26 M68 34 L78 12 L58 26" fill="#ffb066"/>
      <circle cx="40" cy="52" r="4.4" fill="#ffcf87"/><circle cx="60" cy="52" r="4.4" fill="#ffcf87"/>
      <path d="M38 72 Q50 64 62 72" stroke="#ffcf87" stroke-width="3.4" fill="none"/>
      <path d="M50 30 l4 8 h-8Z" fill="#ff7a3c"/></svg>`;
  }
  return `<svg viewBox="0 0 100 100" role="img" aria-label="Your hero">
    <rect width="100" height="100" fill="#12283d"/>
    <circle cx="50" cy="42" r="24" fill="#f2c99a"/>
    <path d="M26 42 Q28 14 50 14 Q72 14 74 42 Q64 26 50 27 Q36 26 26 42Z" fill="#3d2c1e"/>
    <circle cx="42" cy="43" r="3" fill="#241a10"/><circle cx="58" cy="43" r="3" fill="#241a10"/>
    <path d="M42 56 Q50 61 58 56" stroke="#8a5a33" stroke-width="3" fill="none"/>
    <path d="M24 96 Q30 72 50 72 Q70 72 76 96Z" fill="#2e6ea8"/>
    <path d="M50 74 l4 8 h-8Z" fill="#ffe9a8"/></svg>`;
}

export function cardBackSvg() {
  return `<svg viewBox="0 0 100 140" role="img" aria-label="Face-down card">
    <rect width="100" height="140" rx="9" fill="#33204d"/>
    <rect x="7" y="7" width="86" height="126" rx="7" fill="none" stroke="#b78cff" stroke-width="2.4"/>
    <path d="M50 34 L59 60 L86 60 L64 76 L72 102 L50 86 L28 102 L36 76 L14 60 L41 60Z" fill="#ffcf87"/>
    <circle cx="50" cy="68" r="9" fill="#7a2b12"/></svg>`;
}
