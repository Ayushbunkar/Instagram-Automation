"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Zap, ArrowRight, Sun, Moon } from "lucide-react";
import { useApp } from "./providers";

export function PublicNavbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useApp();

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-zinc-200 dark:border-zinc-800/80 bg-white/90 dark:bg-[#09090B]/90 backdrop-blur-sm px-4 sm:px-6">
      <div className="max-w-6xl w-full h-full mx-auto flex items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold text-base tracking-tight text-zinc-900 dark:text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-indigo-600 text-white">
            <Zap className="h-4 w-4" />
          </span>
          ReelPilot
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={toggleTheme}
            className="h-8 w-8 flex items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-zinc-400" />
            ) : (
              <Moon className="h-4 w-4 text-zinc-600" />
            )}
          </button>

          {pathname !== "/login" && (
            <Link
              href="/login"
              className="text-sm text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white px-3 py-1.5"
            >
              Sign in
            </Link>
          )}

          {pathname !== "/signup" && (
            <Link
              href="/signup"
              className="h-9 px-4 inline-flex items-center gap-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white"
            >
              Get Started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
