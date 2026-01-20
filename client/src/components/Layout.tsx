import { ReactNode, useState, useEffect, useCallback } from "react";
import { Sidebar, MobileMenuButton } from "./Sidebar";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";

export function Layout({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [location] = useLocation();

  useEffect(() => {
    if (!isDesktop) {
      setSidebarOpen(false);
    }
  }, [location, isDesktop]);

  useEffect(() => {
    const checkScreenSize = () => {
      const desktop = window.innerWidth >= 1024;
      setIsDesktop(desktop);
      setSidebarOpen(desktop);
    };

    checkScreenSize();
    window.addEventListener("resize", checkScreenSize);
    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  return (
    <div className="flex min-h-screen bg-background" dir={isRtl ? "rtl" : "ltr"}>
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <MobileMenuButton onClick={() => setSidebarOpen(true)} />
      
      <main className={cn(
        "flex-1 p-4 sm:p-6 lg:p-8 overflow-auto print:p-0 print:m-0 min-h-screen",
        "pt-16 lg:pt-8",
        isRtl ? "lg:mr-64 print:mr-0" : "lg:ml-64 print:ml-0"
      )}>
        <div className="max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 print:max-w-none print:animate-none">
          {children}
        </div>
      </main>
    </div>
  );
}
