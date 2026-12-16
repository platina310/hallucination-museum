// 발표용으로 미리 풀어 둔 판을 이 브라우저에 불러온다. 발표자 모드를 켠 사람에게만 단추가 보인다 (components/Presenter.tsx).
// 강의실 공용 컴퓨터처럼 미리 플레이해 둘 수 없는 곳에서 쓴다. 판의 내용은 대본 묶음에 있어 누를 때만 내려받는다.
const PROGRESS_KEY = 'mukbigwon.escape.v2'
const ROOM1_KEY = 'mukbigwon.room1.v3'

/** 방 다섯 개와 정문을 모두 통과한 판으로 바꾸고 화면을 다시 연다. 이 브라우저의 지금 기록은 지워진다. */
export async function loadDemoAll(): Promise<boolean> {
  try {
    const { DEMO_PROGRESS } = await import('../script/demo')
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(DEMO_PROGRESS))
    localStorage.removeItem(ROOM1_KEY)
    localStorage.removeItem('mukbigwon.clues')
    localStorage.setItem('mukbigwon.run', '')
    localStorage.setItem('mukbigwon.intro.seen', '1')
    localStorage.setItem('mukbigwon.ending.seen', '1')
    localStorage.setItem('mukbigwon.hidden.seen', '1')
    // 발표 때는 탭 여러 개가 함께 열리므로 배경음은 꺼 둔다. 설정에서 다시 켤 수 있다
    localStorage.setItem('mukbigwon.bgm', 'off')
    // 발표는 일반 모드로 시작한다. 하드 모드는 발표 중에 설정에서 켜서 보여 준다
    localStorage.setItem('mukbigwon.mode', 'normal')
    window.location.reload()
    return true
  } catch {
    return false
  }
}

/** 지시의 방을 도 씨가 암호를 안다고 인정한 데서 시작하도록 저장해 둔다. 이어서 방에 들어가면 그 장면이 열린다. */
export async function prepareRoom1Demo(): Promise<boolean> {
  try {
    const { DEMO_ROOM1 } = await import('../script/demo')
    localStorage.setItem(ROOM1_KEY, JSON.stringify(DEMO_ROOM1))
    return true
  } catch {
    return false
  }
}

/** 환각의 방을 셋째 작품의 제출 직전(전부 처리해 둔 상태)에서 열기 위한 값. 방에 들어갈 때 넘긴다 */
export async function room2Demo(): Promise<{ round: number; rejected: number[] } | null> {
  try {
    const { DEMO_ROOM2 } = await import('../script/demo')
    return DEMO_ROOM2
  } catch {
    return null
  }
}
