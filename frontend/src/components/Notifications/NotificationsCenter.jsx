import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, BellOff, BriefcaseBusiness, Check, CheckCheck, Clock3, CreditCard, FileText, Filter, Loader2, MessageSquare, RefreshCw, Trash2 } from "lucide-react";
import { apiRequest } from "../../services/api";
import "./NotificationsCenter.css";

const filters = ["All", "Unread", "Read"];
const iconFor = (type = "") => {
  if (type.includes("PROPOSAL")) return FileText;
  if (type.includes("MESSAGE")) return MessageSquare;
  if (type.includes("PAYMENT")) return CreditCard;
  if (type.includes("CONTRACT") || type.includes("WORK") || type.includes("MILESTONE")) return BriefcaseBusiness;
  return Bell;
};

function relativeGroup(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Earlier";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return "Earlier";
}

function timeLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${relativeGroup(value) === "Today" ? "Today · " : ""}${date.toLocaleTimeString("en-ET", { hour: "numeric", minute: "2-digit" })}`;
}

export default function NotificationsCenter({ onNavigate, role = "FREELANCER" }) {
  const [notifications, setNotifications] = useState([]);
  const [activeFilter, setActiveFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async (nextPage = 1, append = false) => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest(`/notifications?page=${nextPage}&limit=20`);
      const received = Array.isArray(data.notifications) ? data.notifications : [];
      setNotifications((previous) => append ? [...previous, ...received] : received);
      setPage(data.page || nextPage);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setUnreadCount(data.unreadCount || 0);
    } catch (loadError) {
      setError(loadError.message || "Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadNotifications(); }, [loadNotifications]);

  const filtered = useMemo(() => notifications.filter((item) => {
    if (activeFilter === "Unread") return !item.isRead;
    if (activeFilter === "Read") return item.isRead;
    return true;
  }), [activeFilter, notifications]);
  const groups = ["Today", "Yesterday", "Earlier"].map((date) => ({
    date,
    items: filtered.filter((item) => relativeGroup(item.createdAt) === date),
  })).filter((group) => group.items.length);

  const markOneRead = async (id) => {
    setWorkingId(id); setError("");
    try {
      await apiRequest(`/notifications/${id}/read`, { method: "PUT" });
      setNotifications((previous) => previous.map((item) => item.id === id ? { ...item, isRead: true } : item));
      setUnreadCount((count) => Math.max(0, count - 1));
      window.dispatchEvent(new Event("ethio-notifications-updated"));
    } catch (actionError) { setError(actionError.message || "Unable to mark notification as read."); }
    finally { setWorkingId(null); }
  };

  const markAllRead = async () => {
    setWorkingId("all"); setError("");
    try {
      await apiRequest("/notifications/read-all", { method: "PUT" });
      setNotifications((previous) => previous.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
      window.dispatchEvent(new Event("ethio-notifications-updated"));
    } catch (actionError) { setError(actionError.message || "Unable to mark notifications as read."); }
    finally { setWorkingId(null); }
  };

  const removeNotification = async (id) => {
    const removed = notifications.find((item) => item.id === id);
    setWorkingId(id); setError("");
    try {
      await apiRequest(`/notifications/${id}`, { method: "DELETE" });
      setNotifications((previous) => previous.filter((item) => item.id !== id));
      setTotal((count) => Math.max(0, count - 1));
      if (removed && !removed.isRead) setUnreadCount((count) => Math.max(0, count - 1));
      window.dispatchEvent(new Event("ethio-notifications-updated"));
    } catch (actionError) { setError(actionError.message || "Unable to delete this notification."); }
    finally { setWorkingId(null); }
  };

  const navigateToNotification = async (notification) => {
    if (!notification.isRead) await markOneRead(notification.id);
    if (!onNavigate) return;
    if (notification.relatedType === "CONVERSATION" || notification.type === "NEW_MESSAGE") onNavigate("Messages");
    else if (notification.relatedType === "CONTRACT" || notification.relatedType === "SUBMISSION" || notification.type.includes("CONTRACT") || notification.type.includes("WORK") || notification.type.includes("MILESTONE")) onNavigate("My Contracts");
    else if (notification.relatedType === "PAYMENT" || notification.type.includes("PAYMENT")) onNavigate(role === "CLIENT" ? "Payments & Transactions" : "Earnings & Payments");
    else if (notification.relatedType === "PROPOSAL" || notification.type.includes("PROPOSAL")) onNavigate(role === "CLIENT" ? "Proposals" : "My Proposals");
  };

  return <main className="ethio-notifications">
    <header className="ethio-notifications-header"><div><h1>Notifications</h1></div><div className="ethio-notifications-header-icon"><Bell size={25} />{unreadCount > 0 && <span>{unreadCount > 99 ? "99+" : unreadCount}</span>}</div></header>
    <section className="ethio-notifications-stats"><article className="ethio-notification-stat-card"><div className="ethio-notification-stat-icon"><Bell size={20} /></div><div><span>Total notifications</span><strong>{total}</strong></div></article><article className="ethio-notification-stat-card"><div className="ethio-notification-stat-icon unread"><Clock3 size={20} /></div><div><span>Unread notifications</span><strong>{unreadCount}</strong></div></article></section>
    <section className="ethio-notifications-panel"><div className="ethio-notifications-toolbar"><div className="ethio-notifications-toolbar-title"><h2>Recent activity</h2><span>{filtered.length} shown</span></div><div className="ethio-notifications-actions"><button type="button" className="ethio-notification-text-btn" onClick={markAllRead} disabled={unreadCount === 0 || workingId !== null}>{workingId === "all" ? <Loader2 size={16} className="spin" /> : <CheckCheck size={16} />}Mark all as read</button><button type="button" className="ethio-notification-text-btn" onClick={() => loadNotifications()} disabled={loading} aria-label="Refresh notifications"><RefreshCw size={16} className={loading ? "spin" : ""} /></button></div></div>
      {error && <p className="ethio-notifications-error" role="alert">{error}</p>}
      <div className="ethio-notifications-filters"><div className="ethio-notifications-filter-label"><Filter size={16} />Filter:</div>{filters.map((filter) => <button type="button" key={filter} className={`ethio-notification-filter ${activeFilter === filter ? "active" : ""}`} onClick={() => setActiveFilter(filter)}>{filter}{filter === "Unread" && unreadCount > 0 && <span>{unreadCount}</span>}</button>)}</div>
      <div className="ethio-notifications-list">{loading && !notifications.length ? <div className="ethio-notifications-empty"><Loader2 className="spin" size={28} /><h3>Loading notifications</h3><p>Checking for your latest updates.</p></div> : groups.length ? groups.map((group) => <div className="ethio-notification-group" key={group.date}><h3>{group.date}</h3>{group.items.map((notification) => { const Icon = iconFor(notification.type); return <article className={`ethio-notification-item ${!notification.isRead ? "unread" : ""}`} key={notification.id} onClick={() => navigateToNotification(notification)} onKeyDown={(event) => { if (event.key === "Enter") navigateToNotification(notification); }} role="button" tabIndex={0}><div className={`ethio-notification-icon ${notification.type.toLowerCase()}`}><Icon size={19} /></div><div className="ethio-notification-content"><div className="ethio-notification-title-row"><h4>{notification.title}</h4>{!notification.isRead && <span className="ethio-notification-unread-dot" />}</div><p>{notification.message}</p><span className="ethio-notification-time"><Clock3 size={13} />{timeLabel(notification.createdAt)}</span></div><div className="ethio-notification-item-actions" onClick={(event) => event.stopPropagation()}>{!notification.isRead && <button type="button" title="Mark as read" aria-label="Mark as read" disabled={workingId === notification.id} onClick={() => markOneRead(notification.id)}><Check size={17} /></button>}<button type="button" className="delete" title="Delete notification" aria-label="Delete notification" disabled={workingId === notification.id} onClick={() => removeNotification(notification.id)}><Trash2 size={17} /></button></div></article>; })}</div>) : <div className="ethio-notifications-empty"><div><BellOff size={30} /></div><h3>No notifications found</h3><p>{notifications.length === 0 ? "You don't have any notifications right now." : `You don't have any ${activeFilter.toLowerCase()} notifications.`}</p>{activeFilter !== "All" && notifications.length > 0 && <button type="button" onClick={() => setActiveFilter("All")}>View all notifications</button>}</div>}</div>
      {page < totalPages && <button type="button" className="ethio-notifications-load-more" onClick={() => loadNotifications(page + 1, true)} disabled={loading}>{loading ? <Loader2 className="spin" size={16} /> : null}Load more</button>}
    </section>
  </main>;
}
