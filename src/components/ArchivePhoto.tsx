// 서가의 방 벽에 걸린 개관 기념 사진. 장면 안 액자와, 사진을 살펴볼 때 뜨는 큰 그림에 같이 쓴다.
// 미술관 현관 계단에 세 사람이 서 있는 바랜 흑갈색 사진이다. 하드 모드에서는 단계마다 한 사람씩 긁혀 지워지고,
// 남은 사람은 눈이 비어 이쪽을 본다. 마지막에는 아무도 없고 유리에 손자국만 남는다.
import type { SVGProps } from "react";
import type { Dread } from "./Portrait";

// 사라지는 순서: 오른쪽, 왼쪽, 가운데 (Archive의 그림자가 나오는 순서와 같다)
const PHOTO_LEAVE = [2, 0, 1];

interface Who {
  x: number; // 몸의 가운데
  head: number; // 머리 가운데 높이
  coat: string;
  hair: string;
  kind: "suit" | "dress" | "cap";
}

const PEOPLE: Who[] = [
  { x: 45, head: 39, coat: "#3a3024", hair: "#2a2219", kind: "suit" },
  { x: 77, head: 33, coat: "#6f5f48", hair: "#3b3024", kind: "dress" },
  { x: 109, head: 39, coat: "#4c3f2f", hair: "#8d8068", kind: "cap" },
];

const SKIN = "#d8c7a3";

function Person({ p, stare, grin }: { p: Who; stare: boolean; grin: boolean }) {
  const { x, head: y } = p;
  return (
    <g>
      {/* 몸: 어깨에서 사진 아래까지 */}
      <path
        d={`M${x - 19} 98v-24q0-13 13-15l6-2 6 2q13 2 13 15v24z`}
        fill={p.coat}
      />
      {p.kind === "suit" && (
        <>
          <path d={`M${x - 5} 57l5 9 5-9z`} fill="#e9dfc6" />
          <path d={`M${x - 1.4} 60h2.8l1.2 12-2.6 4-2.6-4z`} fill="#241c14" />
          <path
            d={`M${x - 6} 57l-7 5 9 16M${x + 6} 57l7 5-9 16`}
            fill="none"
            stroke="#221a12"
            strokeWidth="1"
          />
        </>
      )}
      {p.kind === "dress" && (
        <>
          <path d={`M${x - 8} 52q8 9 16 0l3 6q-11 8-22 0z`} fill="#e9dfc6" />
          <circle cx={x} cy="66" r="1.5" fill="#2f261b" />
          <circle cx={x} cy="75" r="1.5" fill="#2f261b" />
        </>
      )}
      {p.kind === "cap" && (
        <>
          <path d={`M${x - 5} 57l5 7 5-7z`} fill="#e9dfc6" />
          <path d={`M${x} 64v34`} stroke="#2a2118" strokeWidth="1" />
          <circle cx={x + 3} cy="72" r="1.1" fill="#221a12" />
          <circle cx={x + 3} cy="82" r="1.1" fill="#221a12" />
        </>
      )}
      {/* 목과 얼굴 */}
      <rect x={x - 3} y={y + 8} width="6" height="8" fill="#bfae8b" />
      <ellipse cx={x} cy={y} rx="8" ry="9.6" fill={SKIN} />
      <path
        d={`M${x - 8} ${y + 1}q8 16 16 0q-2 11-8 11.5q-6-.5-8-11.5z`}
        fill="#b7a583"
        opacity=".55"
      />
      {/* 머리 */}
      {p.kind === "suit" && (
        <path
          d={`M${x - 8.6} ${y - 1}q-1-11 8.6-11.4q9.600.4 8.600 11.400q-3-6-8.600-6q-5.600 0-8.600 6z`}
          fill={p.hair}
        />
      )}
      {p.kind === "dress" && (
        <path
          d={`M${x - 10.5} ${y + 9}q-3-22 10.5-22.5q13.500.5 10.500 22.500q-1-13-4-15q-6 3-13 0q-3 2-4 15z`}
          fill={p.hair}
        />
      )}
      {p.kind === "cap" && (
        <>
          <path
            d={`M${x - 9.5} ${y - 3}q.5-9 9.5-9.500q9 .500 9.500 9.500z`}
            fill="#3a3025"
          />
          <path
            d={`M${x - 12.5} ${y - 2.5}h22q1.500.300 1 2h-23.500z`}
            fill="#2a2118"
          />
          <path
            d={`M${x - 8.4} ${y + 1}q-.6 4 1 6M${x + 8.4} ${y + 1}q.6 4-1 6`}
            stroke={p.hair}
            strokeWidth="1.6"
            fill="none"
          />
        </>
      )}
      {/* 눈과 입. 하드 모드에서 남은 사람은 눈이 비고, 마지막 한 사람은 입이 찢어진다 */}
      {stare ? (
        <>
          <ellipse
            cx={x - 3.2}
            cy={y + 0.5}
            rx="2.300"
            ry="2.700"
            fill="#0c0806"
          />
          <ellipse
            cx={x + 3.2}
            cy={y + 0.5}
            rx="2.300"
            ry="2.700"
            fill="#0c0806"
          />
          <circle cx={x - 3.2} cy={y + 0.6} r=".75" fill="#f6efd9" />
          <circle cx={x + 3.2} cy={y + 0.6} r=".75" fill="#f6efd9" />
          {grin ? (
            <path
              d={`M${x - 5.5} ${y + 4.6}q5.500 5.400 11 0q-5.500 2-11 0z`}
              fill="#0c0806"
            />
          ) : (
            <path
              d={`M${x - 2.6} ${y + 5.6}h5.2`}
              stroke="#0c0806"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          )}
        </>
      ) : (
        <>
          <ellipse
            cx={x - 3.2}
            cy={y + 0.4}
            rx="1.150"
            ry=".9"
            fill="#2a2118"
          />
          <ellipse
            cx={x + 3.2}
            cy={y + 0.4}
            rx="1.150"
            ry=".9"
            fill="#2a2118"
          />
          <ellipse
            cx={x}
            cy={y + 2.6}
            rx="1.500"
            ry="2.200"
            fill="#b09d7a"
            opacity=".6"
          />
          <path
            d={`M${x - 2.6} ${y + 5.6}q2.600 1.500 5.200 0`}
            stroke="#5a4a37"
            strokeWidth=".9"
            fill="none"
            strokeLinecap="round"
          />
          {p.kind === "cap" && (
            <>
              <circle
                cx={x - 3.2}
                cy={y + 0.4}
                r="2.500"
                fill="none"
                stroke="#2a2118"
                strokeWidth=".6"
              />
              <circle
                cx={x + 3.2}
                cy={y + 0.4}
                r="2.500"
                fill="none"
                stroke="#2a2118"
                strokeWidth=".6"
              />
              <path
                d={`M${x - 0.7} ${y + 0.4}h1.4`}
                stroke="#2a2118"
                strokeWidth=".6"
              />
            </>
          )}
        </>
      )}
    </g>
  );
}

/** 사라진 사람의 자리: 인화지가 벗겨진 듯 허옇게 남은 윤곽을 날카롭게 긁은 자국이 덮고, 아래로 한 줄 흘러내린다 */
function Gone({ p, seed }: { p: Who; seed: number }) {
  const { x, head: y } = p;
  const s = seed * 1.7;
  return (
    <g className="left">
      <path
        d={`M${x - 19} 98v-24q0-13 13-15l6-2 6 2q13 2 13 15v24z`}
        fill="#e9dfc4"
        opacity=".62"
      />
      <ellipse cx={x} cy={y} rx="8.4" ry="10" fill="#efe6cc" opacity=".72" />
      <g stroke="#f6efd9" strokeLinecap="round" fill="none">
        <path
          d={`M${x - 11} ${y - 9 + s}l22 17M${x - 10} ${y + 8 - s}l19-18M${x - 12} ${y}l24 2`}
          strokeWidth="1.5"
        />
        <path
          d={`M${x - 15} ${y + 22}l29 14M${x + 14} ${y + 20}l-27 20M${x - 13} ${y + 44}l25 9M${x + 12} ${y + 40}l-22 16`}
          strokeWidth="1.200"
          opacity=".9"
        />
      </g>
      <g stroke="#1a120c" strokeLinecap="round" fill="none" opacity=".75">
        <path
          d={`M${x - 9} ${y - 6}l17 13M${x + 8} ${y - 7}l-15 15`}
          strokeWidth=".6"
        />
      </g>
      <path
        className="photo-bleed"
        d={`M${x - 1 + seed} ${y + 9}q1.500 14 .3 ${30 + seed * 4}`}
        stroke="#7d1208"
        strokeWidth="1.800"
        strokeLinecap="round"
        fill="none"
      />
      <circle
        cx={x - 0.7 + seed}
        cy={y + 40 + seed * 4}
        r="1.700"
        fill="#7d1208"
      />
    </g>
  );
}

// old: 큰 그림에서만 켠다. 살짝 흐리고 입자를 얹어 오래된 인화지처럼 보이게 한다 (장면 안 액자는 장면의 입자를 그대로 받는다)
export default function ArchivePhoto({
  dread = 0,
  uid,
  old = false,
  ...rest
}: { dread?: Dread; uid: string; old?: boolean } & SVGProps<SVGSVGElement>) {
  const gone = PHOTO_LEAVE.slice(0, dread);
  const left = PEOPLE.length - gone.length;
  return (
    <svg viewBox="0 0 154 98" preserveAspectRatio="none" {...rest}>
      <defs>
        <linearGradient id={`${uid}-wall`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#cdbd97" />
          <stop offset="1" stopColor="#a8956f" />
        </linearGradient>
        <radialGradient id={`${uid}-vig`} cx=".5" cy=".46" r=".72">
          <stop offset=".45" stopColor="#1c130b" stopOpacity="0" />
          <stop
            offset="1"
            stopColor="#1c130b"
            stopOpacity={dread >= 2 ? 0.78 : 0.5}
          />
        </radialGradient>
        <linearGradient id={`${uid}-glare`} x1="0" x2="1" y1="0" y2="1">
          <stop offset=".3" stopColor="#fff" stopOpacity="0" />
          <stop offset=".42" stopColor="#fff" stopOpacity=".16" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={`${uid}-soft`} x="0" y="0" width="100%" height="100%">
          <feGaussianBlur stdDeviation=".55" />
        </filter>
        <filter id={`${uid}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="1.150"
            numOctaves="2"
            seed="7"
            result="n"
          />
          <feColorMatrix
            in="n"
            type="matrix"
            values="0 0 0 0 .16  0 0 0 0 .12  0 0 0 0 .08  0 0 0 .9 -.32"
          />
        </filter>
        <clipPath id={`${uid}-clip`}>
          <rect width="154" height="98" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}-clip)`}>
        <g filter={old ? `url(#${uid}-soft)` : undefined}>
          {/* 미술관 현관: 벽, 박공, 기둥 둘, 어두운 문, 계단 */}
          <rect width="154" height="98" fill={`url(#${uid}-wall)`} />
          <path
            d="M14 22l63-17 63 17z"
            fill="#b6a47d"
            stroke="#8a7a5c"
            strokeWidth=".8"
          />
          <rect x="14" y="22" width="126" height="5" fill="#9d8c69" />
          <rect x="57" y="29" width="40" height="52" fill="#3f3427" />
          <path d="M77 29v52" stroke="#2b2219" strokeWidth="1" />
          <rect x="60" y="33" width="14" height="20" fill="#4f4331" />
          <rect x="80" y="33" width="14" height="20" fill="#4f4331" />
          {[24, 122].map((cx) => (
            <g key={cx}>
              <rect x={cx - 5} y="27" width="10" height="54" fill="#d4c5a0" />
              <path
                d={`M${cx - 2.5} 27v54M${cx + 2.5} 27v54`}
                stroke="#a8976f"
                strokeWidth=".7"
              />
              <rect x={cx - 7} y="27" width="14" height="3" fill="#bfae88" />
              <rect x={cx - 7} y="78" width="14" height="3" fill="#bfae88" />
            </g>
          ))}
          <path
            d="M0 81h154M0 87h154M0 93h154"
            stroke="#857555"
            strokeWidth=".8"
          />
          <rect y="81" width="154" height="17" fill="#8f7f5e" opacity=".55" />

          {/* 사람들. 뒤에 선 가운데 사람을 먼저 그린다 */}
          {[1, 0, 2].map(
            (i) =>
              !gone.includes(i) && (
                <Person
                  key={`p${i}`}
                  p={PEOPLE[i]}
                  stare={dread >= 1}
                  grin={left === 1}
                />
              ),
          )}
        </g>
        {gone.map((i) => (
          <Gone key={`g${i}`} p={PEOPLE[i]} seed={i} />
        ))}

        {/* 아래 흰 띠의 글씨. 연도 자리만 바랬다 */}
        <rect
          x="42"
          y="88.500"
          width="70"
          height="8"
          fill="#ece2c6"
          opacity=".93"
        />
        <text
          x="46"
          y="94.800"
          fontFamily="serif"
          fontSize="5.600"
          fill="#3a2f22"
        >
          한빛미술관 개관 기념
        </text>
        <rect x="98" y="89.800" width="12" height="5.400" fill="#d9cdae" />

        {/* 바랜 자국, 긁힌 자국, 가장자리 어둠, 유리 반사 */}
        <g opacity=".5">
          <circle cx="126" cy="14" r="7" fill="#e3d6b4" opacity=".35" />
          <circle cx="18" cy="70" r="5" fill="#8a7755" opacity=".3" />
          <path
            d="M8 6l30 3M118 52l28 9M96 8q8 4 20 2"
            stroke="#efe6cc"
            strokeWidth=".5"
            fill="none"
          />
        </g>
        <rect width="154" height="98" fill={`url(#${uid}-vig)`} />
        {dread >= 1 && (
          <rect width="154" height="98" fill="#2a0c06" opacity={0.08 * dread} />
        )}
        {dread === 3 && (
          <g className="left">
            {/* 유리 안쪽에서 짚은 손자국과 금 */}
            <g fill="#7d1208" opacity=".85">
              <ellipse cx="77" cy="52" rx="8" ry="9.500" />
              <rect
                x="68.500"
                y="34"
                width="3.400"
                height="13"
                rx="1.700"
                transform="rotate(-14 70 40)"
              />
              <rect
                x="73"
                y="31"
                width="3.400"
                height="15"
                rx="1.700"
                transform="rotate(-5 74.500 38)"
              />
              <rect
                x="77.500"
                y="31"
                width="3.400"
                height="15"
                rx="1.700"
                transform="rotate(4 79 38)"
              />
              <rect
                x="82"
                y="34"
                width="3.400"
                height="13"
                rx="1.700"
                transform="rotate(13 83.500 40)"
              />
              <rect
                x="63"
                y="47"
                width="3.400"
                height="10"
                rx="1.700"
                transform="rotate(-52 64.500 52)"
              />
              <path
                d="M76 61q1.500 16 .5 30"
                stroke="#7d1208"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
            </g>
            <path
              d="M154 20l-34 18-10 26-26 34M120 38l22 30"
              stroke="#f6efd9"
              strokeWidth=".6"
              fill="none"
              opacity=".8"
            />
          </g>
        )}
        {old && <rect width="154" height="98" filter={`url(#${uid}-grain)`} />}
        <rect width="154" height="98" fill={`url(#${uid}-glare)`} />
      </g>
    </svg>
  );
}
