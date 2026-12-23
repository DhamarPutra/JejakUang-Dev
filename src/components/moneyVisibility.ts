import { createContext, useContext } from "react";

type MoneyVisibilityCtx = { show: boolean; toggle: () => void };
export const MoneyVisibility = createContext<MoneyVisibilityCtx | null>(null);

export function useMoneyVisibility() {
  const context = useContext(MoneyVisibility);
  if (!context) throw new Error("useMoneyVisibility must be used inside Provider");
  return context;
}
