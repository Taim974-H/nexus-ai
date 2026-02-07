import { useState, useRef, useEffect } from 'react';
import { api } from '../api/client';
import type { AskResponse } from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  MessageSquare, Send, Mic, MicOff, Brain,
  Sparkles, User, ChevronRight, BookOpen
} from 'lucide-react';

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  response?: AskResponse;
  timestamp: Date;
}

export function AIAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 0,
      role: 'assistant',
      content: 'I\'m your AI Chief of Staff. Ask me anything about your organization — who knows what, what changed today, where knowledge is blocked, or any strategic question. You can also use voice input.',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Setup Web Speech API
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0].transcript)
          .join('');
        setInput(transcript);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleVoice = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser. Try Chrome.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleSend = async () => {
    const question = input.trim();
    if (!question || loading) return;

    const userMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: question,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const response = await api.ask(question);

      const assistantMsg: ChatMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: response.answer,
        response,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      const errorMsg: ChatMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: 'Sorry, I encountered an error processing your question. Please try again.',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    }

    setLoading(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const suggestedQuestions = [
    'What changed today?',
    'Who knows about the product strategy?',
    'What is the current source of truth?',
    'What are the open conflicts?',
    'What is the status of the enterprise launch?',
  ];

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-800">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Brain size={22} className="text-indigo-400" />
          AI Chief of Staff
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Ask anything about your organization — powered by multi-agent reasoning
        </p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}>
            {msg.role === 'assistant' && (
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                <Brain size={16} className="text-white" />
              </div>
            )}

            <div className={`max-w-[75%] ${msg.role === 'user' ? 'order-first' : ''}`}>
              <div
                className={`rounded-xl p-4 ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'glow-card text-gray-300'
                }`}
              >
                <MarkdownRenderer content={msg.content} className="text-sm" />
              </div>

              {/* Agent Reasoning Chain */}
              {msg.response?.agent_reasoning && msg.response.agent_reasoning.length > 0 && (
                <div className="mt-3 p-3 rounded-lg bg-gray-900/50 border border-gray-800/50">
                  <div className="text-[10px] font-semibold text-indigo-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                    <Sparkles size={10} />
                    Agent Reasoning Chain
                  </div>
                  <div className="space-y-2">
                    {msg.response.agent_reasoning.map((step, i) => (
                      <div key={i} className="reasoning-step flex items-start gap-2">
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <span className="w-5 h-5 rounded-full bg-indigo-500/20 flex items-center justify-center text-[10px] text-indigo-400 font-bold">
                            {step.step}
                          </span>
                          <ChevronRight size={10} className="text-gray-600" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-semibold text-purple-400">
                              {step.agent}
                            </span>
                            <span className="text-[10px] text-gray-600">→</span>
                            <span className="text-[10px] text-gray-500">{step.action}</span>
                          </div>
                          <p className="text-[11px] text-gray-400 mt-0.5">{step.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sources */}
              {msg.response?.sources && msg.response.sources.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {msg.response.sources.map((s, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-800 text-[10px] text-gray-400">
                      <BookOpen size={8} />
                      {s.title || s.type}
                    </span>
                  ))}
                </div>
              )}

              {/* Confidence */}
              {msg.response && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1 flex-1 bg-gray-800 rounded-full overflow-hidden max-w-[100px]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${msg.response.confidence * 100}%`,
                        background: msg.response.confidence > 0.7 ? '#22c55e' :
                                    msg.response.confidence > 0.4 ? '#f59e0b' : '#ef4444',
                      }}
                    />
                  </div>
                  <span className="text-[10px] text-gray-500">
                    {(msg.response.confidence * 100).toFixed(0)}% confidence
                  </span>
                </div>
              )}

              <div className="text-[10px] text-gray-600 mt-1">
                {msg.timestamp.toLocaleTimeString()}
              </div>
            </div>

            {msg.role === 'user' && (
              <div className="w-8 h-8 rounded-lg bg-gray-700 flex items-center justify-center flex-shrink-0">
                <User size={16} className="text-gray-300" />
              </div>
            )}
          </div>
        ))}

        {/* Loading indicator */}
        {loading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
              <Brain size={16} className="text-white animate-pulse" />
            </div>
            <div className="glow-card rounded-xl p-4">
              <div className="flex items-center gap-2">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span className="text-xs text-gray-500">Agents are reasoning...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Questions */}
      {messages.length <= 1 && (
        <div className="px-4 pb-2">
          <div className="flex flex-wrap gap-2">
            {suggestedQuestions.map((q) => (
              <button
                key={q}
                onClick={() => { setInput(q); }}
                className="px-3 py-1.5 rounded-full text-xs text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20 transition"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="p-4 border-t border-gray-800">
        <div className="flex items-center gap-2">
          <button
            onClick={toggleVoice}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
              isListening
                ? 'bg-red-500 text-white voice-active'
                : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700'
            }`}
            title={isListening ? 'Stop listening' : 'Voice input'}
          >
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>

          <div className="flex-1 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isListening ? 'Listening...' : 'Ask your AI Chief of Staff...'}
              className="w-full px-4 py-2.5 rounded-xl bg-gray-900 border border-gray-700 text-white text-sm focus:border-indigo-500 focus:outline-none placeholder:text-gray-600"
              disabled={loading}
            />
          </div>

          <button
            onClick={handleSend}
            disabled={!input.trim() || loading}
            className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center hover:bg-indigo-500 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={18} />
          </button>
        </div>

        {isListening && (
          <div className="mt-2 flex items-center gap-2 text-xs text-red-400">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            Recording... speak your question
          </div>
        )}
      </div>
    </div>
  );
}
