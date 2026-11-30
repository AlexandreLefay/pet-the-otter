// ——— Le plan que la loutre cache. Chaque grande marée en rend un morceau (corps, ailerons, cap) ;
// à la fin, on lit ce que chaque achat devient.

const BODY = 'M150 208 V96 C150 70 176 44 190 26 C204 44 230 70 230 96 V208 Z M190 118 m-17 0 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0 M150 160 H230 M150 182 H230'
const FINS = 'M150 150 L112 214 L150 206 M230 150 L268 214 L230 206 M166 208 L160 232 H182 L178 208 M202 208 L198 232 H220 L214 208'
const COURSE = 'M206 22 C250 -2 312 8 340 44'

/** `parts` : morceaux retrouvés (0 à 3) ; `draw` : il se trace sous nos yeux. */
export function PlanDrawing({ parts, labels = false, draw = false }: { parts: number; labels?: boolean; draw?: boolean }) {
  return (
    <svg className={'plan' + (draw ? ' plan--draw' : '')} viewBox="0 0 400 260" fill="none" stroke="#1b1a18" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-label={`plan : ${parts} morceau${parts > 1 ? 'x' : ''} sur 3`}>
      <path className="plan__sheet" d="M10 14 L388 8 L392 248 L14 252 Z" fill="#fffdf8" />
      {/* les morceaux qui manquent : le papier est déchiré */}
      {parts < 3 && <path d="M280 10 L262 50 L284 82 L258 128 L282 168 L262 208 L280 250 L392 248 L388 8 Z" fill="#e6e2da" stroke="none" />}
      {parts < 2 && <path d="M12 130 L60 144 L104 126 L148 146 L150 252 L14 252 Z M230 146 L262 128 L282 168 L262 208 L280 250 L228 251 Z" fill="#e6e2da" stroke="none" />}
      {parts > 0 && <path className="plan__ink" d={BODY} pathLength={1} />}
      {parts > 1 && <path className="plan__ink plan__ink--2" d={FINS} pathLength={1} />}
      {parts > 2 && <>
        <path className="plan__ink plan__ink--3" d={COURSE} strokeDasharray="7 8" />
        <circle className="plan__star" cx={348} cy={54} r={9} fill="#1b1a18" stroke="none" />
      </>}
      {labels && (
        <g className="plan__labels" fontFamily="IBM Plex Mono, monospace" fontSize={13} fill="#1b1a18" stroke="none">
          <text x={244} y={88}>toit du casino</text>
          <text x={240} y={124}>phare</text>
          <text x={276} y={196}>parasols</text>
          <text x={22} y={136}>roues du moulin</text>
          <text x={222} y={240} fontSize={12}>un milliard de galets</text>
        </g>
      )}
    </svg>
  )
}
