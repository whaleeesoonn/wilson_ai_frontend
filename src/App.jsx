import { useEffect, useRef, useState } from "react";

const API_BASE_DEFAULT = import.meta.env.VITE_API_BASE || "http://localhost:8000";

const STARTERS = [
  { label: "Explain simply", text: "Explain this like I'm new to it" },
  { label: "Outline an idea", text: "Help me outline an idea" },
  { label: "Debug my code", text: "Find the bug in my code" },
  { label: "Give me options", text: "Give me three angles on this" },
];

function Message({ role, content, streaming }) {
  const isUser = role === "user";
  return (
    <div className={`entry ${isUser ? "entry--user" : "entry--assistant"}`}>
      <div className="bubble">
        {content}
        {streaming && <span className="caret" />}
      </div>
    </div>
  );
}

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [connected, setConnected] = useState(null);
  const [apiBase, setApiBase] = useState(API_BASE_DEFAULT);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const threadRef = useRef(null);
  const textareaRef = useRef(null);

  async function checkHealth() {
    setConnected(null);
    try {
      const res = await fetch(`${apiBase}/health`);
      setConnected(res.ok);
    } catch {
      setConnected(false);
    }
  }

  useEffect(() => {
    checkHealth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages]);

  const autoGrow = (el) => {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 150) + "px";
  };

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    const nextMessages = [...messages, { role: "user", content: trimmed }];
    setMessages([...nextMessages, { role: "assistant", content: "" }]);
    setInput("");
    setIsStreaming(true);
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    try {
      const res = await fetch(`${apiBase}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Request failed: ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: acc };
          return copy;
        });
      }
    } catch (err) {
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = {
          role: "assistant",
          content: `Couldn't reach the backend at ${apiBase}. Check the URL in settings, and that your FastAPI server is running.\n\n(${err.message})`,
        };
        return copy;
      });
    } finally {
      setIsStreaming(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  return (
    <div className="frame">
      <header className="page-head">
        <div className="brand">
          <div className="mark">
            <span />
          </div>
          <div className="brand-text">
            <h1>WILSON AI</h1>
            <p>AI assistant</p>
          </div>
        </div>

        <div className="settings">
          <button
            className="conn-btn"
            onClick={() => {
              setSettingsOpen((s) => !s);
              checkHealth();
            }}
          >
            <span
              className={`dot ${
                connected === true ? "dot--live" : connected === false ? "dot--down" : ""
              }`}
            />
            {connected === null ? "checking" : connected ? "online" : "offline"}
          </button>

          {settingsOpen && (
            <div className="settings-panel" onClick={(e) => e.stopPropagation()}>
              <label htmlFor="apiBase">Backend URL</label>
              <input
                id="apiBase"
                type="text"
                value={apiBase}
                spellCheck={false}
                onChange={(e) => setApiBase(e.target.value.trim().replace(/\/$/, ""))}
              />
              <div className="hint">
                Points at your FastAPI backend's <code>/chat/stream</code> endpoint.
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="thread-wrap" ref={threadRef}>
        {messages.length === 0 ? (
          <div className="empty">
            <div className="mark-lg">
              <span />
            </div>
            <h2>How can I help?</h2>
            <p>Ask a question, share something you're working on, or start with an idea below.</p>
            <div className="chips">
              {STARTERS.map((s) => (
                <button key={s.label} className="chip" onClick={() => sendMessage(s.text)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="thread">
            {messages.map((m, i) => (
              <Message
                key={i}
                role={m.role}
                content={m.content}
                streaming={isStreaming && i === messages.length - 1 && m.role === "assistant"}
              />
            ))}
          </div>
        )}
      </main>

      <footer className="composer">
        <textarea
          ref={textareaRef}
          value={input}
          placeholder="Message..."
          rows={1}
          onChange={(e) => {
            setInput(e.target.value);
            autoGrow(e.target);
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          className="send"
          onClick={() => sendMessage(input)}
          disabled={!input.trim() || isStreaming}
          aria-label="Send message"
        >
          {isStreaming ? <span className="spinner" /> : "↑"}
        </button>
      </footer>
    </div>
  );
}
