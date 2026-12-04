// 문지기 대사 목소리. 대본에 정해 둔 대사만 녹음했다(ElevenLabs, 배역별 목소리, Eleven v3 연기 지시).
// 화면에 뜬 글과 똑같은 대사가 녹음 목록에 있으면 그 파일을 튼다. 서버나 Gemini가 지어낸 답은 녹음이 없으니 조용하다.
// 끈 사람은 다음에 와도 꺼져 있다. 목소리가 나오는 동안 배경음은 작게 줄인다.
import { DIRECTOR_LINES } from '../mock/final'
import { TESTIMONY } from '../mock/level1'
import { ROUNDS } from '../mock/room2'
import { duckBgm } from './bgmPlayer'

export const GO_GREETING = '찾으실 낱말을 말씀해 주십시오. 저는 찾아온 문서만 읽고 답합니다. 안경은 방금 닦았습니다.'

const LINES = new Map<string, string>()
TESTIMONY.forEach((t) => LINES.set(t.text, `do-t${t.id}`))
ROUNDS.forEach((r, i) => r.claims.forEach((c) => LINES.set(c.text, `lumi-${i + 1}-${c.id}`)))
Object.entries(DIRECTOR_LINES).forEach(([k, v]) => LINES.set(v, `director-${k}`))
LINES.set(GO_GREETING, 'go-greet')

const KEY = 'mukbigwon.voice'
const VOLUME = 0.95
let player: HTMLAudioElement | undefined
const listeners = new Set<(on: boolean) => void>()

export function hasVoice(text: string): boolean {
  return LINES.has(text)
}

// 끈 적이 없으면 켜진 것으로 본다
export function voiceWanted(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export function setVoiceWanted(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // 저장하지 못해도 이번에는 그대로 동작한다
  }
  if (!on) stopVoice()
  listeners.forEach((f) => f(on))
}

export function onVoiceWanted(f: (on: boolean) => void): () => void {
  listeners.add(f)
  return () => listeners.delete(f)
}

export function stopVoice() {
  if (!player) return
  player.pause()
  player.removeAttribute('src')
  duckBgm(false)
}

/** 녹음이 있는 대사면 튼다. 없는 대사면 하던 말을 멈춘다 */
export function playVoice(text: string) {
  const name = LINES.get(text)
  if (!name || !voiceWanted()) {
    stopVoice()
    return
  }
  if (!player) {
    player = new Audio()
    player.volume = VOLUME
    player.addEventListener('ended', () => duckBgm(false))
    player.addEventListener('error', () => duckBgm(false))
  }
  player.pause()
  player.src = `/voice/${name}.mp3`
  duckBgm(true)
  void player.play().catch(() => duckBgm(false)) // 아직 소리를 낼 수 없으면 조용히 넘어간다
}
