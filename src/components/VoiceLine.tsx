// 화면에 대사가 뜨면 목소리를 튼다. 그림은 그리지 않는다.
import { useEffect } from 'react'
import { playVoice, stopVoice } from '../game/voice'

function useVoiceLine(text: string) {
  useEffect(() => {
    playVoice(text)
  }, [text])
  // 화면을 떠나면 하던 말을 멈춘다
  useEffect(() => stopVoice, [])
}

export default function VoiceLine({ text }: { text: string }) {
  useVoiceLine(text)
  return null
}
