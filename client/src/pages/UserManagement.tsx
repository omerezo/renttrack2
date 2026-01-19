import { Layout } from "@/components/Layout";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Users, User, Shield, Plus, Trash2, Key, Loader2, AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Redirect } from "wouter";
import { useState } from "react";

type UserRole = "collector" | "viewer" | "owner" | "admin";

interface UserData {
  id: string;
  username: string;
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

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isClearDataOpen, setIsClearDataOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newConfirmPassword, setNewConfirmPassword] = useState("");
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("viewer");
  const [changePassword, setChangePassword] = useState("");

  const { data: users, isLoading } = useQuery<UserData[]>({
    queryKey: ["/api/auth/users"],
    queryFn: async () => {
      const res = await fetch("/api/auth/users", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch users");
      return res.json();
    }
  });

  const createUserMutation = useMutation({
    mutationFn: async (data: { username: string; password: string; firstName?: string; lastName?: string; role: UserRole }) => {
      const res = await apiRequest("POST", "/api/auth/users", data);
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.message || "Failed to create user");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: t("success"), description: t("user_created") });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/users"] });
      resetCreateForm();
      setIsCreateOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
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

  const updatePasswordMutation = useMutation({
    mutationFn: async ({ userId, password }: { userId: string; password: string }) => {
      const res = await apiRequest("PUT", `/api/auth/users/${userId}/password`, { password });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: t("success"), description: t("password_changed") });
      setIsPasswordOpen(false);
      setChangePassword("");
      setSelectedUser(null);
    },
    onError: () => {
      toast({ title: t("error"), description: "Failed to update password", variant: "destructive" });
    }
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      await apiRequest("DELETE", `/api/auth/users/${userId}`);
    },
    onSuccess: () => {
      toast({ title: t("success"), description: t("user_deleted") });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/users"] });
      setIsDeleteOpen(false);
      setSelectedUser(null);
    },
    onError: () => {
      toast({ title: t("error"), description: "Failed to delete user", variant: "destructive" });
    }
  });

  const clearDataMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", "/api/admin/clear-data");
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.message || "Failed to clear data");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: t("success"), description: t("data_cleared") || "All data has been cleared successfully" });
      queryClient.invalidateQueries();
      setIsClearDataOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    }
  });

  const resetCreateForm = () => {
    setNewUsername("");
    setNewPassword("");
    setNewConfirmPassword("");
    setNewFirstName("");
    setNewLastName("");
    setNewRole("viewer");
  };

  const handleCreateUser = () => {
    if (!newUsername || !newPassword) {
      toast({ title: t("error"), description: t("username_password_required"), variant: "destructive" });
      return;
    }
    if (newPassword !== newConfirmPassword) {
      toast({ title: t("error"), description: t("passwords_dont_match"), variant: "destructive" });
      return;
    }
    createUserMutation.mutate({
      username: newUsername,
      password: newPassword,
      firstName: newFirstName || undefined,
      lastName: newLastName || undefined,
      role: newRole
    });
  };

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
        <div className="flex justify-between items-center flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground flex items-center gap-3">
              <Users className="h-8 w-8 text-primary" />
              {t("user_management")}
            </h1>
            <p className="text-muted-foreground mt-1">{t("manage_users_desc")}</p>
          </div>
          <div className="flex gap-2">
            <Dialog open={isClearDataOpen} onOpenChange={setIsClearDataOpen}>
              <DialogTrigger asChild>
                <Button variant="destructive" data-testid="button-clear-data">
                  <Trash2 className="h-4 w-4 mr-2" />
                  {t("clear_all_data") || "Clear All Data"}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="h-5 w-5" />
                    {t("clear_all_data") || "Clear All Data"}
                  </DialogTitle>
                </DialogHeader>
                <div className="py-4">
                  <p className="text-muted-foreground">
                    {t("clear_data_warning") || "This will permanently delete all stores, payments, expenses, distributions, and shareholders. User accounts will be preserved. This action cannot be undone."}
                  </p>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">{t("cancel")}</Button>
                  </DialogClose>
                  <Button 
                    variant="destructive" 
                    onClick={() => clearDataMutation.mutate()}
                    disabled={clearDataMutation.isPending}
                    data-testid="button-confirm-clear-data"
                  >
                    {clearDataMutation.isPending ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t("clearing") || "Clearing..."}</>
                    ) : (
                      <>{t("clear_data_confirm") || "Yes, Clear All Data"}</>
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-create-user">
                  <Plus className="h-4 w-4 mr-2" />
                  {t("create_user")}
                </Button>
              </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("new_user")}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="new-username">{t("username")}</Label>
                  <Input
                    id="new-username"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder={t("enter_username")}
                    data-testid="input-new-username"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="new-firstname">{t("first_name") || "First Name"}</Label>
                    <Input
                      id="new-firstname"
                      value={newFirstName}
                      onChange={(e) => setNewFirstName(e.target.value)}
                      data-testid="input-new-firstname"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-lastname">{t("last_name") || "Last Name"}</Label>
                    <Input
                      id="new-lastname"
                      value={newLastName}
                      onChange={(e) => setNewLastName(e.target.value)}
                      data-testid="input-new-lastname"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-password">{t("password")}</Label>
                  <Input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t("enter_password")}
                    data-testid="input-new-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-confirm-password">{t("confirm_password")}</Label>
                  <Input
                    id="new-confirm-password"
                    type="password"
                    value={newConfirmPassword}
                    onChange={(e) => setNewConfirmPassword(e.target.value)}
                    data-testid="input-confirm-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t("change_role")}</Label>
                  <Select value={newRole} onValueChange={(v) => setNewRole(v as UserRole)}>
                    <SelectTrigger data-testid="select-new-role">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="collector">{t("role_collector")}</SelectItem>
                      <SelectItem value="viewer">{t("role_viewer")}</SelectItem>
                      <SelectItem value="owner">{t("role_owner")}</SelectItem>
                      <SelectItem value="admin">{t("role_admin")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">{t("cancel")}</Button>
                </DialogClose>
                <Button onClick={handleCreateUser} disabled={createUserMutation.isPending} data-testid="button-submit-create-user">
                  {createUserMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("create_user")}
                </Button>
              </DialogFooter>
            </DialogContent>
            </Dialog>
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
                  <TableHead>{t("username")}</TableHead>
                  <TableHead className="text-center">{t("status")}</TableHead>
                  <TableHead className="text-center">{t("change_role")}</TableHead>
                  <TableHead className="text-center">{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8">{t("loading")}</TableCell>
                  </TableRow>
                ) : users?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">{t("no_records")}</TableCell>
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
                            <p className="font-medium">{user.firstName || user.username} {user.lastName || ""}</p>
                            <p className="text-sm text-muted-foreground">@{user.username}</p>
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
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => { setSelectedUser(user); setIsPasswordOpen(true); }}
                            data-testid={`button-change-password-${user.id}`}
                          >
                            <Key className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => { setSelectedUser(user); setIsDeleteOpen(true); }}
                            disabled={user.id === currentUser?.id}
                            data-testid={`button-delete-user-${user.id}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={isPasswordOpen} onOpenChange={setIsPasswordOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("new_password")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <p className="text-sm text-muted-foreground">
                {t("change_role")} {selectedUser?.username}
              </p>
              <div className="space-y-2">
                <Label htmlFor="change-password">{t("new_password")}</Label>
                <Input
                  id="change-password"
                  type="password"
                  value={changePassword}
                  onChange={(e) => setChangePassword(e.target.value)}
                  data-testid="input-change-password"
                />
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">{t("cancel")}</Button>
              </DialogClose>
              <Button
                onClick={() => selectedUser && updatePasswordMutation.mutate({ userId: selectedUser.id, password: changePassword })}
                disabled={updatePasswordMutation.isPending || !changePassword}
                data-testid="button-submit-password"
              >
                {updatePasswordMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("delete_user")}</DialogTitle>
            </DialogHeader>
            <p className="py-4">{t("confirm_delete_user")}</p>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">{t("cancel")}</Button>
              </DialogClose>
              <Button
                variant="destructive"
                onClick={() => selectedUser && deleteUserMutation.mutate(selectedUser.id)}
                disabled={deleteUserMutation.isPending}
                data-testid="button-confirm-delete"
              >
                {deleteUserMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("delete_user")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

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
