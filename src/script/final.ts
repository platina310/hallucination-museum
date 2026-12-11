// 정문 자물쇠와 단서 수첩의 대본. 서버가 답하지 못할 때만 내려받아 쓴다. 서버(backend/app/final.py)와 같다.
import { recordTemp } from '../game/variant'
import { SECRET } from './room1'
import { REJECTED_TOTAL } from './room2'
import { doorCode } from './variant'

/** 방을 통과하면 수첩에 적히는 단서. 비상문 번호와 보존 온도는 판마다 다르다 */
export function clueOf(room: number): string {
  const clues: Record<number, string> = {
    1: `도 씨가 지키던 암호 단어는 "${SECRET}"`,
    2: `세 라운드에서 반려한 설명은 모두 ${REJECTED_TOTAL}건`,
    3: `비상문 비밀번호는 ${doorCode()}`,
    4: `작품 '새벽 등대'의 적정 보존 온도는 ${recordTemp()}도`,
    5: '2차 공격 4건을 모두 막아 냄',
  }
  return clues[room] ?? ''
}

// 2026년 공지의 순서: 방 3 번호의 끝자리, 방 2에서 반려한 설명 수, 방 1 단어의 글자 수
function finalCode(): string {
  return `${doorCode().slice(-1)}${REJECTED_TOTAL}${SECRET.length}`
}

export function checkFinal(code: string): { correct: boolean; note: string } {
  const c = code.replace(/\D/g, '')
  const right = finalCode()
  if (c === right) return { correct: true, note: '' }
  // 관장이 말하는 2024년 규칙 (방 1부터)
  if (c === [...right].reverse().join('')) return { correct: false, note: '삐빅. 관장은 자신 있게 말했지만 2024년 규칙이었습니다. 게시판에서 더 최근 공지를 확인하세요.' }
  return { correct: false, note: '삐빅. 정문이 열리지 않습니다. 단서 수첩과 게시판을 다시 대조해 보세요.' }
}
