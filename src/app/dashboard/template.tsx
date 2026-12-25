/** Remounts on every dashboard navigation, which replays the arrival cascade. */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="ui-page">{children}</div>;
}
