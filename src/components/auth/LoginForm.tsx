"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Lock, UserPlus } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

type Mode = "login" | "register";

export function LoginForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();

  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setPassword("");
    setConfirmPassword("");
    setErrorKey(null);
    setResetMsg(null);
  }

  async function handleForgotPassword() {
    setErrorKey(null);
    setResetMsg(null);
    if (!email) { setErrorKey("invalidCredentials"); return; }
    const supabase = createBrowserSupabaseClient();
    const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/${window.location.pathname.split('/')[1] || 'en'}/reset-password` : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email.toLowerCase().trim(), { redirectTo });
    if (error) { setErrorKey(error.message || "generic"); return; }
    setResetMsg(locale === "vi" ? "Đã gửi email đặt lại mật khẩu. Kiểm tra hộp thư." : "Password reset email sent. Check your inbox.");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorKey(null);

    if (mode === "register") {
      if (password.length < 8) {
        setErrorKey("passwordTooShort");
        return;
      }
      if (password !== confirmPassword) {
        setErrorKey("passwordMismatch");
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorKey(data.error || "generic");
        return;
      }

      router.refresh();
      router.push(data.needsOnboarding ? "/onboarding" : "/");
    } catch {
      setErrorKey("generic");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2 text-center">
        <CardTitle className="text-2xl">{t("title")}</CardTitle>
        <CardDescription>{t("subtitle")}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {errorKey && (
          <div
            role="alert"
            className="rounded-lg border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
          >
            {errorKey.includes(" ") ? errorKey : t(`errors.${errorKey}` as Parameters<typeof t>[0])}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="segmented grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`min-h-9 cursor-pointer rounded-full px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                mode === "login"
                  ? "bg-primary text-on-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("signInTab")}
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`min-h-9 cursor-pointer rounded-full px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                mode === "register"
                  ? "bg-primary text-on-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("signUpTab")}
            </button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="auth-email">{t("emailLabel")}</Label>
            <Input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              placeholder={t("emailPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="auth-password">{t("passwordLabel")}</Label>
              {mode === "login" && (
                <button type="button" onClick={handleForgotPassword} className="text-xs text-primary hover:underline">
                  {t("forgotPassword")}
                </button>
              )}
            </div>
            <Input
              id="auth-password"
              type="password"
              required
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              placeholder={t("passwordPlaceholder")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {resetMsg && (
            <div role="status" className="rounded-lg border border-primary/30 bg-primary/5 px-3.5 py-2.5 text-sm text-foreground">
              {resetMsg}
            </div>
          )}

          {mode === "register" && (
            <div className="space-y-2">
              <Label htmlFor="auth-confirm-password">
                {t("confirmPasswordLabel")}
              </Label>
              <Input
                id="auth-confirm-password"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          )}

          <Button type="submit" className="w-full h-11" disabled={loading}>
            {mode === "login" ? (
              <Lock className="h-4 w-4" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {loading
              ? mode === "login"
                ? t("signingIn")
                : t("signingUp")
              : mode === "login"
                ? t("signInButton")
                : t("signUpButton")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
