import { Link } from "@tanstack/react-router";

import ModeToggle from "./mode-toggle";
import UserMenu from "./user-menu";

export default function Header() {
  const links = [
    { to: "/", label: "Home" },
    { to: "/dashboard", label: "Dashboard" },
  ] as const;

  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-4 px-4 py-5">
        <Link to="/" className="font-heading text-lg font-bold">
          Bayt Al Qahwa
        </Link>
        <div className="flex items-center gap-5">
          <nav aria-label="Main" className="flex gap-5">
            {links.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="font-medium text-muted-foreground transition-colors hover:text-primary data-[status=active]:text-foreground"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <ModeToggle />
            <UserMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
