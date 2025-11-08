import { NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'demo-mode',
})

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const audioFile = formData.get('audio') as Blob

    if (!audioFile) {
      return NextResponse.json({ error: 'No audio file provided' }, { status: 400 })
    }

    // Demo mode fallback
    if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'demo-mode') {
      return NextResponse.json({
        userText: 'Demo mode: Your speech would be transcribed here',
        aiResponse: 'This is a demo response. To enable full functionality, add your OPENAI_API_KEY environment variable in Vercel project settings.',
        audioUrl: null,
      })
    }

    // Convert Blob to File for OpenAI API
    const file = new File([audioFile], 'audio.webm', { type: 'audio/webm' })

    // Step 1: Transcribe audio using Whisper
    const transcription = await openai.audio.transcriptions.create({
      file: file,
      model: 'whisper-1',
    })

    const userText = transcription.text

    // Step 2: Get AI response using GPT
    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful AI calling agent. Provide clear, concise, and friendly responses. Keep answers brief and conversational, as if speaking on a phone call.',
        },
        {
          role: 'user',
          content: userText,
        },
      ],
      max_tokens: 150,
    })

    const aiResponse = completion.choices[0]?.message?.content || 'I apologize, I did not understand that.'

    // Step 3: Convert AI response to speech using TTS
    const speechResponse = await openai.audio.speech.create({
      model: 'tts-1',
      voice: 'alloy',
      input: aiResponse,
    })

    // Convert speech response to base64 for client playback
    const buffer = Buffer.from(await speechResponse.arrayBuffer())
    const audioBase64 = buffer.toString('base64')
    const audioUrl = `data:audio/mpeg;base64,${audioBase64}`

    return NextResponse.json({
      userText,
      aiResponse,
      audioUrl,
    })
  } catch (error) {
    console.error('Error processing call:', error)
    return NextResponse.json(
      {
        error: 'Failed to process audio',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
