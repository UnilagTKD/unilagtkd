const PATHS: Record<string, string> = {
  home: "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z",
  attendance: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4M9 15l2 2 4-4",
  notifications: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 21h4",
  payments: "M3 7h18v11H3zM3 11h18M7 15h3",
  "membership-form": "M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5",
  resources: "M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z",
  "bug-report": "M8 9h8v6a4 4 0 0 1-8 0zM9 9a3 3 0 0 1 6 0M4 12h4M16 12h4M5 6l3 3M19 6l-3 3M5 19l3-3M19 19l-3-3",
  grading: "M3 9h18v4H3zM10 8h4v6h-4zM10.5 14L8 21M13.5 14l2.5 7",
  leave: "M12 21a9 9 0 1 1 9-9M12 7v5l3 2M16 19h6M19 16l3 3-3 3",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  messages: "M4 5h16v11H9l-5 4z",
  exco: "M12 3l8 3v6c0 4.5-3.4 7.7-8 9-4.6-1.3-8-4.5-8-9V6zM9 12l2 2 4-4",
  more: "M5 7h14M5 12h14M5 17h14",
};

export function NavIcon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`flex-none ${className}`} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name] ?? PATHS.home} />
    </svg>
  );
}

export function iconFor(href: string): string {
  const segment = href.split("/")[2] ?? "home";
  return segment in PATHS ? segment : "home";
}
