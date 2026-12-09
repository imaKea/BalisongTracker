"use client";

import { useTheme } from "@/components/layout/ThemeProvider";
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const t = useTranslations("theme");

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={t("toggle")}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="group h-11 w-11 rounded-lg bg-surface-raised text-foreground hover:text-steel md:h-9 md:w-9"
    >
      <Sun className="hidden h-4 w-4 transition-transform duration-200 group-hover:rotate-45 dark:block" />
      <Moon className="block h-4 w-4 transition-transform duration-200 group-hover:-rotate-12 dark:hidden" />
    </Button>
  );
}
