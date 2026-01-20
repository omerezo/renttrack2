import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { useTheme, ThemeType } from "@/contexts/ThemeContext";
import { Check, Sun, Moon, Palette, Waves, SunDim } from "lucide-react";
import { cn } from "@/lib/utils";

const themes: { id: ThemeType; icon: typeof Sun; colors: { primary: string; secondary: string; accent: string } }[] = [
  { 
    id: "heritage", 
    icon: Palette,
    colors: { primary: "#1B4332", secondary: "#E8DCC4", accent: "#C9A227" }
  },
  { 
    id: "light", 
    icon: Sun,
    colors: { primary: "#0F766E", secondary: "#F0FDF4", accent: "#14B8A6" }
  },
  { 
    id: "dark", 
    icon: Moon,
    colors: { primary: "#1E293B", secondary: "#334155", accent: "#60A5FA" }
  },
  { 
    id: "ocean", 
    icon: Waves,
    colors: { primary: "#0C4A6E", secondary: "#E0F2FE", accent: "#0EA5E9" }
  },
  { 
    id: "sunset", 
    icon: SunDim,
    colors: { primary: "#7C2D12", secondary: "#FEF3C7", accent: "#F97316" }
  },
];

export default function Settings() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();

  return (
    <Layout>
      <div className="space-y-8 max-w-4xl">
        <div>
          <h1 className="text-3xl font-bold font-display text-foreground" data-testid="text-settings-title">
            {t("settings")}
          </h1>
          <p className="text-muted-foreground mt-2">{t("settings_description")}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5" />
              {t("theme_settings")}
            </CardTitle>
            <CardDescription>{t("theme_description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {themes.map((themeOption) => {
                const Icon = themeOption.icon;
                const isActive = theme === themeOption.id;
                
                return (
                  <Button
                    key={themeOption.id}
                    variant="outline"
                    className={cn(
                      "h-auto p-4 flex flex-col items-center gap-3 relative transition-all",
                      isActive && "ring-2 ring-primary ring-offset-2"
                    )}
                    onClick={() => setTheme(themeOption.id)}
                    data-testid={`button-theme-${themeOption.id}`}
                  >
                    {isActive && (
                      <div className="absolute top-2 right-2">
                        <Check className="h-4 w-4 text-primary" />
                      </div>
                    )}
                    <div 
                      className="w-full h-20 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: themeOption.colors.primary }}
                    >
                      <Icon className="h-8 w-8" style={{ color: themeOption.colors.secondary }} />
                    </div>
                    <div className="flex gap-2 w-full">
                      <div 
                        className="h-3 flex-1 rounded"
                        style={{ backgroundColor: themeOption.colors.primary }}
                      />
                      <div 
                        className="h-3 flex-1 rounded"
                        style={{ backgroundColor: themeOption.colors.secondary }}
                      />
                      <div 
                        className="h-3 flex-1 rounded"
                        style={{ backgroundColor: themeOption.colors.accent }}
                      />
                    </div>
                    <span className="font-medium text-foreground">
                      {t(`theme_${themeOption.id}`)}
                    </span>
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
