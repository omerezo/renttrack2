import { Layout } from "@/components/Layout";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Users, User, Shield } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Redirect } from "wouter";

type UserRole = "collector" | "viewer" | "owner" | "admin";

interface UserData {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  role: UserRole | null;
  createdAt: string | null;
}

export default function UserManagement() {
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: users, isLoading } = useQuery<UserData[]>({
    queryKey: ["/api/auth/users"],
    queryFn: async () => {
      const res = await fetch("/api/auth/users", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch users");
      return res.json();
    }
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: UserRole }) => {
      const res = await apiRequest("PUT", `/api/auth/users/${userId}/role`, { role });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: t("success"), description: t("role_updated") });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/users"] });
    },
    onError: () => {
      toast({ title: t("error"), description: "Failed to update role", variant: "destructive" });
    }
  });

  const roleLabels: Record<UserRole, string> = {
    collector: t("role_collector"),
    viewer: t("role_viewer"),
    owner: t("role_owner"),
    admin: t("role_admin")
  };

  const roleBadgeColors: Record<UserRole, string> = {
    collector: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
    viewer: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400",
    owner: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
    admin: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400"
  };

  if ((currentUser?.role as UserRole) !== "admin") {
    return <Redirect to="/" />;
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground flex items-center gap-3">
              <Users className="h-8 w-8 text-primary" />
              {t("user_management")}
            </h1>
            <p className="text-muted-foreground mt-1">{t("manage_users_desc")}</p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              {t("users_list")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("tenant")}</TableHead>
                  <TableHead className="text-center">{t("status")}</TableHead>
                  <TableHead className="text-center">{t("change_role")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-8">{t("loading")}</TableCell>
                  </TableRow>
                ) : users?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">{t("no_records")}</TableCell>
                  </TableRow>
                ) : (
                  users?.map((user) => (
                    <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10 border border-border">
                            <AvatarImage src={user.profileImageUrl || undefined} />
                            <AvatarFallback className="bg-primary/10 text-primary">
                              <User size={16} />
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{user.firstName} {user.lastName}</p>
                            <p className="text-sm text-muted-foreground">{user.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge className={roleBadgeColors[(user.role as UserRole) || "viewer"]}>
                          {roleLabels[(user.role as UserRole) || "viewer"]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <Select 
                          value={user.role || "viewer"}
                          onValueChange={(value) => updateRoleMutation.mutate({ userId: user.id, role: value as UserRole })}
                          disabled={user.id === currentUser?.id}
                        >
                          <SelectTrigger className="w-[140px]" data-testid={`select-role-${user.id}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="collector">{t("role_collector")}</SelectItem>
                            <SelectItem value="viewer">{t("role_viewer")}</SelectItem>
                            <SelectItem value="owner">{t("role_owner")}</SelectItem>
                            <SelectItem value="admin">{t("role_admin")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="bg-muted/30">
          <CardContent className="pt-6">
            <h3 className="font-semibold mb-4">{t("role_collector")} - {t("role_viewer")} - {t("role_owner")} - {t("role_admin")}</h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div className="p-4 bg-card rounded-lg border border-border" data-testid="card-role-collector">
                <Badge className={roleBadgeColors.collector + " mb-2"}>{t("role_collector")}</Badge>
                <p className="text-muted-foreground">{t("role_collector_desc")}</p>
              </div>
              <div className="p-4 bg-card rounded-lg border border-border" data-testid="card-role-viewer">
                <Badge className={roleBadgeColors.viewer + " mb-2"}>{t("role_viewer")}</Badge>
                <p className="text-muted-foreground">{t("role_viewer_desc")}</p>
              </div>
              <div className="p-4 bg-card rounded-lg border border-border" data-testid="card-role-owner">
                <Badge className={roleBadgeColors.owner + " mb-2"}>{t("role_owner")}</Badge>
                <p className="text-muted-foreground">{t("role_owner_desc")}</p>
              </div>
              <div className="p-4 bg-card rounded-lg border border-border" data-testid="card-role-admin">
                <Badge className={roleBadgeColors.admin + " mb-2"}>{t("role_admin")}</Badge>
                <p className="text-muted-foreground">{t("role_admin_desc")}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
