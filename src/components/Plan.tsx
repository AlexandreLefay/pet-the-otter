import { tr } from '../i18n'

// ——— Le plan que la loutre cache. Chaque grande marée en rend un morceau (corps, ailerons, cap).

const BODY = 'M150 208 V96 C150 70 176 44 190 26 C204 44 230 70 230 96 V208 Z M190 118 m-17 0 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0 M150 160 H230 M150 182 H230'
const FINS = 'M150 150 L112 214 L150 206 M230 150 L268 214 L230 206 M166 208 L160 232 H182 L178 208 M202 208 L198 232 H220 L214 208'
const COURSE = 'M206 22 C250 -2 312 8 340 44'

/** `parts` : morceaux retrouvés (0 à 3). */
export function PlanDrawing({ parts }: { parts: number }) {
  return (
    <svg className="plan" viewBox="0 0 400 260" fill="none" stroke="#1b1a18" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-label={tr('plan : {0} morceau{1} sur 3', parts, parts > 1 ? 'x' : '')}>
      <path d="M10 14 L388 8 L392 248 L14 252 Z" fill="#fffdf8" />
      {/* les morceaux qui manquent : le papier est déchiré */}
      {parts < 3 && <path d="M280 10 L262 50 L284 82 L258 128 L282 168 L262 208 L280 250 L392 248 L388 8 Z" fill="#e6e2da" stroke="none" />}
      {parts < 2 && <path d="M12 130 L60 144 L104 126 L148 146 L150 252 L14 252 Z M230 146 L262 128 L282 168 L262 208 L280 250 L228 251 Z" fill="#e6e2da" stroke="none" />}
      {parts > 0 && <path d={BODY} />}
      {parts > 1 && <path d={FINS} />}
      {parts > 2 && <>
        <path d={COURSE} strokeDasharray="7 8" />
        <circle cx={348} cy={54} r={9} fill="#1b1a18" stroke="none" />
      </>}
    </svg>
  )
}
