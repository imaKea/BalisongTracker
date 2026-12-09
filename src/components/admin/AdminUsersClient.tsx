"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Pencil } from "lucide-react";
import { countryCodeToFlag } from "@/lib/utils";
import type { UserRole } from "@/types/database";

export interface AdminUserRow {
  id: string;
  display_name: string | null;
  country_code: string | null;
  role: UserRole;
  is_verified: boolean;
  is_suspended: boolean;
  is_banned: boolean;
  created_at: string;
}

export function AdminUsersClient({
  users,
  isAdmin,
  currentUserId,
}: {
  users: AdminUserRow[];
  isAdmin: boolean;
  currentUserId: string;
}) {
  const t = useTranslations("admin.users");
  const router = useRouter();
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editCountry, setEditCountry] = useState("");
  const [confirmState, setConfirmState] = useState<{
    userId: string;
    label: string;
    action: "ban" | "delete" | "set_role";
    role?: UserRole;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  async function runAction(
    userId: string,
    action: string,
    extra?: { role?: UserRole; reason?: string }
  ) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action, ...extra }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusy(false);
      setConfirmState(null);
    }
  }

  const filtered =
    roleFilter === "all" ? users : users.filter((u) => u.role === roleFilter);

  const columns: ColumnDef<AdminUserRow>[] = [
    {
      accessorKey: "display_name",
      header: "User",
      cell: ({ row }) => {
        const u = row.original;
        const flag = countryCodeToFlag(u.country_code);
        return (
          <div className="flex items-center gap-2">
            <span>{flag}</span>
            <span className="font-medium">
              {u.display_name || "(Pending onboarding)"}
            </span>
            {u.is_verified && <Badge>Verified</Badge>}
          </div>
        );
      },
    },
    {
      accessorKey: "role",
      header: t("role"),
      cell: ({ row }) => {
        const u = row.original;
        if (!isAdmin || u.id === currentUserId) {
          return <Badge variant="secondary">{u.role}</Badge>;
        }
        return (
          <select
            value={u.role}
            onChange={(e) =>
              setConfirmState({
                userId: u.id,
                label: u.display_name || u.id,
                action: "set_role",
                role: e.target.value as UserRole,
              })
            }
            className="select-field h-9 w-auto text-xs"
          >
            <option value="user">user</option>
            <option value="moderator">moderator</option>
            <option value="admin">admin</option>
          </select>
        );
      },
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => {
        const u = row.original;
        if (u.is_banned) return <Badge variant="danger">Banned</Badge>;
        if (u.is_suspended) return <Badge variant="warning">Suspended</Badge>;
        return <Badge variant="secondary">Active</Badge>;
      },
    },
    {
      accessorKey: "created_at",
      header: "Joined",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {new Date(row.original.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const u = row.original;
        const isSelf = u.id === currentUserId;
        return (
          <div className="flex flex-wrap gap-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setEditingUser(u);
                setEditName(u.display_name || "");
                setEditCountry(u.country_code || "VN");
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                runAction(u.id, u.is_verified ? "unverify" : "verify")
              }
            >
              {u.is_verified ? t("unverify") : t("verify")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || isSelf}
              onClick={() =>
                runAction(u.id, u.is_suspended ? "unsuspend" : "suspend_7d")
              }
            >
              {u.is_suspended ? t("unsuspend") : t("suspend")}
            </Button>
            {isAdmin && !isSelf && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant={u.is_banned ? "secondary" : "destructive"}
                  disabled={busy}
                  onClick={() =>
                    u.is_banned
                      ? runAction(u.id, "unban")
                      : setConfirmState({
                          userId: u.id,
                          label: u.display_name || u.id,
                          action: "ban",
                        })
                  }
                >
                  {u.is_banned ? t("unban") : t("ban")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() =>
                    setConfirmState({
                      userId: u.id,
                      label: u.display_name || u.id,
                      action: "delete",
                    })
                  }
                >
                  {t("deleteUser")}
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="display-section text-foreground">{t("title")}</h1>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="select-field h-10 w-auto"
        >
          <option value="all">All roles</option>
          <option value="user">user</option>
          <option value="moderator">moderator</option>
          <option value="admin">admin</option>
        </select>
      </div>

      {editingUser && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Edit User: {editingUser.display_name || editingUser.id}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await runAction(editingUser.id, "update_profile", {
                  displayName: editName,
                  countryCode: editCountry,
                } as never);
                setEditingUser(null);
              }}
              className="grid gap-3 sm:grid-cols-2"
            >
              <div className="space-y-1">
                <Label>Display Name</Label>
                <Input
                  required
                  minLength={3}
                  maxLength={24}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Country Code (2-letter)</Label>
                <Input
                  required
                  maxLength={2}
                  value={editCountry}
                  onChange={(e) => setEditCountry(e.target.value.toUpperCase())}
                />
              </div>
              <div className="sm:col-span-2 flex gap-2">
                <Button type="submit" size="sm" disabled={busy}>
                  Save
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEditingUser(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <DataTable columns={columns} data={filtered} />

      <ConfirmDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => !open && setConfirmState(null)}
        title={`Confirm ${confirmState?.action ?? ""}`}
        description={`Apply "${confirmState?.action}" to ${confirmState?.label}?`}
        destructive={confirmState?.action !== "set_role"}
        loading={busy}
        onConfirm={() => {
          if (!confirmState) return;
          return runAction(confirmState.userId, confirmState.action, {
            role: confirmState.role,
          });
        }}
      />
    </div>
  );
}
