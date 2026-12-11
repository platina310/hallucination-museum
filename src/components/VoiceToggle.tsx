// 문지기 목소리 켜기·끄기. 배경음 단추 옆에 둔다
import { useEffect, useState } from 'react'
import { onVoiceWanted, setVoiceWanted, voiceWanted } from '../game/voice'

export default function VoiceToggle() {
  const [on, setOn] = useState(voiceWanted)
  useEffect(() => onVoiceWanted(setOn), [])
  return (
    <button type="button" className="toggle bgm" aria-pressed={on} aria-label={on ? '목소리 켜짐' : '목소리 꺼짐'} onClick={() => setVoiceWanted(!on)} title="문지기 대사 목소리 (ElevenLabs로 녹음)">
      🗣 <span className="wide-only">목소리 </span>
      {on ? '켜짐' : '꺼짐'}
    </button>
  )
}
