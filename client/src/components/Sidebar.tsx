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
  Users,
  Settings,
  Menu,
  X,
  BookOpen,
  Landmark,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import waqfLogo from "@assets/Logo_Elobied_Waqf2_1768848328353.png";

type UserRole = "collector" | "viewer" | "owner" | "admin";

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ isOpen = true, onClose }: SidebarProps) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation();

  const userRole = (user?.role as UserRole) || "viewer";

  const allMenuItems = [
    { icon: LayoutDashboard, label: t("dashboard"), href: "/home", roles: ["viewer", "owner", "admin"] },
    { icon: CalendarDays, label: t("monthly_reports"), href: "/monthly", roles: ["viewer", "owner", "admin"] },
    { icon: FileText, label: t("annual_reports"), href: "/annual", roles: ["viewer", "owner", "admin"] },
    { icon: FileText, label: t("payments"), href: "/payments", roles: ["collector", "viewer", "owner", "admin"] },
    { icon: Store, label: t("stores"), href: "/stores", roles: ["owner", "admin"] },
    { icon: Wallet, label: t("wallets"), href: "/expenses", roles: ["owner", "admin"] },
    { icon: BookOpen, label: t("ledger"), href: "/ledger", roles: ["viewer", "owner", "admin"] },
    { icon: PieChart, label: t("distribution"), href: "/distribution", roles: ["owner", "admin"] },
    { icon: Landmark, label: t("bank_accounts"), href: "/bank-accounts", roles: ["owner", "admin"] },
    { icon: Users, label: t("user_management"), href: "/users", roles: ["admin"] },
    { icon: Settings, label: t("settings"), href: "/settings", roles: ["collector", "viewer", "owner", "admin"] },
  ];

  const menuItems = useMemo(() => {
    return allMenuItems.filter(item => item.roles.includes(userRole));
  }, [userRole, t]);

  const roleLabels: Record<UserRole, string> = {
    collector: t("role_collector"),
    viewer: t("role_viewer"),
    owner: t("role_owner"),
    admin: t("role_admin")
  };

  const toggleLanguage = () => {
    const nextLang = i18n.language === "en" ? "ar" : "en";
    i18n.changeLanguage(nextLang);
  };

  useEffect(() => {
    document.dir = i18n.language === "ar" ? "rtl" : "ltr";
  }, [i18n.language]);

  const handleNavClick = () => {
    if (onClose) {
      onClose();
    }
  };

  return (
    <>
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
          data-testid="sidebar-overlay"
        />
      )}
      
      <div className={cn(
        "h-screen w-64 bg-sidebar text-sidebar-foreground border-sidebar-border flex flex-col fixed top-0 z-50 shadow-lg print:hidden transition-transform duration-300 ease-in-out",
        i18n.language === "ar" ? "right-0 border-l" : "left-0 border-r",
        !isOpen && (i18n.language === "ar" ? "translate-x-full" : "-translate-x-full"),
        isOpen && "translate-x-0"
      )}>
        <div className="p-4 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <img 
              src={waqfLogo} 
              alt="Waqf Logo" 
              className="h-12 w-12 object-contain rounded-md bg-white/90 p-1"
              data-testid="img-sidebar-logo"
            />
            <div className="flex-1 min-w-0">
              <h1 className="text-base font-bold font-display text-sidebar-foreground leading-tight">
                {t("app_title")}
              </h1>
              <p className="text-xs text-sidebar-foreground/70 mt-0.5 font-medium">
                {t("management_console")}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden flex-shrink-0 text-sidebar-foreground"
              onClick={onClose}
              data-testid="button-close-sidebar"
            >
              <X size={20} />
            </Button>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {menuItems.map((item) => (
            <Link key={item.href} href={item.href}>
              <div
                onClick={handleNavClick}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer text-sm font-medium",
                  location === item.href
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )}
              >
                <item.icon size={18} />
                {item.label}
              </div>
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-sidebar-border space-y-4 flex-shrink-0">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-3 text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
            onClick={toggleLanguage}
          >
            <Languages size={18} />
            {i18n.language === "en" ? "العربية" : "English"}
          </Button>

          <div className="bg-sidebar-accent/30 p-4 rounded-xl">
            <div className="flex items-center gap-3 mb-3 px-2">
              <Avatar className="h-9 w-9 border border-sidebar-border">
                <AvatarImage src={user?.profileImageUrl || undefined} />
                <AvatarFallback className="bg-sidebar-primary/20 text-sidebar-primary">
                  <User size={16} />
                </AvatarFallback>
              </Avatar>
              <div className="overflow-hidden">
                <p className="text-sm font-medium truncate text-sidebar-foreground">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-xs text-sidebar-foreground/70 truncate">
                  {user?.email}
                </p>
              </div>
            </div>
            <div className="px-2 mb-3">
              <Badge className="text-xs bg-sidebar-primary text-sidebar-primary-foreground">
                {roleLabels[userRole]}
              </Badge>
            </div>
            <Button
              variant="outline"
              className="w-full justify-start gap-2 text-sidebar-foreground/80 border-sidebar-border hover:text-red-300 hover:border-red-400/50 hover:bg-red-500/10"
              onClick={() => logout()}
            >
              <LogOut size={16} />
              {t("sign_out")}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  const { i18n } = useTranslation();
  
  return (
    <Button
      variant="ghost"
      size="icon"
      className="lg:hidden fixed top-4 z-30 bg-sidebar text-sidebar-foreground shadow-md"
      style={{
        [i18n.language === "ar" ? "right" : "left"]: "1rem"
      }}
      onClick={onClick}
      data-testid="button-open-sidebar"
    >
      <Menu size={24} />
    </Button>
  );
}
