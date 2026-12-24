import { useEffect, useState } from "react";
import { apiRequest } from "../../services/api";

export default function NotificationBadge({ className }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await apiRequest("/notifications?page=1&limit=1");
        if (active) setCount(Number(data.unreadCount) || 0);
      } catch {
        if (active) setCount(0);
      }
    };
    load();
    const timer = window.setInterval(load, 60000);
    window.addEventListener("ethio-notifications-updated", load);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("ethio-notifications-updated", load);
    };
  }, []);

  if (!count) return null;
  return <span className={className} aria-label={`${count} unread notifications`}>{count > 99 ? "99+" : count}</span>;
}
