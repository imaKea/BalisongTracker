"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { X } from "lucide-react";

export function AdminSettingsClient({
  initialDelayDays,
  initialExpiryDays,
  initialRegEnabled,
  keywords,
}: {
  initialDelayDays: number;
  initialExpiryDays: number;
  initialRegEnabled: boolean;
  keywords: { id: string; keyword: string }[];
}) {
  const router = useRouter();
  const [delayDays, setDelayDays] = useState(initialDelayDays);
  const [expiryDays, setExpiryDays] = useState(initialExpiryDays);
  const [regEnabled, setRegEnabled] = useState(initialRegEnabled);
  const [newKw, setNewKw] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_settings",
          newAccountPostingDelayDays: Number(delayDays),
          listingExpiryDays: Number(expiryDays),
          registrationEnabled: regEnabled,
        }),
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function addKeyword(e: React.FormEvent) {
    e.preventDefault();
    if (!newKw.trim()) return;
    await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_keyword", keyword: newKw.trim() }),
    });
    setNewKw("");
    router.refresh();
  }

  async function deleteKeyword(id: string) {
    await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_keyword", id }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="display-section text-foreground">Site Settings &amp; Blocked Keywords</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">General Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>New-account posting delay (days)</Label>
                <Input
                  type="number"
                  min={0}
                  max={90}
                  value={delayDays}
                  onChange={(e) => setDelayDays(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Listing expiry (days)</Label>
                <Input
                  type="number"
                  min={1}
                  max={365}
                  value={expiryDays}
                  onChange={(e) => setExpiryDays(Number(e.target.value))}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox
                checked={regEnabled}
                onCheckedChange={(v) => setRegEnabled(v === true)}
              />
              <span>Allow new user registrations</span>
            </label>

            <Button type="submit" size="sm" disabled={saving}>
              Save Settings
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Blocked Keywords</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={addKeyword} className="flex gap-2 max-w-sm">
            <Input
              placeholder="Add blocked keyword..."
              value={newKw}
              onChange={(e) => setNewKw(e.target.value)}
            />
            <Button type="submit" size="sm">
              Add
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {keywords.map((kw) => (
              <Badge key={kw.id} variant="secondary" className="gap-1.5 pr-1">
                <span>{kw.keyword}</span>
                <button
                  type="button"
                  onClick={() => deleteKeyword(kw.id)}
                  className="cursor-pointer rounded hover:text-danger"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
