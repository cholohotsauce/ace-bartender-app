"use client";

import { createContext, useContext } from "react";
import type { Cocktail } from "@/lib/cocktails";
import { createSearch, type Match } from "@/lib/search";
import { specOf, type Spec } from "@/lib/spec";

/** Everything the screens need from the menu, worked out once per menu. */
export type Menu = {
  specs: Map<string, Spec>;
  spec: (name: string) => Spec;
  search: (query: string) => Match[];
  aToZ: string[];
};

export function buildMenu(cocktails: Cocktail[]): Menu {
  const specs = new Map<string, Spec>(cocktails.map((c) => [c.name, specOf(c)]));
  return {
    specs,
    spec: (name) => specs.get(name)!,
    search: createSearch(cocktails),
    aToZ: cocktails.map((c) => c.name).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })),
  };
}

export const MenuContext = createContext<Menu | null>(null);

export function useMenu(): Menu {
  const menu = useContext(MenuContext);
  if (!menu) throw new Error("useMenu needs a MenuContext provider");
  return menu;
}
