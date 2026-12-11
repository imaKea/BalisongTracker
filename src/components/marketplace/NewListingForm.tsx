"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { compressImageToWebP } from "@/lib/images/compress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function NewListingForm({
  catalogOptions,
}: {
  catalogOptions: { id: string; name: string }[];
}) {
  const t = useTranslations("marketplace");
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [type, setType] = useState<"sell" | "buy" | "trade">("sell");
  const [balisongId, setBalisongId] = useState("");
  const [customItemName, setCustomItemName] = useState("");
  const [condition, setCondition] = useState<
    "new" | "like_new" | "used" | "for_parts"
  >("like_new");
  const [isClone, setIsClone] = useState(false);
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [shippingOption, setShippingOption] = useState<
    "local_only" | "domestic" | "international"
  >("domestic");
  const [contactMethod, setContactMethod] = useState<
    "discord" | "telegram" | "email" | "messenger"
  >("discord");
  const [contactValue, setContactValue] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [confirmRules, setConfirmRules] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("type", type);
      fd.append("balisongId", balisongId);
      fd.append("customItemName", customItemName);
      fd.append("condition", condition);
      fd.append("isClone", String(isClone));
      if (price && type !== "trade") fd.append("price", price);
      fd.append("currency", currency);
      fd.append("shippingOption", shippingOption);
      fd.append("contactMethod", contactMethod);
      fd.append("contactValue", contactValue);
      fd.append("description", description);
      fd.append("confirmRules", String(confirmRules));

      for (const file of files.slice(0, 5)) {
        const webp = await compressImageToWebP(file);
        fd.append("images", webp);
      }

      const res = await fetch("/api/marketplace", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();

      if (!res.ok) {
        console.error("[NewListingForm] publish failed", data);
        if (data.error === "accountTooNew") {
          setErrorMsg(t("form.delayError", { days: data.delayDays ?? 3 }));
        } else {
          setErrorMsg(data.error || data.message || "Failed to publish listing");
        }
      } else if (data.status === "pending") {
        setPendingNotice(true);
      } else {
        router.push(`/marketplace/${data.id}`);
      }
    } catch (err) {
      console.error("[NewListingForm] submit error", err);
      setErrorMsg("Failed to publish listing");
    } finally {
      setLoading(false);
    }
  }

  if (pendingNotice) {
    return (
      <Card>
        <CardContent className="p-8 pt-8 text-center space-y-4">
          <p className="font-medium text-warning">{t("form.pendingNotice")}</p>
          <Button onClick={() => router.push("/marketplace")}>
            {t("backToMarket")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("newListing")}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
              {errorMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("form.titleLabel")}</Label>
              <Input
                required
                minLength={4}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("form.typeLabel")}</Label>
              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value as "sell" | "buy" | "trade")
                }
          className="select-field"
              >
                <option value="sell">{t("types.sell")}</option>
                <option value="buy">{t("types.buy")}</option>
                <option value="trade">{t("types.trade")}</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("form.catalogLabel")}</Label>
              <select
                value={balisongId}
                onChange={(e) => setBalisongId(e.target.value)}
          className="select-field"
              >
                <option value="">—</option>
                {catalogOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {!balisongId && (
              <div className="space-y-1.5">
                <Label>{t("form.customLabel")}</Label>
                <Input
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>{t("form.conditionLabel")}</Label>
              <select
                value={condition}
                onChange={(e) =>
                  setCondition(
                    e.target.value as "new" | "like_new" | "used" | "for_parts"
                  )
                }
          className="select-field"
              >
                <option value="new">{t("conditions.new")}</option>
                <option value="like_new">{t("conditions.like_new")}</option>
                <option value="used">{t("conditions.used")}</option>
                <option value="for_parts">{t("conditions.for_parts")}</option>
              </select>
            </div>

            {type !== "trade" && (
              <>
                <div className="space-y-1.5">
                  <Label>{t("form.priceLabel")}</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("form.currencyLabel")}</Label>
                  <Input
                    maxLength={10}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox
              checked={isClone}
              onCheckedChange={(v) => setIsClone(v === true)}
            />
            <span className="font-medium text-danger">
              {t("form.isCloneLabel")}
            </span>
          </label>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>{t("form.shippingLabel")}</Label>
              <select
                value={shippingOption}
                onChange={(e) =>
                  setShippingOption(
                    e.target.value as
                      | "local_only"
                      | "domestic"
                      | "international"
                  )
                }
          className="select-field"
              >
                <option value="local_only">{t("shipping.local_only")}</option>
                <option value="domestic">{t("shipping.domestic")}</option>
                <option value="international">
                  {t("shipping.international")}
                </option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("form.contactMethodLabel")}</Label>
              <select
                value={contactMethod}
                onChange={(e) =>
                  setContactMethod(
                    e.target.value as
                      | "discord"
                      | "telegram"
                      | "email"
                      | "messenger"
                  )
                }
          className="select-field"
              >
                <option value="discord">Discord</option>
                <option value="telegram">Telegram</option>
                <option value="email">Email</option>
                <option value="messenger">Messenger</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("form.contactValueLabel")}</Label>
              <Input
                required
                value={contactValue}
                onChange={(e) => setContactValue(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{t("form.descriptionLabel")}</Label>
            <Textarea
              required
              minLength={10}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{t("form.imagesLabel")}</Label>
            <Input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) =>
                setFiles(Array.from(e.target.files ?? []).slice(0, 5))
              }
            />
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-outline bg-surface-raised p-3.5 text-sm">
            <Checkbox
              checked={confirmRules}
              onCheckedChange={(v) => setConfirmRules(v === true)}
              className="mt-0.5"
            />
            <span className="leading-relaxed">{t("form.confirmRules")}</span>
          </label>

          {errorMsg && <p className="text-sm text-danger">{errorMsg}</p>}
          <Button type="submit" size="lg" disabled={loading}>
            {loading ? t("form.submitting") : t("form.submit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
