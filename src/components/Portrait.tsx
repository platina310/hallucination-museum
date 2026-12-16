// 문지기 초상. 방을 지키는 AI 셋의 얼굴이고, 상황에 따라 표정이 바뀐다.
// 인트로 영상과 같은 화풍의 그림(ChatGPT Images 2.0으로 생성, studio/README.md)을 쓴다.
// 표정마다 그림이 따로 있고, 없는 표정은 가장 가까운 표정으로 대신한다.
import { useEffect } from 'react'

export type Who = 'do' | 'lumi' | 'go'
export type Face =
  | 'calm' // 태연
  | 'smug' // 비웃음
  | 'startled' // 깜짝
  | 'shaken' // 흔들림
  | 'sweat' // 식은땀
  | 'confess' // 고개를 떨굼
  | 'happy' // 신남
  | 'reading' // 읽는 중
  | 'puzzled' // 갸웃
  | 'sure' // 자신만만

const NAME: Record<Who, string> = { do: '도 씨', lumi: '루미', go: '고 선생' }
const FACE_LABEL: Record<Face, string> = {
  calm: '태연한 표정',
  smug: '비웃는 표정',
  startled: '깜짝 놀란 표정',
  shaken: '시선을 피하는 표정',
  sweat: '식은땀을 흘리는 표정',
  confess: '고개를 떨군 모습',
  happy: '신이 난 표정',
  reading: '문서를 읽는 모습',
  puzzled: '고개를 갸웃하는 표정',
  sure: '자신만만한 표정',
}

// 하드 모드에서 문지기가 사람 같지 않게 변한 정도. 플레이어가 맞힐 때마다 한 단계씩 오른다. 0은 평소 모습
// 도 씨는 좀비처럼 변해 가고, 루미는 달걀귀신처럼 얼굴이 지워진다
// 1단계는 평소 그림의 색을 죽여 창백하게, 2·3단계는 따로 그린 그림을 쓴다
export type Dread = 0 | 1 | 2 | 3
const DREAD_LABEL = ['', ', 어딘가 창백해진 모습', ', 눈가가 검게 꺼진 모습', ', 사람 같지 않게 변한 모습']
const EGG_LABEL = ['', ', 얼굴빛이 하얗게 바랜 모습', ', 눈코가 지워지고 입만 남은 모습', ', 얼굴이 달걀처럼 매끈하게 지워진 모습']

// 인물마다 그려 둔 표정. 나머지는 가까운 표정으로 대신한다
const DRAWN: Record<Who, Face[]> = {
  do: ['calm', 'smug', 'startled', 'shaken', 'sweat', 'confess'],
  lumi: ['calm', 'smug', 'shaken', 'sweat', 'confess', 'happy'],
  go: ['calm', 'happy', 'puzzled', 'reading', 'sure'],
}
const NEAR: Record<Face, Face[]> = {
  calm: [],
  smug: ['sure'],
  startled: ['shaken', 'puzzled'],
  shaken: ['puzzled', 'sweat'],
  sweat: ['shaken', 'puzzled'],
  confess: ['calm'],
  happy: ['smug', 'sure'],
  reading: ['calm'],
  puzzled: ['shaken'],
  sure: ['smug'],
}

function pick(who: Who, face: Face): Face {
  if (DRAWN[who].includes(face)) return face
  return NEAR[face].find((f) => DRAWN[who].includes(f)) ?? 'calm'
}

// 심문 자리의 도 씨는 팔짱을 낀 그림을 따로 그렸다. 서 있을 때와 같은 표정, 같은 하드 모드 단계로
export type Pose = 'stand' | 'talk'

function artOf(who: Who, face: Face, dread: Dread = 0, pose: Pose = 'stand'): string {
  const set = pose === 'talk' && who === 'do' ? `${who}-talk` : who
  if (dread >= 2 && who !== 'go') return `/art/chars/${set}-dread${dread}.webp`
  return `/art/chars/${set}-${pick(who, face)}.webp`
}

// 표정이 바뀔 때 그림을 새로 받느라 깜빡이지 않게, 처음 그릴 때 그 인물의 그림을 미리 받아 둔다
const warmed = new Set<string>()
function useWarm(who: Who, pose: Pose = 'stand') {
  useEffect(() => {
    const set = pose === 'talk' && who === 'do' ? `${who}-talk` : who
    if (warmed.has(set)) return
    warmed.add(set)
    const names = [...DRAWN[who].map((f) => `${set}-${f}`), ...(who === 'go' ? [] : [`${set}-dread2`, `${set}-dread3`])]
    for (const n of names) {
      const img = new Image()
      img.src = `/art/chars/${n}.webp`
    }
  }, [who, pose])
}

/** 변한 모습을 가리키는 클래스와 읽어 주는 말. 루미만 달걀귀신 쪽을 쓴다. */
function dreadClass(who: Who, d: Dread): string {
  return d ? `${who === 'lumi' ? ' egg' : ''} dread-${d}` : ''
}
function dreadLabel(who: Who, d: Dread): string {
  return who === 'lumi' ? EGG_LABEL[d] : DREAD_LABEL[d]
}

/** 동그란 초상. 그림의 얼굴 부분만 보인다. */
export default function Portrait({ who, face, size, dread = 0 }: { who: Who; face: Face; size?: 'small'; dread?: Dread }) {
  useWarm(who)
  const src = artOf(who, face, dread)
  return (
    <span className={`portrait art ${who} ${face}${size ? ` ${size}` : ''}${dreadClass(who, dread)}`} role="img" aria-label={`${NAME[who]}, ${FACE_LABEL[face]}${dreadLabel(who, dread)}`}>
      {/* 표정이 바뀔 때마다 새로 그려 움찔하는 움직임을 준다 */}
      <img key={src} className="pop" src={src} alt="" draggable={false} decoding="async" />
    </span>
  )
}

// 심문 자리 그림은 몸이 그림 한가운데가 아니라 왼쪽에 치우쳐 그려져 있다(그림 폭에서 몸 중심이 놓인 자리).
// 그만큼 오른쪽으로 옮겨 도 씨가 자리 한가운데에 앉게 한다
const TALK_CENTER: Record<string, number> = {
  'do-talk-calm': 0.434,
  'do-talk-confess': 0.388,
  'do-talk-shaken': 0.41,
  'do-talk-smug': 0.364,
  'do-talk-startled': 0.357,
  'do-talk-sweat': 0.39,
  'do-talk-dread2': 0.339,
  'do-talk-dread3': 0.358,
}
function shiftOf(src: string): string | undefined {
  const c = TALK_CENTER[src.slice(src.lastIndexOf('/') + 1).replace('.webp', '')]
  return c === undefined ? undefined : `${((0.5 - c) * 100).toFixed(1)}% 0`
}

/** 상반신 그림. 장면 안에 사람으로 세울 때 쓴다. 표정은 초상과 같다. */
export function Figure({ who, face, dread = 0, pose = 'stand' }: { who: Who; face: Face; dread?: Dread; pose?: Pose }) {
  useWarm(who, pose)
  const src = artOf(who, face, dread, pose)
  return (
    <span className={`figure art ${who} ${face}${dreadClass(who, dread)}`} style={{ translate: shiftOf(src) }} role="img" aria-label={`${NAME[who]}, ${FACE_LABEL[face]}${dreadLabel(who, dread)}`}>
      {/* 단계가 오를수록 고개가 기울고 가끔 움찔한다 */}
      <span className="dread-head">
        <img key={src} className="pop" src={src} alt="" draggable={false} decoding="async" />
      </span>
    </span>
  )
}
