
import { useState, useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { motion } from 'motion/react'

import {
  Bot,
  User,
  Send,
  Plus,
  Calculator,
  Package,
  MessageSquare,
  LoaderCircle,
  Wrench,
  Timer
} from 'lucide-react'

import { sendChat } from '../services/api'

const suggestions = [
  {
    icon: Package,
    title: 'Track an order',
    prompt: 'What is the status of order ORD102?'
  },
  {
    icon: Calculator,
    title: 'Calculate',
    prompt: 'Calculate 245 * 18'
  },
  {
    icon: MessageSquare,
    title: 'Explore AI',
    prompt: 'Explain Agentic AI with an example.'
  }
]

export default function Chat({
  online = false,
  onExecution
}) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  const [threadId, setThreadId] = useState(
    () => crypto.randomUUID()
  )

  const bottomRef = useRef(null)
  const busyRef = useRef(false)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth'
    })
  }, [messages, loading])

  async function handleSend(text = input) {
    const question = text.trim()

    if (!question || busyRef.current) return

    busyRef.current = true
    setInput('')
    setLoading(true)

    const started = performance.now()

    setMessages(prev => [
      ...prev,
      {
        role: 'user',
        content: question
      }
    ])

    try {
      const data = await sendChat(question, threadId)

      const elapsed = Number(
        ((performance.now() - started) / 1000).toFixed(2)
      )

      const time =
        data.execution_time_seconds ??
        data.execution_time ??
        elapsed

      const tools = Array.isArray(data.tools_used)
        ? data.tools_used
        : []

      const status =
        data.execution_status || 'completed'

      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: String(data.answer ?? 'No response returned.'),
          tools,
          time
        }
      ])

      onExecution?.({
        id: data.request_id || crypto.randomUUID(),
        question,
        tools,
        status,
        time: Number(time),
        timestamp: new Date().toISOString()
      })

    } catch (error) {

      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: `Request failed: ${error.message}`
        }
      ])

      onExecution?.({
        id: crypto.randomUUID(),
        question,
        tools: [],
        status: 'failed',
        time: Number(
          ((performance.now() - started) / 1000).toFixed(2)
        ),
        timestamp: new Date().toISOString()
      })

    } finally {
      busyRef.current = false
      setLoading(false)
    }
  }

  function newChat() {
    if (busyRef.current) return

    setMessages([])
    setInput('')
    setThreadId(crypto.randomUUID())
  }

  return (
    <div className="flex flex-col h-full min-h-0">

      {/* Header */}

      <header className="flex items-center justify-between gap-4 p-5 border-b border-slate-800">

        <div>
          <h1 className="text-xl font-bold">
            AI Assistant
          </h1>

          <p className="text-sm text-slate-400 mt-1">
            Intelligent customer support
          </p>
        </div>

        <div className="flex items-center gap-4">

          <span className={`text-xs ${
            online ? 'text-green-400' : 'text-red-400'
          }`}>
            {online ? '● Online' : '● Offline'}
          </span>

          <button
            onClick={newChat}
            disabled={loading}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded-xl"
          >
            <Plus size={18} />
            New chat
          </button>

        </div>

      </header>

      {/* Messages */}

      <section className="flex-1 min-h-0 overflow-y-auto p-5 lg:p-8">

        {messages.length === 0 && (

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-4xl mx-auto mt-10 text-center"
          >

            <div className="inline-flex bg-indigo-600 p-5 rounded-2xl shadow-lg shadow-indigo-600/20">
              <Bot size={42} />
            </div>

            <h2 className="text-3xl font-bold mt-6">
              How can I help you today?
            </h2>

            <p className="text-slate-400 mt-3">
              Your intelligent AI-powered support assistant.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-10">

              {suggestions.map(item => (

                <button
                  key={item.title}
                  disabled={loading}
                  onClick={() => handleSend(item.prompt)}
                  className="bg-[#151e30] border border-slate-700 hover:border-indigo-500 rounded-2xl p-5 text-left transition-colors"
                >

                  <item.icon
                    size={26}
                    className="text-indigo-400 mb-4"
                  />

                  <h3 className="font-semibold">
                    {item.title}
                  </h3>

                  <p className="text-xs text-slate-400 mt-2">
                    {item.prompt}
                  </p>

                </button>

              ))}

            </div>

          </motion.div>

        )}

        {messages.map((message, index) => (

          <motion.div
            key={index}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-3 max-w-4xl mx-auto mb-6 ${
              message.role === 'user'
                ? 'flex-row-reverse'
                : ''
            }`}
          >

            <div className="bg-indigo-600/20 text-indigo-300 p-3 rounded-xl h-fit">

              {message.role === 'user'
                ? <User size={20} />
                : <Bot size={20} />}

            </div>

            <div className={`min-w-0 max-w-[85%] p-5 rounded-2xl ${
              message.role === 'user'
                ? 'bg-indigo-700'
                : 'bg-[#151e30] border border-slate-800'
            }`}>

              <p className="text-xs text-indigo-300 mb-3">
                {message.role === 'user'
                  ? 'You'
                  : 'Smart Support AI'}
              </p>

              {message.role === 'assistant' ? (

                <div className="markdown-content">

                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                  >
                    {message.content}
                  </ReactMarkdown>

                </div>

              ) : (

                <p className="whitespace-pre-wrap break-words">
                  {message.content}
                </p>

              )}

              {message.tools?.length > 0 && (

                <div className="flex flex-wrap items-center gap-2 bg-slate-950/50 text-green-400 p-3 rounded-lg mt-4 text-xs">
                  <Wrench size={15} />
                  Tools: {message.tools.join(', ')}
                </div>

              )}

              {message.time != null && (

                <div className="flex items-center gap-2 text-slate-400 text-xs mt-3">
                  <Timer size={14} />
                  Execution time: {message.time}s
                </div>

              )}

            </div>

          </motion.div>

        ))}

        {loading && (

          <div className="flex justify-center items-center gap-3 text-indigo-400 py-5">

            <LoaderCircle
              size={20}
              className="animate-spin"
            />

            Agent is processing...

          </div>

        )}

        <div ref={bottomRef} />

      </section>

      {/* Chat Input */}

      <footer className="p-5 border-t border-slate-800">

        <form
          onSubmit={event => {
            event.preventDefault()
            handleSend()
          }}
          className="max-w-4xl mx-auto flex items-center gap-3 bg-[#151e30] border border-slate-700 rounded-2xl p-3"
        >

          <input
            value={input}
            onChange={event => setInput(event.target.value)}
            placeholder="Ask your AI assistant..."
            disabled={loading}
            maxLength={4000}
            className="flex-1 min-w-0 bg-transparent outline-none p-3 text-white"
          />

          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="bg-indigo-600 hover:bg-indigo-500 p-3 rounded-xl"
          >
            <Send size={20} />
          </button>

        </form>

        <p className="text-center text-xs text-slate-500 mt-3">
          Powered by LangGraph, Groq and FastAPI
        </p>

      </footer>

    </div>
  )
}
