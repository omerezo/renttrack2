import { Layout } from "@/components/Layout";
import { useStores, useCreateStore, useUpdateStore, useDeleteStore } from "@/hooks/use-stores";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Plus, Pencil, Trash2, MapPin, Loader2, Power, PowerOff, Download } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertStoreSchema, type InsertStore, type Store } from "@shared/schema";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "react-i18next";
import { exportToCSV } from "@/lib/exportUtils";

export default function Stores() {
  const { data: stores, isLoading } = useStores();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const { t } = useTranslation();
  const { mutate: updateStore } = useUpdateStore();
  const { toast } = useToast();

  const toggleStatus = (store: Store) => {
    updateStore({
      id: store.id,
      isActive: !store.isActive
    }, {
      onSuccess: () => {
        toast({ 
          title: t("success"), 
          description: store.isActive ? t("store_deactivated") : t("store_activated") 
        });
      }
    });
  };

  const handleExportCSV = () => {
    if (!stores || stores.length === 0) {
      toast({ title: t("no_data_export"), variant: "destructive" });
      return;
    }
    
    const exportData = stores.map(s => ({
      storeId: s.storeId,
      name: s.name,
      tenantName: s.tenantName,
      monthlyRent: s.monthlyRent,
      location: s.location,
      status: s.isActive ? t("active") : t("inactive")
    }));

    const headers = [
      { key: 'storeId', label: t('store_id') },
      { key: 'name', label: t('store_name') },
      { key: 'tenantName', label: t('tenant_name') },
      { key: 'monthlyRent', label: t('monthly_rent') },
      { key: 'location', label: t('location') },
      { key: 'status', label: t('status') }
    ];

    exportToCSV(exportData, `stores_${new Date().toISOString().split('T')[0]}`, headers);
    toast({ title: t("export_success") });
  };

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">{t("stores")}</h1>
            <p className="text-muted-foreground mt-1">{t("store_management")}</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={handleExportCSV} data-testid="button-export-stores">
              <Download className="h-4 w-4 mr-2" />
              {t("export_csv")}
            </Button>
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button size="lg"><Plus className="mr-2 h-4 w-4" /> {t("add_store")}</Button>
              </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("add_store")}</DialogTitle>
              </DialogHeader>
              <StoreForm onSuccess={() => setIsCreateOpen(false)} />
            </DialogContent>
          </Dialog>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[80px] text-center">{t("store_id")}</TableHead>
                  <TableHead className="text-center">{t("store_name")}</TableHead>
                  <TableHead className="text-center">{t("tenant_name")}</TableHead>
                  <TableHead className="text-center">{t("monthly_rent")}</TableHead>
                  <TableHead className="text-center">{t("status")}</TableHead>
                  <TableHead className="text-center">{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stores?.map((store) => (
                  <TableRow key={store.id}>
                    <TableCell className="font-mono text-muted-foreground text-center">#{store.storeId}</TableCell>
                    <TableCell className="font-semibold text-center">{store.name}</TableCell>
                    <TableCell className="text-center">{store.tenantName}</TableCell>
                    <TableCell className="text-center">{Number(store.monthlyRent).toLocaleString()}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={store.isActive ? "default" : "secondary"}>
                        {store.isActive ? t("active") : t("inactive")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center space-x-2 rtl:space-x-reverse">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => toggleStatus(store)}
                        title={store.isActive ? t("deactivate") : t("activate")}
                      >
                        {store.isActive ? <PowerOff className="h-4 w-4 text-orange-500" /> : <Power className="h-4 w-4 text-emerald-500" />}
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setEditingStore(store)}>
                        <Pencil size={16} />
                      </Button>
                      <DeleteStoreButton id={store.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Edit Dialog */}
        <Dialog open={!!editingStore} onOpenChange={(open) => !open && setEditingStore(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("edit_store")}</DialogTitle>
            </DialogHeader>
            {editingStore && (
              <StoreForm 
                initialData={editingStore} 
                onSuccess={() => setEditingStore(null)} 
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}

function StoreForm({ initialData, onSuccess }: { initialData?: Store, onSuccess: () => void }) {
  const { t } = useTranslation();
  const { mutate: create, isPending: creating } = useCreateStore();
  const { mutate: update, isPending: updating } = useUpdateStore();
  const { toast } = useToast();
  
  const form = useForm<InsertStore>({
    resolver: zodResolver(insertStoreSchema),
    defaultValues: initialData ? {
      storeId: initialData.storeId,
      name: initialData.name,
      location: initialData.location,
      tenantName: initialData.tenantName,
      monthlyRent: initialData.monthlyRent,
      isActive: initialData.isActive,
    } : {
      storeId: "",
      name: "",
      location: "Default",
      tenantName: "",
      monthlyRent: "",
      isActive: true,
    },
  });

  const onSubmit = (data: InsertStore) => {
    const payload = { ...data, monthlyRent: data.monthlyRent.toString() };
    if (initialData) {
      update({ id: initialData.id, ...payload }, {
        onSuccess: () => {
          toast({ title: t("updated"), description: t("store_updated_desc") });
          onSuccess();
        },
        onError: (err) => {
          toast({ title: "Error", description: err.message, variant: "destructive" });
        }
      });
    } else {
      create(payload, {
        onSuccess: () => {
          toast({ title: t("created"), description: t("store_created_desc") });
          onSuccess();
        },
        onError: (err) => {
          toast({ title: "Error", description: err.message, variant: "destructive" });
        }
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="storeId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("store_id")}</FormLabel>
              <FormControl><Input placeholder="E01" {...field} value={field.value ?? ""} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("store_name")}</FormLabel>
              <FormControl><Input {...field} value={field.value ?? ""} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="tenantName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("tenant_name")}</FormLabel>
              <FormControl><Input {...field} value={field.value ?? ""} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="monthlyRent"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("monthly_rent")}</FormLabel>
              <FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" disabled={creating || updating}>
          {(creating || updating) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("save_store")}
        </Button>
      </form>
    </Form>
  );
}

function DeleteStoreButton({ id }: { id: number }) {
  const { mutate, isPending } = useDeleteStore();
  const { toast } = useToast();
  const { t } = useTranslation();

  return (
    <Button 
      variant="ghost" 
      size="icon" 
      className="text-destructive hover:bg-destructive/10"
      disabled={isPending}
      onClick={() => {
        if (confirm(t("confirm_delete_store"))) {
          mutate(id, {
            onSuccess: () => toast({ title: t("success"), description: t("store_deleted") })
          });
        }
      }}
    >
      <Trash2 size={16} />
    </Button>
  );
}
