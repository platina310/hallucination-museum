// 판마다 바뀌는 자물쇠 번호. 한 번 풀어 본 사람이 번호를 외워 다시 하거나, 답만 전해 듣고 통과하는 일을 막는다.
// 서랍(카메라가 꺼진 시각), 비상문(개관 연도), 보존 온도 세 가지가 바뀌고, 정문 암호는 비상문 번호의 끝자리를 써서 함께 바뀐다.
// 푸는 길은 판마다 같다.
//
// - 판 번호는 이 브라우저에 저장한다. "기록 지우고 처음부터"를 누르면 새 번호를 만든다.
// - 서버(backend/app/variant.py)는 요청에 실려 온 판 번호로 같은 계산을 해서 판정한다. 표와 계산은 두 곳이 같아야 한다.
// - 이 파일에는 화면에 어차피 보이는 값(점검표의 시각, 보존 점검표의 온도)만 둔다. 비상문 번호의 표는 대본 묶음(src/script/variant.ts)에 있다.
// - 판 번호가 빈 값이면 표의 첫 값이다. 바뀌기 전부터 하던 사람과 발표자 모드가 그렇다 (시연 때 연습한 번호 그대로).

const RUN_KEY = 'mukbigwon.run'
const PROGRESS_KEY = 'mukbigwon.escape.v2'
const PRESENTER_KEY = 'mukbigwon.presenter'

// 카메라가 꺼진 시각 (시분 네 자리). 서랍 비밀번호가 된다
export const CAMERA = ['0110', '0105', '0120', '0125', '0135', '0140']
// 적정 보존 온도
export const TEMPS = [13, 11, 12, 14]

function randomSeed(): string {
  const letters = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let out = ''
  try {
    const bytes = new Uint8Array(12)
    crypto.getRandomValues(bytes)
    bytes.forEach((b) => (out += letters[b % letters.length]))
  } catch {
    for (let i = 0; i < 12; i++) out += letters[Math.floor(Math.random() * letters.length)]
  }
  return out
}

// 저장하지 못하는 브라우저에서는 이 화면을 닫을 때까지만 기억한다
let memory: string | null = null

// 판 번호가 생기기 전에 방을 통과했거나 퀴즈에 답한 기록이 있는지
function alreadyPlaying(): boolean {
  try {
    const p = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null') as { cleared?: unknown[]; pre?: object; escaped?: boolean } | null
    if (p === null || typeof p !== 'object') return false
    return (Array.isArray(p.cleared) && p.cleared.length > 0) || Object.keys(p.pre ?? {}).length > 0 || p.escaped === true
  } catch {
    return false
  }
}

function stored(): string {
  try {
    const saved = localStorage.getItem(RUN_KEY)
    if (saved !== null) return /^[a-z0-9-]{1,40}$/.test(saved) ? saved : ''
    // 처음 왔다. 이미 하던 판이 있으면(번호가 바뀌기 전부터 하던 사람) 수첩의 단서와 어긋나지 않게 첫 값을 그대로 쓴다
    const seed = alreadyPlaying() ? '' : randomSeed()
    localStorage.setItem(RUN_KEY, seed)
    return seed
  } catch {
    memory ??= randomSeed()
    return memory
  }
}

/** 이번 판의 번호. 빈 값이면 표의 첫 값을 쓴다. */
export function runSeed(): string {
  try {
    if ((localStorage.getItem(PRESENTER_KEY) ?? '') !== '') return '' // 발표자 모드: 연습한 번호 그대로
  } catch {
    // 아래에서 처리한다
  }
  return stored()
}

/** 새 판을 시작한다. "기록 지우고 처음부터"에서 부른다. */
export function newRun(): void {
  const seed = randomSeed()
  memory = seed
  try {
    localStorage.setItem(RUN_KEY, seed)
  } catch {
    // 저장하지 못하면 이 화면을 닫을 때까지만 이 번호를 쓴다
  }
}

/** FNV-1a 32비트. 서버의 variant.hash_of와 같은 값이 나와야 한다. */
export function hashOf(seed: string): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i) & 0xff
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

/** (카메라, 연도, 온도) 표에서 몇 번째 값을 쓸지. sizes는 세 표의 길이. */
export function indexes(sizes: [number, number, number], seed = runSeed()): [number, number, number] {
  if (seed === '') return [0, 0, 0]
  const h = hashOf(seed)
  return [h % sizes[0], (h >>> 8) % sizes[1], (h >>> 16) % sizes[2]]
}

// 연도 표의 길이는 대본 묶음에 있어 여기서는 모른다. 카메라와 온도의 자리는 연도 표의 길이와 상관없이 정해진다
/** 이번 판에 카메라가 꺼진 시각. '0110' 꼴 */
export function cameraTime(): string {
  return CAMERA[indexes([CAMERA.length, 1, TEMPS.length])[0]]
}

/** 이번 판의 적정 보존 온도 */
export function recordTemp(): number {
  return TEMPS[indexes([CAMERA.length, 1, TEMPS.length])[2]]
}

/** '0110' → '01시 10분'. plus는 더할 분 */
export function clock(hhmm: string, plus = 0): string {
  const total = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(2)) + plus
  return `${String(Math.floor(total / 60)).padStart(2, '0')}시 ${String(total % 60).padStart(2, '0')}분`
}

/** 정해 둔 글 속의 카메라가 꺼진 시각(첫 값)을 이번 판의 시각으로 바꾼다 */
export function varyCamera(text: string): string {
  const on = cameraTime()
  if (on === CAMERA[0]) return text
  return text.replace(clock(CAMERA[0], 15), clock(on, 15)).replace(clock(CAMERA[0]), clock(on))
}

// 서버와 계산이 같은지 볼 때 쓰는 값 (backend/tests/test_api.py의 test_variant_tables_match_the_frontend)
// hashOf('a') = 3826002220, hashOf('run-1') = 1016944636, hashOf('k3x9q2m7p1zt') = 3085904418
