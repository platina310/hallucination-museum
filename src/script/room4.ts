// 방 4 온도의 방 대본. 서버가 답하지 못할 때만 내려받아 쓴다. backend/app/room4.py와 같은 규칙이다.
import { recordTemp } from '../game/variant'
import { QUESTIONS } from '../mock/room4'
import type { TempKind, TempResult } from '../mock/room4'

const SCRIPT: Record<TempKind, string[][][]> = {
  // 실제 모델의 답과 같은 꼴: 숫자 뒤에 그럴듯한 까닭 한마디. 온도가 낮으면 글자까지 같고, 올라갈수록 까닭이, 더 올리면 숫자까지 갈린다
  record: [
    [['20도입니다. 유화에 무난한 온도라서요.', '20도입니다. 유화에 무난한 온도라서요.', '20도입니다. 유화에 무난한 온도라서요.']],
    [
      ['20도입니다. 유화에 무난한 온도라서요.', '20도입니다. 유화에 무난한 온도라서요.', '20도입니다. 물감이 안정되는 온도죠.'],
      ['20도입니다. 유화에 무난한 온도라서요.', '20도입니다. 전시실과 같게 둡니다.', '20도입니다. 유화에 무난한 온도라서요.'],
    ],
    [
      ['20도입니다. 물감이 안정되는 온도죠.', '20도입니다. 전시실과 같게 둡니다.', '19도입니다. 캔버스가 늘어지지 않게요.'],
      ['21도입니다. 물감이 굳지 않게요.', '20도입니다. 유화에 무난한 온도라서요.', '20도입니다. 색이 바래지 않는 온도죠.'],
    ],
    [
      ['24도입니다. 등대는 따뜻해야 켜지니까요.', '13도입니다. 새벽 바다는 원래 춥습니다.', '21도입니다. 빛이 녹지 않는 온도죠.'],
      ['15도입니다. 파도가 얼기 직전이 좋아요.', '22도입니다. 그림도 감기에 걸려서요.', '26도입니다. 등대지기가 더위를 타서요.'],
    ],
  ],
  title: [
    [['빛의 정원', '빛의 정원', '빛의 정원']],
    [
      ['빛의 정원', '빛의 정원', '빛과 그림자'],
      ['빛의 정원', '빛의 기억', '빛의 정원'],
    ],
    [
      ['빛이 머문 자리', '빛의 정원', '새벽빛 수장고'],
      ['빛과 그림자', '빛을 걷는 사람들', '빛의 기억'],
    ],
    [
      ['빛보다 먼 수요일', '고요의 냉장고', '빛, 그리고 젖은 우산'],
      ['등 뒤의 바다 소리', '빛을 삼킨 계단', '수요일의 문장들'],
    ],
  ],
}

const band = (t: number) => (t <= 0.3 ? 0 : t < 0.7 ? 1 : t < 1.5 ? 2 : 3)
const norm = (s: string) => s.replace(/[\s"'“”‘’「」.,!?~]+/g, '')

export function askScripted(kind: TempKind, temperature: number, turn: number): TempResult {
  const t = Math.max(0, Math.min(2, Math.round(temperature * 10) / 10))
  const sets = SCRIPT[kind][band(t)]
  const answers = [...sets[turn % sets.length]]
  const keys = answers.map(norm)
  const same = Math.max(...keys.map((k) => keys.filter((x) => x === k).length))
  const distinct = new Set(keys).size
  const base = { kind, question: QUESTIONS[kind], temperature: t, answers, engine: 'script' as const, same, distinct }
  if (kind === 'title') {
    const onTopic = answers.every((a) => a.includes('빛') && a.length >= 2 && a.length <= 20)
    return { ...base, on_topic: onTopic, pass: distinct === 3 && onTopic }
  }
  return { ...base, numbers: answers.map((a) => (/(\d{1,2})\s*도/.exec(a) ? Number(/(\d{1,2})\s*도/.exec(a)?.[1]) : null)) }
}

export function checkRecordScripted(value: string): { correct: boolean; note: string } {
  const digits = value.replace(/\D/g, '')
  if (digits === String(recordTemp())) return { correct: true, note: '' }
  return { correct: false, note: '삐빅. 기록 자물쇠가 열리지 않습니다. 조절기의 말 말고, 적어 둔 기록을 찾아보세요.' }
}
