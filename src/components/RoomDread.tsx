// 하드 모드에서 방 화면 전체(장면, 판정, 참고 자료 칸)에 겹치는 핏물 연출.
// 장면 그림이 작아 그림 속 변화만으로는 잘 보이지 않아서, 화면 테두리 위쪽에서 핏물이 맺혀 흘러내리게 한다.
// 단계가 오를수록 핏물이 길고 많아지고 가장자리가 어두워진다. 3단계에서는 손자국이 찍히고 화면이 가끔 꺼진다.
// 누르기를 막지 않게 pointer-events는 끈다. 깜빡임 끄기와 동작 줄이기 설정에서는 움직이지 않는 그림으로 남는다.
import type { Dread } from './Portrait'

type Drip = {
  x: string // 왼쪽 위치
  w: number // 굵기(px)
  len: string // 길이
  ooze: number // 꿈틀대는 움직임의 시작 지연(초)
  drop?: number // 끝에서 방울이 떨어지기 시작하는 지연(초). 없으면 떨어지지 않음
  fall?: number // 방울이 떨어지는 거리(px)
}

const DRIPS: Record<1 | 2 | 3, Drip[]> = {
  // 두 칸 사이 경계선(오른쪽 칸 너비 300px)을 타고 흐르는 줄기는 x가 calc(...)이고, 칸이 위아래로 쌓이는 좁은 화면에서는 숨긴다
  1: [
    { x: '4%', w: 8, len: '24px', ooze: 0 },
    { x: '17%', w: 7, len: '16px', ooze: 3.2 },
    { x: '33%', w: 8, len: '32px', ooze: 1.4 },
    { x: '58%', w: 7, len: '20px', ooze: 2.4 },
    { x: '74%', w: 9, len: '44px', ooze: 0.6 },
    { x: '91%', w: 9, len: '36px', ooze: 1.1 },
  ],
  2: [
    { x: '3%', w: 9, len: '64px', ooze: 0, drop: 1.2, fall: 260 },
    { x: '11%', w: 6, len: '24px', ooze: 3.1 },
    { x: '24%', w: 7, len: '46px', ooze: 1.6 },
    { x: '37%', w: 5, len: '20px', ooze: 4.2 },
    { x: '49%', w: 10, len: '120px', ooze: 0.7, drop: 3.4, fall: 340 },
    { x: '63%', w: 6, len: '34px', ooze: 2.2 },
    { x: 'calc(100% - 300px)', w: 8, len: '150px', ooze: 1.9, drop: 5.6, fall: 300 },
    { x: '86%', w: 6, len: '28px', ooze: 3.6 },
    { x: '95%', w: 9, len: '82px', ooze: 0.4 },
  ],
  3: [
    { x: '1.2%', w: 11, len: 'min(62%, 820px)', ooze: 0 },
    { x: '5%', w: 7, len: '70px', ooze: 2.8, drop: 0.6, fall: 420 },
    { x: '13%', w: 9, len: '118px', ooze: 1.4 },
    { x: '19%', w: 5, len: '36px', ooze: 3.9 },
    { x: '28%', w: 8, len: '96px', ooze: 0.9, drop: 2.6, fall: 380 },
    { x: '36%', w: 6, len: '44px', ooze: 4.4 },
    { x: '44%', w: 11, len: '150px', ooze: 1.8, drop: 4.1, fall: 360 },
    { x: '52%', w: 6, len: '30px', ooze: 2.1 },
    { x: '60%', w: 9, len: '120px', ooze: 0.3, drop: 6.2, fall: 400 },
    { x: 'calc(100% - 302px)', w: 10, len: 'min(78%, 1100px)', ooze: 1.2 },
    { x: '79%', w: 7, len: '60px', ooze: 3.3, drop: 1.9, fall: 330 },
    { x: '87%', w: 9, len: '110px', ooze: 2.5 },
    { x: '93%', w: 6, len: '40px', ooze: 0.8 },
    { x: '98%', w: 10, len: 'min(48%, 640px)', ooze: 1.6, drop: 3.0, fall: 460 },
  ],
}

// 위쪽 테두리에 맺힌 핏방울. 겹친 동그라미가 끈적하게 엉겨 붙어 울퉁불퉁한 띠가 된다
function rimBeads(level: 1 | 2 | 3): { x: number; r: number }[] {
  const n = level === 1 ? 26 : level === 2 ? 44 : 60
  const out: { x: number; r: number }[] = []
  let seed = 7 + level * 31
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let i = 0; i < n; i++) {
    const x = (i / n) * 100 + rnd() * (100 / n)
    out.push({ x, r: (level === 1 ? 3 : level === 2 ? 4 : 5) + rnd() * (level * 2.4) })
  }
  return out
}

export default function RoomDread({ level, calm }: { level: Dread; calm: boolean }) {
  if (!level) return null
  const lv = level as 1 | 2 | 3
  return (
    <div className={`room-dread lv-${lv}${calm ? ' still' : ''}`} aria-hidden="true">
      <svg className="bd-defs" width="0" height="0" focusable="false">
        <defs>
          {/* 흐릿하게 번진 뒤 가장자리를 다시 세워, 줄기와 방울이 엉겨 붙은 액체처럼 보이게 한다 */}
          <filter id="bd-goo" x="-20%" y="-5%" width="140%" height="120%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
          {/* 가는 줄기용: 덜 번지게 해 줄기가 끊기지 않게 한다 */}
          <filter id="bd-goo-s" x="-40%" y="-5%" width="180%" height="115%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="1.4" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -6" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
          {/* 손자국은 가장자리를 거칠게 */}
          <filter id="bd-rough" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="5" />
          </filter>
        </defs>
      </svg>
      <div className="bd-vig" />
      <div className="bd-stain tl" />
      <div className="bd-stain tr" />
      <div className="bd-blood">
        {/* 테두리 띠는 움직이지 않아 한 번만 그린다. 움직이는 줄기는 저마다 작은 영역에만 필터를 건다(넓은 화면 전체에 필터를 걸면 휴대폰에서 버벅임) */}
        <div className="bd-rimwrap">
          <i className="bd-rim" />
          {rimBeads(lv).map((b, i) => (
            <i key={`b${i}`} className="bd-bead" style={{ left: `${b.x}%`, width: b.r * 2, height: b.r * 2, marginLeft: -b.r, top: -b.r * 0.5 }} />
          ))}
        </div>
        {DRIPS[lv].map((d, i) => (
          <i
            key={`d${i}`}
            className={d.x.startsWith('calc') ? 'bd-drip seam' : 'bd-drip'}
            style={{ left: d.x, width: d.w, marginLeft: -d.w / 2, height: d.len, animationDelay: `${-d.ooze}s` }}
          >
            <b className="bd-stem" />
            {/* 긴 줄기는 중간에 한 번 뭉친다 */}
            {i % 3 === 1 && <b className="bd-mid" style={{ width: d.w * 1.05, height: d.w * 1.6 }} />}
            <b className="bd-tip" style={{ width: d.w * 1.3, height: d.w * 1.55 }} />
          </i>
        ))}
        {DRIPS[lv]
          .filter((d) => d.drop !== undefined)
          .map((d, i) => (
            <i
              key={`f${i}`}
              className={d.x.startsWith('calc') ? 'bd-drop seam' : 'bd-drop'}
              style={{ left: d.x, top: `calc(${d.len} - 2px)`, ['--fall' as string]: `${d.fall ?? 300}px`, animationDelay: `${d.drop}s` }}
            />
          ))}
      </div>
      {lv === 3 && (
        <svg className="bd-hand" viewBox="0 0 100 150" focusable="false">
          {/* 피 묻은 손바닥을 짚었다가 아래로 끌어내린 자국 */}
          <g filter="url(#bd-rough)" fill="#6d0907">
            <rect x="28" y="10" width="11" height="44" rx="5.5" transform="rotate(-8 33 32)" />
            <rect x="42" y="2" width="12" height="48" rx="6" />
            <rect x="57" y="7" width="11" height="45" rx="5.5" transform="rotate(6 62 30)" />
            <rect x="71" y="22" width="9" height="36" rx="4.5" transform="rotate(14 75 40)" />
            <rect x="9" y="56" width="11" height="34" rx="5.5" transform="rotate(-48 14 73)" />
            <path d="M25 50 Q52 40 82 52 Q86 76 78 96 Q56 106 32 99 Q20 80 25 50 Z" />
            <path d="M33 97 L37 146 L41 98 Z M46 101 L49 136 L53 101 Z M59 100 L61 150 L66 99 Z M71 97 L73 128 L77 95 Z" opacity=".75" />
          </g>
        </svg>
      )}
      <div className="bd-flash" />
    </div>
  )
}
