import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Bot, X, Send, Sparkles, Database, PhoneCall, ShieldCheck } from 'lucide-react';

export default function FloatingAssistant() {
  const { user, API_BASE, token } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: 'Namaste! I am your Smart Emergency Response Assistant. How can I assist you right now?',
      language: 'en',
      dataUsed: []
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessage = async (textToSend) => {
    const query = textToSend || input;
    if (!query.trim()) return;

    const newMsgs = [...messages, { sender: 'user', text: query }];
    setMessages(newMsgs);
    setInput('');
    setLoading(true);

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${API_BASE}/agents/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: query
        })
      });
      const data = await res.json();
      setMessages([...newMsgs, {
        sender: 'ai',
        text: data.reply,
        language: data.language,
        dataUsed: data.data_used || [],
        escalation: data.escalation
      }]);
    } catch (err) {
      setMessages([...newMsgs, {
        sender: 'ai',
        text: 'Sorry, could not connect to emergency assistant service. Please call 112 directly.',
        dataUsed: []
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {/* Trigger Button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2.5 px-4 py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white shadow-2xl border border-slate-700 hover:scale-105 transition-all group"
        >
          <div className="p-1.5 rounded-full bg-red-600 text-white">
            <Bot className="w-5 h-5 animate-pulse" />
          </div>
          <div className="text-left hidden sm:block">
            <p className="text-xs font-bold leading-tight">Emergency AI Assistant</p>
            <p className="text-[10px] text-slate-400">English • हिन्दी • मराठी</p>
          </div>
        </button>
      )}

      {/* Chat Window */}
      {open && (
        <div className="w-[380px] sm:w-[420px] h-[550px] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200">
          {/* Header */}
          <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-red-600 text-white">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider">Citizen AI Assistant</h3>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono">DB Grounded</span>
                </div>
                <p className="text-[10px] text-slate-400">Multilingual Emergency Guidance</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-blue-600 text-white rounded-br-none'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-none border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <p className="whitespace-pre-line">{m.text}</p>
                </div>

                {/* Escalation Hotline Box */}
                {m.escalation && (
                  <div className="mt-2 w-full p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-red-800 dark:text-red-200">
                    <div className="flex items-center gap-1.5 font-bold mb-1">
                      <PhoneCall className="w-3.5 h-3.5 text-red-600" />
                      <span>Immediate Emergency Contacts:</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      <div>Police / Disaster: <b>112</b></div>
                      <div>Disaster Helpline: <b>1078</b></div>
                    </div>
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-slate-400 text-xs italic">
                <Sparkles className="w-3.5 h-3.5 animate-spin text-red-500" />
                <span>Searching emergency records...</span>
              </div>
            )}
          </div>

          {/* Quick Prompts */}
          <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto text-[11px] whitespace-nowrap">
            <button
              onClick={() => sendMessage('Where is the nearest open shelter with available beds?')}
              className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium"
            >
              🏥 Nearest Shelter
            </button>
            <button
              onClick={() => sendMessage('What is the status of my emergency request?')}
              className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium"
            >
              📋 My SOS Status
            </button>
            <button
              onClick={() => sendMessage('पूर आल्यावर काय करावे?')}
              className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium"
            >
              🌊 पूर सुरक्षा (मराठी)
            </button>
            <button
              onClick={() => sendMessage('बाढ़ के दौरान क्या सावधानियां बरतें?')}
              className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium"
            >
              ⚠️ सुरक्षा (हिंदी)
            </button>
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
            className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in English, हिन्दी, or मराठी..."
              className="flex-1 text-xs px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

