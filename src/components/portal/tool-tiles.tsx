import Link from "next/link";
import { GlideGroup } from "./glide-group";

export type ToolTile = { href: string; title: string; description: string };

export function ToolTiles({ tiles, label }: { tiles: ToolTile[]; label: string }) {
  if (tiles.length === 0) return null;
  return (
    <GlideGroup label={label} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {tiles.map((tile) => (
        <Link key={tile.href} href={tile.href} data-glide className="ui-tile group p-4">
          <span className="flex items-center justify-between gap-3 font-semibold text-brand-blue">
            {tile.title}
            <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 flex-none transition-transform duration-200 ease-out motion-safe:group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
          </span>
          <span className="mt-1 block text-sm text-zinc-600">{tile.description}</span>
        </Link>
      ))}
    </GlideGroup>
  );
}
