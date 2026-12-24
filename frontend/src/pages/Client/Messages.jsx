import Messages from "../sections/Messages";

export default function ClientMessages({ changePage }) {
  return <Messages onNavigate={changePage} />;
}
