'use client'

import { useState, useRef, useEffect } from 'react'
import styles from './page.module.css'

export default function Home() {
  const [isRecording, setIsRecording] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [transcript, setTranscript] = useState<string[]>([])
  const [status, setStatus] = useState<string>('Ready to start')
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])

  const startCall = async () => {
    try {
      setStatus('Requesting microphone access...')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        await processAudio(audioBlob)
        audioChunksRef.current = []
      }

      setIsRecording(true)
      setStatus('Listening... Click "Stop Speaking" when done')
      setTranscript(prev => [...prev, '🎤 You: (speaking...)'])
      mediaRecorder.start()
    } catch (error) {
      console.error('Error accessing microphone:', error)
      setStatus('Error: Could not access microphone')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop())
      setIsRecording(false)
      setStatus('Processing your speech...')
    }
  }

  const processAudio = async (audioBlob: Blob) => {
    try {
      const formData = new FormData()
      formData.append('audio', audioBlob, 'recording.webm')

      const response = await fetch('/api/call', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error('Failed to process audio')
      }

      const data = await response.json()

      // Update transcript with user's text
      setTranscript(prev => {
        const newTranscript = [...prev]
        newTranscript[newTranscript.length - 1] = `🎤 You: ${data.userText}`
        return [...newTranscript, `🤖 AI Agent: ${data.aiResponse}`]
      })

      // Speak the AI response
      if (data.audioUrl) {
        setIsSpeaking(true)
        setStatus('AI is speaking...')
        const audio = new Audio(data.audioUrl)
        audio.onended = () => {
          setIsSpeaking(false)
          setStatus('Ready - Click "Start Speaking" to continue')
        }
        await audio.play()
      } else {
        setStatus('Ready - Click "Start Speaking" to continue')
      }
    } catch (error) {
      console.error('Error processing audio:', error)
      setStatus('Error processing audio')
      setTranscript(prev => [...prev, '❌ Error: Could not process audio'])
    }
  }

  const resetConversation = () => {
    setTranscript([])
    setStatus('Ready to start')
  }

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <h1 className={styles.title}>AI Calling Agent</h1>
        <p className={styles.subtitle}>Voice-powered AI assistant</p>

        <div className={styles.statusBar}>
          <div className={`${styles.statusDot} ${isRecording ? styles.recording : isSpeaking ? styles.speaking : styles.ready}`}></div>
          <span>{status}</span>
        </div>

        <div className={styles.controls}>
          {!isRecording && !isSpeaking && (
            <button onClick={startCall} className={`${styles.button} ${styles.startButton}`}>
              🎤 Start Speaking
            </button>
          )}

          {isRecording && (
            <button onClick={stopRecording} className={`${styles.button} ${styles.stopButton}`}>
              ⏹️ Stop Speaking
            </button>
          )}

          {transcript.length > 0 && (
            <button onClick={resetConversation} className={`${styles.button} ${styles.resetButton}`}>
              🔄 Reset
            </button>
          )}
        </div>

        <div className={styles.transcript}>
          <h2>Conversation</h2>
          {transcript.length === 0 ? (
            <p className={styles.emptyState}>Start speaking to begin the conversation...</p>
          ) : (
            <div className={styles.messages}>
              {transcript.map((message, index) => (
                <div key={index} className={styles.message}>
                  {message}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={styles.info}>
          <h3>How it works:</h3>
          <ol>
            <li>Click "Start Speaking" and allow microphone access</li>
            <li>Speak your message or question</li>
            <li>Click "Stop Speaking" when finished</li>
            <li>The AI will transcribe, process, and respond with voice</li>
            <li>Continue the conversation naturally</li>
          </ol>
        </div>
      </div>
    </main>
  )
}
