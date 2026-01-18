import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  CalendarDays,
  Store,
  Wallet,
  PieChart,
  LogOut,
  FileText,
  User,
  Languages,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTranslation } from "react-i18next";
import { useEffect } from "react";

export function Sidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation();

  const menuItems = [
    { icon: LayoutDashboard, label: t("dashboard"), href: "/" },
    { icon: CalendarDays, label: t("monthly_reports"), href: "/monthly" },
    { icon: FileText, label: t("annual_reports"), href: "/annual" },
    { icon: FileText, label: t("payments"), href: "/payments" },
    { icon: Store, label: t("stores"), href: "/stores" },
    { icon: Wallet, label: t("expenses"), href: "/expenses" },
    { icon: PieChart, label: t("distribution"), href: "/distribution" },
  ];

  const toggleLanguage = () => {
    const nextLang = i18n.language === "en" ? "ar" : "en";
    i18n.changeLanguage(nextLang);
  };

  useEffect(() => {
    document.dir = i18n.language === "ar" ? "rtl" : "ltr";
  }, [i18n.language]);

  return (
    <div className={cn(
      "h-screen w-64 bg-card border-r border-border flex flex-col fixed top-0 z-10 shadow-sm print:hidden",
      i18n.language === "ar" ? "right-0 border-l" : "left-0 border-r"
    )}>
      <div className="p-6 border-b border-border/50">
        <h1 className="text-xl font-bold font-display bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent leading-tight">
          {t("app_title")}
        </h1>
        <p className="text-xs text-muted-foreground mt-1 font-medium tracking-wide uppercase">
          {t("management_console")}
        </p>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        {menuItems.map((item) => (
          <Link key={item.href} href={item.href}>
            <div
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer text-sm font-medium",
                location === item.href
                  ? "bg-primary/10 text-primary hover:bg-primary/15"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <item.icon size={18} />
              {item.label}
            </div>
          </Link>
        ))}
      </nav>

      <div className="p-4 border-t border-border/50 space-y-4">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-3 text-muted-foreground"
          onClick={toggleLanguage}
        >
          <Languages size={18} />
          {i18n.language === "en" ? "العربية" : "English"}
        </Button>

        <div className="bg-muted/20 p-4 rounded-xl">
          <div className="flex items-center gap-3 mb-4 px-2">
            <Avatar className="h-9 w-9 border border-border">
              <AvatarImage src={user?.profileImageUrl || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary">
                <User size={16} />
              </AvatarFallback>
            </Avatar>
            <div className="overflow-hidden">
              <p className="text-sm font-medium truncate text-foreground">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-xs text-muted-foreground truncate opacity-80">
                {user?.email}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive hover:border-destructive/30"
            onClick={() => logout()}
          >
            <LogOut size={16} />
            {t("sign_out")}
          </Button>
        </div>
      </div>
    </div>
  );
}
