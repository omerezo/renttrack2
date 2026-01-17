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
import { Plus, Pencil, Trash2, MapPin, Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertStoreSchema, type InsertStore, type Store } from "@shared/schema";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "react-i18next";

export default function Stores() {
  const { data: stores, isLoading } = useStores();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const { t } = useTranslation();

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">{t("stores")}</h1>
            <p className="text-muted-foreground mt-1">Manage your store portfolio and tenant details.</p>
          </div>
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

        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[80px]">{t("id")}</TableHead>
                  <TableHead>{t("store_name")}</TableHead>
                  <TableHead>{t("tenant")}</TableHead>
                  <TableHead>{t("location")}</TableHead>
                  <TableHead>{t("monthly_rent")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                  <TableHead className="text-right">{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stores?.map((store) => (
                  <TableRow key={store.id}>
                    <TableCell className="font-mono text-muted-foreground">#{store.id}</TableCell>
                    <TableCell className="font-semibold">{store.name}</TableCell>
                    <TableCell>{store.tenantName}</TableCell>
                    <TableCell className="text-muted-foreground flex items-center gap-1">
                      <MapPin size={14} /> {store.location}
                    </TableCell>
                    <TableCell>${Number(store.monthlyRent).toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge variant={store.isActive ? "default" : "secondary"}>
                        {store.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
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
              <DialogTitle>Edit Store</DialogTitle>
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
  const { mutate: create, isPending: creating } = useCreateStore();
  const { mutate: update, isPending: updating } = useUpdateStore();
  const { toast } = useToast();
  
  const form = useForm<InsertStore>({
    resolver: zodResolver(insertStoreSchema),
    defaultValues: initialData || {
      name: "",
      location: "",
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
          toast({ title: "Updated", description: "Store updated successfully" });
          onSuccess();
        }
      });
    } else {
      create(payload, {
        onSuccess: () => {
          toast({ title: "Created", description: "Store created successfully" });
          onSuccess();
        }
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Store Name</FormLabel>
              <FormControl><Input {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="tenantName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tenant Name</FormLabel>
              <FormControl><Input {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Location</FormLabel>
                <FormControl><Input {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="monthlyRent"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Rent Amount</FormLabel>
                <FormControl><Input type="number" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <Button type="submit" className="w-full" disabled={creating || updating}>
          {(creating || updating) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {initialData ? "Update Store" : "Create Store"}
        </Button>
      </form>
    </Form>
  );
}

function DeleteStoreButton({ id }: { id: number }) {
  const { mutate, isPending } = useDeleteStore();
  const { toast } = useToast();

  return (
    <Button 
      variant="ghost" 
      size="icon" 
      className="text-destructive hover:bg-destructive/10"
      disabled={isPending}
      onClick={() => {
        if (confirm("Are you sure? This cannot be undone.")) {
          mutate(id, {
            onSuccess: () => toast({ title: "Deleted", description: "Store deleted" })
          });
        }
      }}
    >
      <Trash2 size={16} />
    </Button>
  );
}
