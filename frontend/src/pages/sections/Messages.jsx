import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CheckCheck, MessageCircle, RefreshCw, Send, ShieldCheck, UserRound } from "lucide-react";
import { apiRequest } from "../../services/api";
import PublicProfileModal from "../../components/PublicProfileModal/PublicProfileModal";
import ProfileAvatar from "../../components/ProfileAvatar/ProfileAvatar";
import "./Messages.css";

function currentUserId() {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      const user = JSON.parse(storage.getItem("ethioLanceUser") || "null");
      if (user?.id || user?.userId) return Number(user.id || user.userId);
    } catch { /* Check the other storage location. */ }
  }
  return null;
}

function displayName(person) {
  return [person?.firstName, person?.lastName].filter(Boolean).join(" ") || "EthioLance member";
}

function formatTime(value, includeDate = false) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const sameDay = date.toDateString() === new Date().toDateString();
  return includeDate && !sameDay
    ? date.toLocaleDateString("en-ET", { month: "short", day: "numeric" })
    : date.toLocaleTimeString("en-ET", { hour: "numeric", minute: "2-digit" });
}

function Messages({ onNavigate, contractFilter }) {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [profileUserId, setProfileUserId] = useState(null);
  const messagesEndRef = useRef(null);
  const userId = currentUserId();

  const loadConversations = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest("/messages/conversations");
      let next = Array.isArray(data.conversations) ? data.conversations : [];
      if (contractFilter) {
        next = next.filter((item) => item.jobId === Number(contractFilter.jobId) &&
          item.freelancerId === Number(contractFilter.freelancerId) &&
          item.clientId === Number(contractFilter.clientId));
        if (!next.length && userId === Number(contractFilter.clientId)) {
          await apiRequest("/messages/conversations", {
            method: "POST",
            body: JSON.stringify({ freelancerId: Number(contractFilter.freelancerId), jobId: Number(contractFilter.jobId) }),
          });
          const refreshed = await apiRequest("/messages/conversations");
          next = (refreshed.conversations || []).filter((item) => item.jobId === Number(contractFilter.jobId) &&
            item.freelancerId === Number(contractFilter.freelancerId) && item.clientId === Number(contractFilter.clientId));
        }
      }
      setConversations(next);
      setActiveId((current) => current && next.some((item) => item.id === current)
        ? current
        : current ? null : next[0]?.id || null);
      setError("");
    } catch (loadError) {
      if (!silent) setError(loadError.message || "Unable to load your conversations.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [contractFilter, userId]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  const activeConversation = useMemo(
    () => conversations.find((item) => item.id === activeId) || null,
    [activeId, conversations]
  );
  const otherPerson = activeConversation
    ? (activeConversation.clientId === userId ? activeConversation.freelancer : activeConversation.client)
    : null;

  const loadMessages = useCallback(async (conversationId, silent = false) => {
    if (!conversationId) return;
    if (!silent) setMessagesLoading(true);
    try {
      const data = await apiRequest(`/messages/conversations/${conversationId}/messages`);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      if (!silent) {
        await apiRequest(`/messages/conversations/${conversationId}/read`, { method: "PUT" });
      }
      setError("");
    } catch (loadError) {
      if (!silent) setError(loadError.message || "Unable to load this conversation.");
    } finally {
      if (!silent) setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!activeId) { setMessages([]); return undefined; }
    loadMessages(activeId);
    const poll = window.setInterval(() => {
      loadMessages(activeId, true);
      loadConversations(true);
    }, 4000);
    return () => window.clearInterval(poll);
  }, [activeId, loadMessages, loadConversations]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages]);

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !activeId || sending) return;
    setSending(true);
    setError("");
    setNotice("");
    try {
      const data = await apiRequest(`/messages/conversations/${activeId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      if (data.data) setMessages((previous) => [...previous, data.data]);
      setDraft("");
      loadConversations(true);
    } catch (sendError) {
      setError(sendError.message || "Message could not be sent.");
      if (/cannot be shared|not allowed|external link|phone number|email address/i.test(sendError.message || "")) {
        setNotice("For your safety, keep contact details and external links in EthioLance until your contract is active.");
      }
    } finally {
      setSending(false);
    }
  };

  const latest = (conversation) => conversation.messages?.[0];
  const unread = (conversation) => {
    const message = latest(conversation);
    return Boolean(message && message.senderId !== userId && !message.isRead);
  };

  return (
    <main className="ethio-messages-page">
      <header className="ethio-messages-heading">
        <div><h1>Messages</h1></div>
        <button type="button" className="ethio-messages-refresh" onClick={() => loadConversations()} disabled={loading} aria-label="Refresh conversations"><RefreshCw size={17} /></button>
      </header>
      {error && <div className="ethio-messages-alert" role="alert">{error}</div>}
      {notice && <div className="ethio-messages-alert safety" role="status">{notice}</div>}

      <section className={`ethio-messages-shell${activeConversation ? " has-active" : ""}`} aria-label="Messages">
        <aside className={`ethio-messages-sidebar${activeConversation ? " mobile-hidden" : ""}`}>
          <div className="ethio-messages-sidebar-heading"><div><h2>Inbox</h2><span>{conversations.length} {conversations.length === 1 ? "conversation" : "conversations"}</span></div><MessageCircle size={19} /></div>
          {loading ? <div className="ethio-messages-list-state">Loading conversations…</div> : conversations.length ? (
            <div className="ethio-messages-conversation-list">
              {conversations.map((conversation) => {
                const person = conversation.clientId === userId ? conversation.freelancer : conversation.client;
                const last = latest(conversation);
                return <article key={conversation.id} className={`ethio-messages-conversation${conversation.id === activeId ? " selected" : ""}`}>
                  <button type="button" className="ethio-messages-avatar profile-trigger" onClick={() => setProfileUserId(person?.id)} aria-label={`View ${displayName(person)} profile`}><ProfileAvatar userId={person?.id} name={displayName(person)} imageUrl={person?.profileImageUrl || person?.freelancerProfile?.profileImageUrl || person?.clientProfile?.profileImageUrl} /></button>
                  <button type="button" className="ethio-messages-conversation-select" onClick={() => { setActiveId(conversation.id); setError(""); setNotice(""); }}>
                    <span className="ethio-messages-conversation-copy"><strong>{displayName(person)}</strong><small>{conversation.job?.title || "Project conversation"}</small><span>{last?.content || "No messages yet. Start the conversation."}</span></span>
                    <span className="ethio-messages-conversation-meta">{last && <time>{formatTime(last.createdAt, true)}</time>}{unread(conversation) && <i aria-label="Unread message" />}</span>
                  </button>
                </article>;
              })}
            </div>
          ) : <div className="ethio-messages-list-state"><span className="ethio-messages-empty-icon"><MessageCircle size={23} /></span><strong>Your inbox is empty</strong><p>Conversations about your projects will appear here.</p>{onNavigate && <button type="button" onClick={() => onNavigate("Proposals")}>View proposals</button>}</div>}
        </aside>

        <section className={`ethio-messages-thread${activeConversation ? "" : " no-thread"}`} aria-label="Conversation">
          {activeConversation ? <>
            <header className="ethio-messages-thread-header"><button className="ethio-messages-back" type="button" onClick={() => setActiveId(null)} aria-label="Back to inbox"><ArrowLeft size={18} /></button><button type="button" className="ethio-messages-avatar profile-trigger" onClick={() => setProfileUserId(otherPerson?.id)} aria-label={`View ${displayName(otherPerson)} profile`}><ProfileAvatar userId={otherPerson?.id} name={displayName(otherPerson)} imageUrl={otherPerson?.profileImageUrl || otherPerson?.freelancerProfile?.profileImageUrl || otherPerson?.clientProfile?.profileImageUrl} /></button><div><strong>{displayName(otherPerson)}</strong><span>{activeConversation.job?.title || "Project conversation"}</span></div><ShieldCheck className="ethio-messages-secure" size={19} aria-label="Protected conversation" /></header>
            <div className="ethio-messages-safety"><ShieldCheck size={15} /><span>Keep communication here. Contact details and external links are restricted until a contract is active.</span></div>
            <div className="ethio-messages-history" aria-live="polite">
              {messagesLoading ? <div className="ethio-messages-history-state">Loading messages…</div> : messages.length ? messages.map((message) => {
                const mine = message.senderId === userId;
                return <article key={message.id} className={`ethio-message-row${mine ? " mine" : ""}`}><div className="ethio-message-bubble"><p>{message.content}</p><footer><time>{formatTime(message.createdAt)}</time>{mine && message.isRead && <CheckCheck size={14} aria-label="Read" />}</footer></div></article>;
              }) : <div className="ethio-messages-history-state"><span className="ethio-messages-empty-icon"><UserRound size={22} /></span><strong>Start the conversation</strong><p>Introduce yourself and talk through the project details.</p></div>}
              <div ref={messagesEndRef} />
            </div>
            <form className="ethio-messages-composer" onSubmit={sendMessage}><textarea aria-label="Write a message" placeholder="Write a message…" value={draft} maxLength={5000} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage(event); } }} disabled={sending} /><div><span>{draft.length}/5000 <small>· Enter to send, Shift+Enter for a new line</small></span><button type="submit" disabled={!draft.trim() || sending} aria-label="Send message">{sending ? <span className="ethio-messages-send-loading" /> : <Send size={17} />}<span>{sending ? "Sending" : "Send"}</span></button></div></form>
          </> : <div className="ethio-messages-thread-placeholder"><span className="ethio-messages-empty-icon"><MessageCircle size={26} /></span><h2>Select a conversation</h2><p>Choose a conversation from your inbox to read and reply.</p></div>}
        </section>
      </section>
      {profileUserId && <PublicProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />}
    </main>
  );
}

export default Messages;
