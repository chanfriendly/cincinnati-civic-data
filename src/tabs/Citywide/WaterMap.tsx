/**
 * Where each treatment plant's water goes. The areas were traced from the Water
 * Works' 2005 report, and the striped places are the ones that report says can
 * get both. Drawn by scripts/build_water_map.py. The lists are the map's key.
 */

import { C } from '../../components/ui/DesignAtoms';
import map from '../../data/waterMap.json';
import { useWidth } from './charts';

const BOLTON = '#dc9d85';
const MILLER = '#d5e3e3';
const [W, H] = map.viewBox;
const at = map.names as unknown as Record<string, [number, number]>;

/** Names on the map: [place, how it's written, whether a phone has room for it] */
const LABELS: Array<[string, string[], boolean]> = [
  ['College Hill', ['College Hill'], true],
  ['Mt. Airy', ['Mt. Airy'], true],
  ['Westwood', ['Westwood'], true],
  ['Colerain Township', ['Colerain', 'Township'], true],
  ['Springfield Township', ['Springfield', 'Township'], true],
  ['Green Township', ['Green', 'Township'], true],
  ['Crosby Township', ['Crosby', 'Township'], false],
  ['Whitewater Township', ['Whitewater', 'Township'], false],
  ['Forest Park', ['Forest Park'], false],
  ['Blue Ash', ['Blue Ash'], false],
  ['Anderson Township', ['Anderson', 'Township'], false],
];
const CITY = new Set(['College Hill', 'Mt. Airy', 'Westwood']);

function Stripes({ id, size }: { id: string; size: number }) {
  return (
    <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width={size} height={size} fill={MILLER} />
      <rect width={size / 2} height={size} fill={BOLTON} />
    </pattern>
  );
}

function Swatch({ fill }: { fill: string }) {
  return (
    <svg className="water-swatch" width="22" height="15" aria-hidden="true">
      <rect width="22" height="15" rx="2" fill={fill} />
    </svg>
  );
}

export default function WaterMap() {
  const { ref, width } = useWidth(700);
  const px = W / width;
  const small = width < 560;
  const size = (small ? 12 : 14) * px;
  return (
    <div className="water-map">
      <div ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto" role="img"
          aria-label="Map of Hamilton County. Bolton’s water usually goes to the northwest of the county. A band along its edge, with College Hill, Mt. Airy and Westwood in the city, can get water from either plant. Miller serves the rest of the city and the south and east.">
          <defs>
            <Stripes id="water-both" size={7 * px} />
            <clipPath id="water-county"><path d={map.county} /></clipPath>
          </defs>
          <path d={map.county} fill="#fff" stroke={C.muted} strokeWidth={px} />
          <path d={map.miller} fill={MILLER} fillRule="evenodd" />
          <path d={map.bolton} fill={BOLTON} fillRule="evenodd" />
          <g fill="url(#water-both)" stroke={C.limestone} strokeWidth={px}>
            {map.either.map((p) => <path key={p.name} d={p.d}><title>{p.name}</title></path>)}
          </g>
          <path d={map.roads} clipPath="url(#water-county)" fill="none" stroke="#fff" strokeWidth={2.4 * px} strokeLinejoin="round" />
          <path d={map.city} fill="none" stroke={C.ink} strokeWidth={1.6 * px} strokeLinejoin="round" />
          <g fontFamily="'Public Sans', sans-serif" fontSize={size} textAnchor="middle" fill={C.ink}
            stroke={C.limestone} strokeWidth={3.4 * px} strokeLinejoin="round" paintOrder="stroke">
            {LABELS.filter(([, , phone]) => phone || !small).map(([place, lines]) => {
              const [spot, y] = at[place];
              const x = small && place === 'Colerain Township' ? spot - 80 : spot;
              return (
                <text key={place} x={x} y={y - ((lines.length - 1) * size) / 2 + size * 0.35} fontWeight={CITY.has(place) ? 600 : 400}>
                  {lines.map((line, i) => <tspan key={line} x={x} dy={i ? size * 1.1 : 0}>{line}</tspan>)}
                </text>
              );
            })}
            <text className="serif" x={600} y={430} fontSize={size * 1.35} fontWeight={500}>Cincinnati</text>
          </g>
        </svg>
      </div>
      <div className="water-key">
        <div>
          <h3><Swatch fill={BOLTON} />Usually Bolton</h3>
          <p>
            Colerain, Crosby, Springfield and Whitewater townships, Miamitown, New Burlington, North
            College Hill, Northgate, Pleasant Run and Venice Gardens
          </p>
        </div>
        <div>
          <h3>
            <svg className="water-swatch" width="22" height="15" aria-hidden="true">
              <defs><Stripes id="water-key-both" size={7} /></defs>
              <rect width="22" height="15" rx="2" fill="url(#water-key-both)" />
            </svg>
            Could be either plant
          </h3>
          <p><b>In the city: College Hill, Mt. Airy and Westwood</b></p>
          <p>
            In the suburbs: Blue Ash, Cheviot, Finneytown, Forest Park, Green Township, Greenhills, Mason, Miami Heights,
            Mt. Healthy, Sharonville, Springdale and Sycamore Township
          </p>
        </div>
        <div>
          <h3><Swatch fill={MILLER} />Usually Miller</h3>
          <p>The rest of the city, and the suburbs to the south and east</p>
        </div>
        <div>
          <h3><Swatch fill="#fff" />Not Water Works customers</h3>
          <p>Places with their own water, such as Harrison, Wyoming, Glendale and Indian Hill</p>
        </div>
      </div>
    </div>
  );
}
