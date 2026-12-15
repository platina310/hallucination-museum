// 엔딩 영상과 숨은 엔딩을 이미 봤는지. 아직 안 본 엔딩 영상은 지도 맨 위에 크게 두고, 본 뒤에는 아래로 내려 방 목록을 가리지 않게 한다.
const ENDING_KEY = 'mukbigwon.ending.seen'
const HIDDEN_KEY = 'mukbigwon.hidden.seen'

function get(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return true
  }
}
function set(key: string) {
  try {
    localStorage.setItem(key, '1')
  } catch {
    // 저장이 막힌 브라우저에서는 그냥 넘어간다
  }
}

export const endingSeen = () => get(ENDING_KEY)
export const markEndingSeen = () => set(ENDING_KEY)
export const hiddenSeen = () => get(HIDDEN_KEY)
export const markHiddenSeen = () => set(HIDDEN_KEY)

/** 처음부터 다시 할 때: 다음 판에서 엔딩이 다시 맨 위에, 숨은 엔딩이 다시 저절로 뜨게 한다 */
export function clearEndingSeen() {
  try {
    localStorage.removeItem(ENDING_KEY)
    localStorage.removeItem(HIDDEN_KEY)
  } catch {
    // 무시
  }
}
