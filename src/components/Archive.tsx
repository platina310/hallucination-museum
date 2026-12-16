// 서가의 방의 자료실. 방을 눌러 뒤져 검색에 쓸 낱말과 단서를 찾는다. 지시의 방 경비실과 같은 방식이다.
// 오른쪽 서가는 검색 결과를 눈으로 보여 준다. 튀어나온 책은 사서가 받은 문서, 빗금 친 책은 검색됐지만 잘린 문서다.
import { Figure } from './Portrait'
import type { Dread, Face } from './Portrait'

export interface ArchiveSpot {
  id: string
  label: string
  note: string // 살펴봤을 때 내가 하는 말
  word?: string // 여기서 얻는 검색 낱말
  word2?: string // 함께 얻는 두 번째 낱말. 문서 이름처럼 여러 마디일 수 있다
  memo?: string // 수첩에 적히는 단서
  x: number
  y: number
  w: number
  h: number
}

// 책등 높이와 색. 보기 좋게 들쭉날쭉하게 둔다.
// 윗단의 그려진 바인더와 같은 크기(고 선생 키에 맞춘 실제 바인더 크기)
const HEIGHTS = [56, 63, 51, 65, 59, 53, 64, 57, 66, 54, 61, 63]
// 그림 속 윗단 바인더와 같은 바랜 색
const TONES = ['#3e4a4c', '#5a5a4c', '#2f3a3d', '#4d4634']
const DOC_X = 379
const DOC_PITCH = 31
const DOC_W = 24
const DOC_BOTTOM = 283

/** 문서 번호(D01 ~ D12)를 책장 칸 번호(0 ~ 11)로 바꾼다 */
function slot(id: string): number {
  return Number(id.replace(/\D/g, '')) - 1
}

// 하드 모드: 개관 기념 사진 속 세 사람이 한 명씩 사진에서 사라지고, 사라진 만큼 검은 그림자가 통로에서 나와 다가온다.
// 고 선생은 변하지 않는다. 변하는 것은 방이다.
const PEOPLE = [
  { cx: 244, cy: 84, r: 5.500, body: 'M235.500 104q8.500-15 17 0z' },
  { cx: 264.500, cy: 81.500, r: 6, body: 'M255 104q9.500-17 19 0z' },
  { cx: 285, cy: 84, r: 5.500, body: 'M276.500 104q8.500-15 17 0z' },
]
const LEAVE = [2, 0, 1] // 사라지는 순서: 오른쪽, 왼쪽, 가운데
// 단계별로 그림자가 서 있는 자리. s가 클수록 가까이 온 것이다
const WRAITHS: Record<Dread, { x: number; y: number; s: number; where: 'aisle' | 'desk' }[]> = {
  0: [],
  1: [{ x: 772, y: 206, s: 1.05, where: 'aisle' }],
  2: [
    { x: 762, y: 262, s: 1.5, where: 'aisle' },
    { x: 782, y: 182, s: 0.85, where: 'aisle' },
  ],
  3: [
    { x: 174, y: 150, s: 1.6, where: 'desk' },
    { x: 274, y: 128, s: 1.9, where: 'desk' },
    { x: 330, y: 152, s: 1.6, where: 'desk' },
  ],
}
const DREAD_SCENE = [
  '',
  ' 벽 사진 속 사람이 둘로 줄었고, 통로 안쪽에 검은 사람 그림자가 하나 서 있다.',
  ' 벽 사진 속에 한 사람만 남았다. 그림자 하나는 통로 밖으로 나와 있고, 통로 안쪽에 하나가 더 서 있다.',
  ' 벽 사진은 비어 있고, 검은 그림자 셋이 고 선생 바로 뒤에 서 있다.',
]

// 그림자 그림 세 가지(ChatGPT Images 2.0으로 그려 회색 바탕을 투명으로 바꿈). 가로세로 비율과 눈의 자리(그림 안에서의 비율)
const WRAITH_ART = [
  { src: '/art/fx/wraith-1.webp', ratio: 205 / 914, eyes: [0.36, 0.45], eyeY: 0.046 },
  { src: '/art/fx/wraith-2.webp', ratio: 313 / 963, eyes: [0.29, 0.385], eyeY: 0.093 },
  { src: '/art/fx/wraith-3.webp', ratio: 206 / 948, eyes: [0.38, 0.475], eyeY: 0.076 },
]

/** 검은 사람 그림자. 발밑이 아니라 어깨가 (x, y)다. 아랫몸은 연기처럼 흩어진다.
 *  어두운 통로에 묻히지 않게 뒤에서 찬 빛이 비치고 눈이 빛난다 */
function Wraith({ x, y, s, look }: { x: number; y: number; s: number; look: number }) {
  const art = WRAITH_ART[look % WRAITH_ART.length]
  const h = 160 * s
  const w = h * art.ratio
  const left = x - w / 2
  const top = y - 24 * s
  return (
    <g className="wraith">
      <ellipse className="wraith-light" cx={x} cy={top + h * 0.36} rx={w * 0.95} ry={h * 0.5} fill="url(#wraith-glow)" />
      <g className="wraith-body">
        <image href={art.src} x={left} y={top} width={w} height={h} preserveAspectRatio="none" style={{ filter: 'brightness(.55) contrast(1.25)' }} />
        {art.eyes.map((ex) => (
          <circle key={ex} className="wraith-eye" cx={left + w * ex} cy={top + h * art.eyeY} r={Math.max(0.9, 1.15 * s)} fill="#ffe9a8" />
        ))}
      </g>
    </g>
  )
}


function describe(count: number, given: number[], cut: number[], dread: Dread): string {
  const room = `형광등이 켜진 누런 자료실. 왼쪽에 비상문과 키패드, 가운데에 고 선생이 선 대출대, 오른쪽에 서가가 있다.${DREAD_SCENE[dread]}`
  if (given.length === 0 && cut.length === 0) return `${room} 서가에는 문서 ${count}권이 오래된 순서로 꽂혀 있다.`
  const pos = (xs: number[]) => xs.map((x) => `${x + 1}번째`).join(', ')
  return `${room} 고 선생이 받은 책: ${pos(given)}.${cut.length > 0 ? ` 검색됐지만 잘린 책: ${pos(cut)}.` : ''}`
}

export default function Archive({
  spots,
  seen,
  count,
  given,
  cut,
  busy,
  face,
  mood,
  calm,
  showSpots,
  shade,
  dread = 0,
  doorOpen,
  burst,
  onInspect,
  onDoor,
  onTalk,
}: {
  spots: ArchiveSpot[]
  seen: string[] // 이미 살펴본 곳
  count: number
  given: string[]
  cut: string[]
  busy: boolean
  face: Face
  mood: string
  calm: boolean
  showSpots: boolean
  shade: boolean // 통로를 스치는 그림자
  dread?: Dread // 하드 모드에서 방이 변한 정도. 사진 속 사람이 이만큼 사라지고 그림자가 다가온다
  doorOpen: boolean
  burst: { text: string; bad: boolean } | null
  onInspect: (s: ArchiveSpot) => void
  onDoor: () => void
  onTalk: () => void
}) {
  const givenAt = given.map(slot)
  const cutAt = cut.map(slot)
  const gone = LEAVE.slice(0, dread)
  const wraiths = WRAITHS[dread]

  return (
    <div className={`scene archive${calm ? ' calm' : ''}${showSpots ? ' show-spots' : ''}${dread ? ` dread-${dread}` : ''}`}>
      <svg viewBox="0 0 800 450" role="img" aria-label={describe(count, givenAt, cutAt, dread)}>
        <defs>
          <pattern id="doc-cut" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="#f8f9f6" />
            <rect width="4" height="8" fill="#f0d24a" />
          </pattern>
        </defs>
        <filter id="paint-grain" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .35 0" result="g" />
          <feComposite in="g" in2="SourceGraphic" operator="in" result="gi" />
          <feBlend in="SourceGraphic" in2="gi" mode="multiply" />
        </filter>
        <linearGradient id="spine" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".38" />
          <stop offset=".35" stopColor="#fff" stopOpacity=".08" />
          <stop offset=".7" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".45" />
        </linearGradient>
        <radialGradient id="archive-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff6cf" stopOpacity=".5" />
          <stop offset="1" stopColor="#fff6cf" stopOpacity="0" />
        </radialGradient>
        {/* 책상 뒤 그림자는 책상 높이에 닿기 전에 연기처럼 사라진다 */}
        <linearGradient id="desk-fade" gradientUnits="userSpaceOnUse" x1="0" y1="232" x2="0" y2="282">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id="desk-fade-m" maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="450">
          <rect width="800" height="450" fill="url(#desk-fade)" />
        </mask>
        <radialGradient id="wraith-glow">
          <stop offset="0" stopColor="#cfe3ea" stopOpacity=".72" />
          <stop offset=".55" stopColor="#cfe3ea" stopOpacity=".3" />
          <stop offset="1" stopColor="#cfe3ea" stopOpacity="0" />
        </radialGradient>
        <clipPath id="photo-in">
          <rect x="226" y="66" width="77" height="49" />
        </clipPath>
        {/* 손그림 배경(gpt-image-2). 바뀌는 것만 위에 겹친다 */}
        <image href="/art/bg/archive.webp" width="800" height="450" preserveAspectRatio="none" />
        {/* 형광등 */}
        <g className="tube">
          <ellipse cx="342" cy="20" rx="190" ry="28" fill="url(#archive-glow)" />
          <rect x="208" y="16" width="268" height="6" rx="3" fill="#fffbe0" opacity=".85" />
        </g>

        {/* 비상구 표지와 비상문, 키패드 불빛 */}
        <rect x="48" y="41" width="58" height="18" rx="2" fill={doorOpen ? '#5fd09a' : '#1b7550'} opacity=".92" />
        <text x="77" y="54.500" textAnchor="middle" fontFamily="sans-serif" fontSize="11.500" fontWeight="700" fill="#f8f9f6">비상구</text>
        {doorOpen && (
          <>
            <rect x="32" y="74" width="89" height="240" fill="#07090c" />
            <path d="M32 74h89v240H32z" fill="none" stroke="#000" strokeWidth="3" opacity=".6" />
          </>
        )}
        <rect x="143" y="180" width="17" height="8" rx="1" fill={doorOpen ? '#5fd09a' : '#ff6b4f'} opacity=".9" />

        {/* 개관 기념 사진. 연도 자리만 바랬다 */}
        <g clipPath="url(#photo-in)" filter="url(#paint-grain)">
          <rect x="226" y="66" width="77" height="49" fill="#c9b994" />
          <rect x="226" y="66" width="77" height="30" fill="#8d8068" />
          <rect x="226" y="96" width="77" height="19" fill="#b3a27e" />
          <g style={{ filter: 'blur(.7px)' }} opacity=".82">
            {PEOPLE.map((p, i) => !gone.includes(i) && (
              <g key={i} fill="#4a3d2e">
                <circle cx={p.cx} cy={p.cy} r={p.r} />
                <path d={p.body} />
              </g>
            ))}
          </g>
          {/* 사라진 사람의 자리는 하얗게 뚫려 남는다. 멀리서도 빈자리가 보이게 붉은 테를 두른다 */}
          {PEOPLE.map((p, i) => gone.includes(i) && (
            <g key={`gone-${i}`} className="left" fill="#f3ead2" stroke="#b3261a" strokeWidth="1.1">
              <circle cx={p.cx} cy={p.cy} r={p.r} />
              <path d={p.body} />
            </g>
          ))}
          <rect x="250" y="106" width="26" height="7" fill="#e6dcc0" opacity=".9" />
        </g>
        {dread > 0 && (
          <g key={`ring-${dread}`} className="photo-alarm" aria-hidden="true">
            <rect x="221" y="61" width="87" height="59" rx="2" fill="none" stroke="#d63a2a" strokeWidth="2.4" />
            {/* 사람이 빠져나간 자리 아래로 액자에서 한 줄 흘러내린다 */}
            {gone.map((g) => (
              <path key={g} className="photo-drip" d={`M${PEOPLE[g].cx} 118v${10 + g * 5}`} stroke="#9c1c12" strokeWidth="2.2" strokeLinecap="round" />
            ))}
          </g>
        )}

        {/* 그림자 셋이 고 선생 뒤에 선다. 대출대가 아랫몸을 가린다 */}
        <g mask="url(#desk-fade-m)">
          {wraiths.map((w, i) => w.where === 'desk' && <Wraith key={`${dread}-${i}`} {...w} look={i} />)}
        </g>
        {/* 대출대는 그림에서 오려 그림자 앞에 다시 놓는다 */}
        <image href="/art/bg/archive-desk.webp" x="113.75" y="263.125" width="260.625" height="176.25" preserveAspectRatio="none" />
        <text x="248.500" y="339" textAnchor="middle" fontFamily="sans-serif" fontSize="14" fontWeight="700" fill="#2a2118" opacity=".88">대출 · 검색</text>

        {/* 아랫단이 비어 보이지 않게 그림의 윗단 바인더 줄과 선반 판을 오려 가운데 칸에 한 줄 더 놓는다 */}
        {/* 좌우를 뒤집어 윗단과 똑같은 줄이 반복돼 보이지 않게 한다 */}
        {/* 예전에는 화면에서 배경 그림을 겹친 svg로 오려 썼는데, 아이폰 사파리에서 깜빡임이 켜져 있으면 오린 자리 밖까지 그려졌다. 미리 오려 둔 그림을 쓴다 */}
        <image href="/art/bg/archive-row.webp" x="362" y="136" width="390" height="78" preserveAspectRatio="none" aria-hidden="true" />
        {/* 서가 아랫단의 12권이 검색되는 문서다 */}
        <g className={busy ? 'docs busy' : 'docs'} filter="url(#paint-grain)">
          {Array.from({ length: count }, (_, i) => {
            const order = givenAt.indexOf(i)
            const isCut = cutAt.includes(i)
            const h = HEIGHTS[i % HEIGHTS.length]
            const x = DOC_X + i * DOC_PITCH
            return (
              <g key={i} className={order >= 0 ? 'doc given' : 'doc'} style={{ animationDelay: `${i * 70}ms` }}>
                <rect
                  x={x}
                  y={DOC_BOTTOM - h}
                  width={DOC_W}
                  height={h}
                  rx="2"
                  fill={order >= 0 ? '#a8321f' : isCut ? 'url(#doc-cut)' : TONES[i % TONES.length]}
                  stroke={isCut ? '#18202b' : '#14100b'}
                  strokeWidth={isCut ? 2 : 1}
                />
                {!isCut && <rect x={x} y={DOC_BOTTOM - h} width={DOC_W} height={h} rx="2" fill="url(#spine)" />}
                {order < 0 && !isCut && (
                  <>
                    <rect x={x + 5} y={DOC_BOTTOM - h + 7} width={DOC_W - 10} height="9" rx="1" fill="#d8ccab" opacity=".78" />
                    <circle cx={x + DOC_W / 2} cy={DOC_BOTTOM - 12} r="2.300" fill="#120e09" opacity=".7" />
                  </>
                )}
                {order >= 0 && (
                  <text x={x + DOC_W / 2} y={DOC_BOTTOM - 22} textAnchor="middle" fontFamily="sans-serif" fontSize="15" fontWeight="700" fill="#fff">
                    {order + 1}
                  </text>
                )}
              </g>
            )
          })}
        </g>
        <text x="378" y="310" fontFamily="sans-serif" fontSize="12" fontWeight="600" fill="#e9e2c8" opacity=".9">← 오래된 문서</text>
        <text x="744" y="310" textAnchor="end" fontFamily="sans-serif" fontSize="12" fontWeight="600" fill="#e9e2c8" opacity=".9">최근 문서 →</text>

        {/* 서가 사이 통로 */}
        <g className={shade ? 'shade on' : 'shade'} fill="#000" stroke="#1d2530" strokeWidth="1">
          <ellipse cx="780" cy="150" rx="9" ry="13" />
          <path d="M766 170q14-8 28 0l4 60h-36z" />
        </g>

        {wraiths.map((w, i) => w.where === 'aisle' && <Wraith key={`${dread}-${i}`} {...w} look={i + 2} />)}
      </svg>

      {/* 고 선생은 대출대 뒤에 서 있다. 얼굴이 잘 보이게 크게 세우고, 대출대 뒤 가장자리(63%) 아래는 잘라 대출대에 가려진 것처럼 보인다. 누르면 검색을 부탁한다 */}
      <button type="button" className={burst ? 'spot guard behind jolt' : 'spot guard behind'} style={{ left: '20%', top: '21.500%', width: '23%', height: '41.500%', ['--fig-h' as string]: '117%' }} onClick={onTalk}>
        <Figure who="go" face={face} />
        <span className="spot-tag">고 선생에게 묻기</span>
      </button>
      {spots.map((s) => (
        <button
          key={s.id}
          type="button"
          className={`spot${seen.includes(s.id) ? ' done' : ''}`}
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}
          aria-label={`${s.label} 살펴보기`}
          onClick={() => onInspect(s)}
        >
          <span className="spot-tag">{s.label}</span>
        </button>
      ))}
      <button type="button" className={`spot${doorOpen ? ' done' : ''}`} style={{ left: '16.500%', top: '37.500%', width: '5%', height: '13%' }} aria-label="비상문 키패드 누르기" onClick={onDoor}>
        <span className="spot-tag">비상문 키패드</span>
      </button>

      <p className="talk-mood">{mood}</p>
      {burst && <span className={burst.bad ? 'burst' : 'burst ok'}>{burst.text}</span>}
    </div>
  )
}
