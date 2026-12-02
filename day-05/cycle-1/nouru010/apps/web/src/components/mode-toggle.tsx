import { Button } from "@my-better-t-app/ui/components/button";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

// Flips the `.dark` class on <html>. Every component reads the same token
// names, so nothing else has to change for dark mode.
export default function ModeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </Button>
  );
}
