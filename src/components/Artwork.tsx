// 환각의 방에 걸리는 작품 세 점. 팀이 지어낸 가상의 그림이고, 원화는 gpt-image-2로 그렸다.
// 그림 속 내용은 기록 카드와 어긋나지 않게 맞춘다. 서명 옆 숫자는 제작 연도다.
import type { CSSProperties, ReactNode } from 'react'

interface Piece {
  title: string
  alt: string
  medium: 'oil' | 'water' | 'acrylic'
  view: string
  art: ReactNode
}

const PIECES: Piece[] = [
  {
    title: '새벽 항구',
    medium: 'oil',
    view: '0 0 320 220',
    alt: '「새벽 항구」. 해가 막 떠오르는 주황빛 수평선 아래 짙은 남색 바다에 돛단배 세 척이 떠 있고, 왼쪽 앞에 나무 부두가 놓여 있다. 오른쪽 아래 서명 옆에 62라고 적혀 있다.',
    art: (
      <>
        {/* gpt-image-2로 그린 원화. 서명과 연도는 단서라 글자로 겹친다 */}
        <image href="/art/works/harbor.webp" width="320" height="220" preserveAspectRatio="xMidYMid slice" />
        <text x="312" y="212" textAnchor="end" fontSize="9" fontStyle="italic" fill="#f6cf86" opacity=".9" fontFamily="var(--f-display)">
          ㅎㅂ ’62
        </text>
      </>
    ),
  },
  {
    title: '겨울 과수원',
    medium: 'water',
    view: '0 0 320 220',
    alt: '「겨울 과수원」. 눈 덮인 완만한 언덕에 잎이 진 과일나무가 줄지어 서 있고, 가지 끝에 붉은 열매 몇 알이 남아 있다. 종이 여백이 보이는 옅은 수채화다. 오른쪽 아래 서명 옆에 74라고 적혀 있다.',
    art: (
      <>
        {/* gpt-image-2로 그린 원화. 서명과 연도는 단서라 글자로 겹친다 */}
        <image href="/art/works/orchard.webp" width="320" height="220" preserveAspectRatio="xMidYMid slice" />
        <text x="300" y="204" textAnchor="end" fontSize="8.500" fontStyle="italic" fill="#6c665f" fontFamily="var(--f-display)">
          ㅇㅈ ’74
        </text>
      </>
    ),
  },
  {
    title: '붉은 계단',
    medium: 'acrylic',
    view: '0 0 240 290',
    alt: '「붉은 계단」. 짙은 청록색 벽과 황토색 벽 사이로 선명한 붉은 계단이 왼쪽 아래에서 오른쪽 위의 밝은 문까지 올라간다. 면이 또렷하게 나뉜 그림이다. 오른쪽 아래 서명 옆에 83이라고 적혀 있다.',
    art: (
      <>
        {/* gpt-image-2로 그린 원화. 서명과 연도는 단서라 글자로 겹친다 */}
        <image href="/art/works/stairs.webp" width="240" height="290" preserveAspectRatio="xMidYMid slice" />
        <text x="232" y="282" textAnchor="end" fontSize="9" fontWeight="700" fill="#f7ecce" fontFamily="var(--f-display)">
          ㄱㅅ ’83
        </text>
      </>
    ),
  },
]

export const ARTWORK_COUNT = PIECES.length

// 그림에 딸린 살펴볼 곳. 명판과 액자 뒤 꼬리표는 그림을 따라 움직이므로 그림과 함께 그린다.
export interface ArtSpot {
  label: string
  done: boolean // 여기서 기록 카드를 이미 챙겼는지
  onInspect: () => void
}

// 하드 모드에서 검수를 끝내면 그림 위쪽에서 피가 흘러내린다.
// 줄기마다 자리(x, %), 굵기(w, px), 길이(h, %), 흐르기 시작하는 때(d, 초), 다 흐르는 데 걸리는 시간(t, 초)이 다르다.
const BLEEDS = [
  { x: 5, w: 4, h: 34, d: 1.5, t: 4.2 },
  { x: 16, w: 6, h: 71, d: 0.9, t: 6.4 },
  { x: 27, w: 3, h: 22, d: 2.6, t: 3.4 },
  { x: 39, w: 5, h: 52, d: 1.2, t: 5.6 },
  { x: 52, w: 3, h: 16, d: 3.1, t: 3 },
  { x: 61, w: 7, h: 86, d: 0.7, t: 7.6 },
  { x: 74, w: 4, h: 41, d: 2, t: 4.8 },
  { x: 85, w: 5, h: 63, d: 1.4, t: 6 },
  { x: 94, w: 3, h: 27, d: 2.9, t: 3.6 },
]
// 가장 긴 줄기 끝에서 방울이 떨어진다
const LONGEST = BLEEDS.reduce((a, b) => (b.h > a.h ? b : a))

export default function Artwork({ index, bleed = false, plate, tag }: { index: number; bleed?: boolean; plate?: ArtSpot; tag?: ArtSpot }) {
  const p = PIECES[index] ?? PIECES[0]
  return (
    <figure className="art-wall">
      {/* 작품이 바뀔 때마다 새로 걸리는 움직임을 준다 */}
      <div key={index} className={`art-frame ${p.medium}${bleed ? ' bleeding' : ''}`}>
        <svg viewBox={p.view} role="img" aria-label={bleed ? `${p.alt} 그림 위쪽에서 피가 여러 줄기로 흘러내리고 있다.` : p.alt} preserveAspectRatio="xMidYMid slice">
          {p.art}
        </svg>
        {bleed && (
          <span className="art-blood" aria-hidden="true">
            {BLEEDS.map((b) => (
              <i key={b.x} style={{ '--x': `${b.x}%`, '--w': `${b.w}px`, '--h': `${b.h}%`, '--d': `${b.d}s`, '--t': `${b.t}s` } as CSSProperties} />
            ))}
            <b style={{ '--x': `${LONGEST.x}%`, '--w': `${LONGEST.w}px`, '--h': `${LONGEST.h}%`, '--d': `${LONGEST.d + LONGEST.t}s` } as CSSProperties} />
          </span>
        )}
        {/* 액자 뒤에서 꼬리표가 위로 삐져나와 있다 */}
        {tag && (
          <button type="button" className={tag.done ? 'gspot tag done' : 'gspot tag'} onClick={tag.onInspect}>
            <i className="tag-shape" aria-hidden="true" />
            <span className="spot-tag">
              {tag.done ? '✓ ' : ''}
              {tag.label}
            </span>
          </button>
        )}
      </div>
      <figcaption className={plate ? 'art-label has-spot' : 'art-label'}>
        <b>「{p.title}」</b>
        <span>한빛미술관 소장 · 검수 대상 {index + 1} / {PIECES.length}</span>
        {/* 명판 뒤에 서류가 꽂혀 있다. 챙기고 나면 서류는 사라진다 */}
        {plate && !plate.done && <i className="plate-paper" aria-hidden="true" />}
        {plate && (
          <button type="button" className={plate.done ? 'gspot plate done' : 'gspot plate'} onClick={plate.onInspect}>
            <span className="spot-tag">
              {plate.done ? '✓ ' : ''}
              {plate.label}
            </span>
          </button>
        )}
      </figcaption>
    </figure>
  )
}
