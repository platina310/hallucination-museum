// 판마다 바뀌는 비상문 번호(개관 연도)의 표. 정답이 들어 있어 화면 코드가 아니라 대본 묶음에 둔다.
// 서버(backend/app/variant.py)의 YEARS와 같아야 한다.
import { CAMERA, TEMPS, indexes } from '../game/variant'

// 개관 연도. 연혁의 다음 줄(1996년 별관 증축)보다 앞이어야 한다
const YEARS = [1987, 1979, 1983, 1991, 1994]

/** 이번 판의 비상문 비밀번호 (개관 연도) */
export function doorCode(): string {
  return String(YEARS[indexes([CAMERA.length, YEARS.length, TEMPS.length])[1]])
}
