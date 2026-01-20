import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type ThemeType = "heritage" | "light" | "dark" | "ocean" | "sunset";

interface ThemeContextType {
  theme: ThemeType;
  setTheme: (theme: ThemeType) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeType>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("waqf-theme") as ThemeType;
      return stored || "heritage";
    }
    return "heritage";
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("heritage", "light", "dark", "ocean", "sunset");
    root.classList.add(theme);
    localStorage.setItem("waqf-theme", theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
