import { useState, type ReactNode } from "react";
import { MoneyVisibility } from "./moneyVisibility";

export function MoneyVisibilityProvider({ children }: { children: ReactNode }) {
  const [show, setShow] = useState(true);
  const toggle = () => setShow((s) => !s);

  return (
    <MoneyVisibility.Provider value={{ show, toggle }}>
      {children}
    </MoneyVisibility.Provider>
  );
}
