import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { useAuth } from '../auth/AuthContext'
import { useQuestion, useQuestionHistory } from '../data/hooks/useQuestions'
import { useConversation, useSendMessage, type ChatMsg } from '../data/hooks/useAI'

export default function Explain() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { id } = useParams<{ id: string }>()
  const qid = Number(id)
  const aiEnabled = !!user?.ai_enabled

  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [initialized, setInitialized] = useState(false)
  const [busy, setBusy] = useState(false)
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const prevQidRef = useRef<number | null>(null)
  useEffect(() => {
    if (prevQidRef.current !== null && prevQidRef.current !== qid) {
      setInitialized(false)
      setMessages([])
    }
    prevQidRef.current = qid
  }, [qid])

  const { data: question } = useQuestion(qid)
  const { data: history } = useQuestionHistory(qid)
  const { data: existing } = useConversation(aiEnabled ? qid : null)
  const sendMessage = useSendMessage()

  const buildInitialMessage = (): string => {
    if (!question) return ''
    const choices = question.choices.map((c, i) => `  ${String.fromCharCode(65 + i)}) ${c}`).join('\n')
    const correct = question.correct_indexes.map((i) => String.fromCharCode(65 + i)).join(', ')
    const latest = (history as any)?.[0]
    const userLetters = latest?.selected_indexes?.length
      ? latest.selected_indexes.map((i: number) => String.fromCharCode(65 + i)).join(', ')
      : '(no answer recorded)'
    const isCorrect = latest?.is_correct ?? false
    return (
      `Topic: ${question.topic}\n` +
      `Question: ${question.question}\n` +
      `Choices:\n${choices}\n` +
      `Correct answer(s): ${correct}\n` +
      `My answer(s): ${userLetters} — I got it ${isCorrect ? 'CORRECT' : 'WRONG'}.\n` +
      (question.explanation ? `Existing short explanation: ${question.explanation}\n\n` : '\n') +
      `Please explain why the correct answer is right, why my pick was ${isCorrect ? 'right' : 'wrong'}, ` +
      `and give me ways to remember this for the test.`
    )
  }

  useEffect(() => {
    if (initialized || !question || existing === undefined) return
    if (existing && existing.length > 0) {
      setMessages(existing)
      setInitialized(true)
      return
    }
    const initial: ChatMsg = { role: 'user', content: buildInitialMessage() }
    setMessages([initial])
    setInitialized(true)
    setBusy(true)
    sendMessage.mutateAsync({ question_id: qid, messages: [initial] })
      .then((reply) => setMessages([initial, { role: 'assistant', content: reply }]))
      .catch(() => {})
      .finally(() => {
        setBusy(false)
        setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }), 50)
      })
  }, [existing, initialized, question, history])

  const send = async () => {
    const text = input.trim()
    if (!text || busy) return
    setInput('')
    const userMsg: ChatMsg = { role: 'user', content: text }
    const next = [...messages, userMsg]
    setMessages(next)
    setBusy(true)
    sendMessage.mutateAsync({ question_id: qid, messages: next })
      .then((reply) => {
        setMessages([...next, { role: 'assistant', content: reply }])
        setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }), 50)
      })
      .catch(() => {})
      .finally(() => setBusy(false))
  }

  if (!aiEnabled) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/review')}
          className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
        >
          &lt;- Back to review
        </button>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">AI is not enabled</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            AI explanations are not enabled for this account.
          </p>
        </div>
      </div>
    )
  }

  if (!question) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>

  // Hide the first context-dump message from the visible chat
  const visible = messages.filter((_, i) => i !== 0)

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      {/* Context card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 mb-3 flex-shrink-0">
        <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{question.topic}</p>
        <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">{question.question}</p>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 pb-3">
        {visible.length === 0 && busy && (
          <div className="max-w-[90%] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600" />
          </div>
        )}
        {visible.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[90%] rounded-2xl border p-3 ${
              m.role === 'user'
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
            }`}>
              {m.role === 'user' ? (
                <p className="text-sm leading-relaxed">{m.content}</p>
              ) : (
                <div className="text-sm leading-relaxed [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_strong]:font-bold [&_em]:italic">
                  <ReactMarkdown>{m.content}</ReactMarkdown>
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && visible.length > 0 && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600" />
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="flex-shrink-0 flex items-end gap-2 border-t border-slate-200 dark:border-slate-700 pt-3">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          placeholder="Ask a follow-up..."
          disabled={busy}
          rows={2}
          className="flex-1 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          onClick={send}
          disabled={!input.trim() || busy}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl px-4 py-2.5 font-semibold text-sm transition"
        >
          Send
        </button>
      </div>
    </div>
  )
}
