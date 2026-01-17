import { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

export function Layout({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";

  return (
    <div className="flex min-h-screen bg-background" dir={isRtl ? "rtl" : "ltr"}>
      <Sidebar />
      <main className={cn(
        "flex-1 p-8 overflow-auto print:p-0 print:m-0",
        isRtl ? "mr-64 print:mr-0" : "ml-64 print:ml-0"
      )}>
        <div className="max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 print:max-w-none print:animate-none">
          {children}
        </div>
      </main>
    </div>
  );
}
