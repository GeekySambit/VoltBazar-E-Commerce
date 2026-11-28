// Original drawings used until you upload real product photos from the admin panel.
const INK = '#16182b';

function shade(hex, amount) {
  const n = parseInt((hex || '#3a4256').slice(1), 16);
  const mix = (c) => Math.round(amount > 0 ? c + (255 - c) * amount : c * (1 + amount));
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

// Each drawing receives the product colour plus a lighter and a darker shade of it.
const DRAW = {
  phone: (c, l, d) => (
    <>
      <rect x="62" y="22" width="76" height="156" rx="15" fill={d} />
      <rect x="66" y="26" width="68" height="148" rx="12" fill={c} />
      <path d="M66 120 134 56v106a12 12 0 0 1-12 12H78a12 12 0 0 1-12-12Z" fill={l} opacity=".45" />
      <rect x="86" y="32" width="28" height="8" rx="4" fill={INK} />
    </>
  ),
  tablet: (c, l, d) => (
    <>
      <rect x="35" y="32" width="130" height="136" rx="12" fill={d} />
      <rect x="42" y="39" width="116" height="122" rx="6" fill={c} />
      <path d="M42 130 128 39h30v36L74 161H48a6 6 0 0 1-6-6Z" fill={l} opacity=".35" />
      <circle cx="100" cy="35.5" r="1.8" fill={l} />
    </>
  ),
  laptop: (c, l, d) => (
    <>
      <rect x="36" y="46" width="128" height="88" rx="8" fill={d} />
      <rect x="42" y="52" width="116" height="76" rx="3" fill={c} />
      <path d="M42 128 110 52h48v76Z" fill={l} opacity=".35" />
      <path d="M16 136h168l-6 11a8 8 0 0 1-7 4H29a8 8 0 0 1-7-4Z" fill="#aab0bd" />
      <rect x="84" y="136" width="32" height="5" rx="2.5" fill="#7d8494" />
    </>
  ),
  headphones: (c, l, d) => (
    <>
      <path d="M48 112V92a52 52 0 0 1 104 0v20" fill="none" stroke={d} strokeWidth="11" strokeLinecap="round" />
      <rect x="32" y="102" width="38" height="62" rx="19" fill={c} />
      <rect x="130" y="102" width="38" height="62" rx="19" fill={c} />
      <rect x="60" y="108" width="14" height="50" rx="7" fill={d} />
      <rect x="126" y="108" width="14" height="50" rx="7" fill={d} />
      <rect x="40" y="114" width="7" height="26" rx="3.5" fill={l} opacity=".6" />
    </>
  ),
  earbuds: (c, l, d) => (
    <>
      <rect x="48" y="104" width="104" height="66" rx="28" fill={c} stroke={d} strokeWidth="2" />
      <path d="M48 128h104" stroke={d} strokeWidth="2.5" />
      <circle cx="100" cy="145" r="3.5" fill={d} />
      {[[68, -1], [132, 1]].map(([x, s]) => (
        <g key={x} transform={`rotate(${s * 14} ${x} 60)`}>
          <rect x={x - 7} y="48" width="14" height="48" rx="7" fill={d} />
          <circle cx={x - s * 5} cy="48" r="18" fill={c} stroke={d} strokeWidth="2" />
          <circle cx={x - s * 10} cy="44" r="7" fill={INK} opacity=".55" />
        </g>
      ))}
    </>
  ),
  speaker: (c, l, d) => (
    <>
      <rect x="26" y="68" width="148" height="70" rx="35" fill={c} />
      <ellipse cx="42" cy="103" rx="15" ry="31" fill={d} />
      <ellipse cx="158" cy="103" rx="15" ry="31" fill={d} />
      {[0, 1, 2].map((r) => [0, 1, 2, 3, 4, 5, 6].map((x) => (
        <circle key={`${r}-${x}`} cx={70 + x * 10} cy={93 + r * 11} r="2.4" fill={l} opacity=".65" />
      )))}
      <rect x="82" y="60" width="36" height="9" rx="4.5" fill={d} />
    </>
  ),
  watch: (c, l, d) => (
    <>
      <path d="M72 66 78 22h44l6 44ZM72 134l6 44h44l6-44Z" fill={c} />
      <rect x="55" y="55" width="90" height="90" rx="28" fill={d} />
      <rect x="62" y="62" width="76" height="76" rx="22" fill={INK} />
      <circle cx="100" cy="100" r="28" fill="none" stroke={l} strokeWidth="6" strokeDasharray="120 60" strokeLinecap="round" transform="rotate(-90 100 100)" />
      <path d="M100 84v16l12 8" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <rect x="144" y="82" width="7" height="22" rx="3" fill={c} />
    </>
  ),
  tv: (c, l, d) => (
    <>
      <rect x="14" y="42" width="172" height="102" rx="6" fill={INK} />
      <rect x="18" y="46" width="164" height="94" rx="3" fill={c} />
      <path d="M18 140 70 84l34 30 30-40 48 52v14Z" fill={d} />
      <circle cx="150" cy="68" r="11" fill={l} />
      <path d="M62 144 52 164M138 144l10 20" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  camera: (c, l, d) => (
    <>
      <rect x="66" y="48" width="52" height="24" rx="6" fill={d} />
      <rect x="28" y="64" width="144" height="94" rx="14" fill={c} />
      <rect x="28" y="64" width="34" height="94" rx="14" fill={d} />
      <circle cx="108" cy="111" r="38" fill={INK} />
      <circle cx="108" cy="111" r="27" fill={d} />
      <circle cx="108" cy="111" r="15" fill={INK} />
      <circle cx="99" cy="102" r="6" fill={l} />
      <circle cx="154" cy="80" r="5" fill="#ffc531" />
    </>
  ),
  console: (c, l, d) => (
    <>
      <rect x="62" y="24" width="76" height="144" rx="14" fill={c} stroke={d} strokeWidth="2" />
      <rect x="92" y="24" width="16" height="144" fill={INK} />
      <path d="M92 40v110" stroke="#4f7cff" strokeWidth="2" />
      <rect x="70" y="140" width="14" height="4" rx="2" fill={d} />
      <rect x="52" y="168" width="96" height="9" rx="4.5" fill={d} />
    </>
  ),
  gamepad: (c, l, d) => (
    <>
      <path d="M62 62h76c26 0 40 32 42 68 1 22-20 30-33 12l-15-22H68l-15 22c-13 18-34 10-33-12 2-36 16-68 42-68Z" fill={c} stroke={d} strokeWidth="2" />
      <path d="M62 91h22M73 80v22" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      {[[134, 79], [146, 91], [134, 103], [122, 91]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill={INK} />)}
      <rect x="89" y="70" width="22" height="14" rx="4" fill={d} />
    </>
  ),
  mouse: (c, l, d) => (
    <>
      <path d="M100 28c32 0 50 28 50 70s-18 76-50 76-50-34-50-76 18-70 50-70Z" fill={c} />
      <path d="M100 28v58M52 86c30 12 66 12 96 0" stroke={d} strokeWidth="3" fill="none" />
      <rect x="93" y="46" width="14" height="28" rx="7" fill={INK} />
      <path d="M64 70c4-18 13-28 24-33" stroke={l} strokeWidth="5" fill="none" strokeLinecap="round" />
    </>
  ),
  keyboard: (c, l, d) => (
    <>
      <rect x="16" y="64" width="168" height="76" rx="12" fill={c} />
      {[0, 1, 2].map((r) => Array.from({ length: 10 - (r % 2) }, (_, x) => (
        <circle key={`${r}-${x}`} cx={32 + x * 15.1 + (r % 2) * 7.5} cy={81 + r * 17} r="5.8" fill={x === 0 && r === 0 ? '#ffc531' : l} />
      )))}
      <rect x="58" y="127" width="84" height="8" rx="4" fill={d} />
    </>
  ),
  powerbank: (c, l, d) => (
    <>
      <rect x="58" y="30" width="84" height="144" rx="18" fill={c} />
      <rect x="82" y="38" width="16" height="6" rx="3" fill={INK} />
      <rect x="106" y="38" width="16" height="6" rx="3" fill={INK} />
      <path d="M106 76 82 112h17l-5 28 26-40h-18Z" fill="#ffc531" />
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={82 + i * 12} cy="156" r="3" fill={i < 3 ? '#7ee0a8' : d} />)}
      <rect x="66" y="48" width="6" height="90" rx="3" fill={l} opacity=".35" />
    </>
  ),
  charger: (c, l, d) => (
    <>
      <path d="M82 66V34M118 66V34" stroke="#9aa1af" strokeWidth="11" strokeLinecap="round" />
      <rect x="55" y="62" width="90" height="100" rx="20" fill={c} stroke={d} strokeWidth="3" />
      <rect x="85" y="130" width="30" height="11" rx="5.5" fill={INK} />
      <rect x="64" y="72" width="8" height="64" rx="4" fill={l} />
    </>
  ),
  drive: (c, l, d) => (
    <>
      <rect x="48" y="48" width="104" height="118" rx="16" fill={c} />
      <circle cx="132" cy="68" r="8" fill={INK} />
      <rect x="62" y="136" width="52" height="8" rx="4" fill={l} />
      <rect x="62" y="150" width="32" height="5" rx="2.5" fill={d} />
      <path d="M48 110 108 48h28L48 140Z" fill={l} opacity=".25" />
    </>
  ),
  router: (c, l, d) => (
    <>
      {[44, 76, 124, 156].map((x, i) => (
        <path key={x} d={`M${x} 124 ${x + (i < 2 ? -12 : 12)} 46`} stroke={d} strokeWidth="8" strokeLinecap="round" />
      ))}
      <rect x="24" y="114" width="152" height="42" rx="12" fill={c} />
      {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={74 + i * 13} cy="136" r="3" fill={i === 4 ? '#ffc531' : '#7ee0a8'} />)}
    </>
  ),
};

export default function ProductArt({ product, className = '' }) {
  const image = product.images?.[0] || product.image;
  if (image) return <img className={`product-art ${className}`} src={image} alt={product.name} loading="lazy" />;
  const color = product.art?.color || '#3a4256';
  const draw = DRAW[product.art?.type] || DRAW.phone;
  return (
    <svg className={`product-art ${className}`} viewBox="0 0 200 200" role={product.name ? 'img' : undefined} aria-label={product.name || undefined} aria-hidden={product.name ? undefined : true}>
      <ellipse cx="100" cy="181" rx="66" ry="6" fill={INK} opacity=".09" />
      {draw(color, shade(color, 0.45), shade(color, -0.28))}
    </svg>
  );
}
