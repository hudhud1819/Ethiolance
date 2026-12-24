import NotificationsCenter from "../../components/Notifications/NotificationsCenter";

export default function ClientNotifications({ changePage }) {
  return <NotificationsCenter role="CLIENT" onNavigate={changePage} />;
}
