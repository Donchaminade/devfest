"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RotateCw,
  ShieldCheck,
} from "lucide-react";
import { BirdMascot } from "@/components/BirdMascot";
import { API_URL } from "@/lib/admin-store";
import { DEFAULT_SUPER_ADMIN_USER, normalizeAdminUser, saveStoredAdminUser } from "@/lib/rbac";
import { showAlert } from "@/lib/swal";

type View = "login" | "otp" | "forgot-email" | "forgot-reset";
type BtnState = "idle" | "loading" | "success" | "error";

const TRUSTED_PREFIX = "gdg-admin-trusted-device:";
const RESEND_COOLDOWN = 60;

interface TrustedDevice {
  token: string;
  expiresAt: number;
}

function trustedKey(email: string) {
  return TRUSTED_PREFIX + email.trim().toLowerCase();
}

function readTrustedDevice(email: string): string | null {
  if (typeof window === "undefined" || !email.trim()) return null;
  try {
    const raw = localStorage.getItem(trustedKey(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TrustedDevice;
    if (!parsed?.token || (parsed.expiresAt && parsed.expiresAt < Date.now())) {
      localStorage.removeItem(trustedKey(email));
      return null;
    }
    return parsed.token;
  } catch {
    return null;
  }
}

function saveTrustedDevice(email: string, token: string, expiresAt?: string | null) {
  try {
    // expires_at vient de MySQL (« YYYY-MM-DD HH:MM:SS », heure du serveur) : on garde 14 jours côté navigateur par sécurité.
    let exp = Date.now() + 14 * 24 * 3600 * 1000;
    if (expiresAt) {
      const t = Date.parse(expiresAt.replace(" ", "T"));
      if (!Number.isNaN(t) && t > Date.now()) exp = Math.min(exp, t + 12 * 3600 * 1000);
    }
    localStorage.setItem(trustedKey(email), JSON.stringify({ token, expiresAt: exp } satisfies TrustedDevice));
  } catch {
    // stockage indisponible : la 2FA sera simplement redemandée
  }
}

function clearTrustedDevice(email: string) {
  try {
    localStorage.removeItem(trustedKey(email));
  } catch {
    // ignore
  }
}

async function postJson(path: string, body: Record<string, unknown>) {
  const res = await fetch(API_URL + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  return { res, json };
}

const inputClass =
  "w-full rounded-xl border border-[#DFE4ED] bg-[#F5F7FD] pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[#4285F4] focus:bg-white transition-colors";

const primaryBtn = (state: BtnState) =>
  "relative overflow-hidden w-full rounded-full py-3 text-sm font-semibold text-white transition-all cursor-pointer disabled:cursor-default " +
  (state === "loading" ? "btn-wave bg-[#4285F4] " : "") +
  (state === "success" ? "bg-[#34A853] " : "") +
  (state === "error" ? "bg-[#EA4335] " : "") +
  (state === "idle" ? "bg-[#4285F4] hover:bg-[#2B6EE0] " : "");

function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-[#FCE8E6] text-[#C5221F] px-3.5 py-2 text-xs font-semibold">
      {message}
    </p>
  );
}

function InfoBox({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="rounded-xl bg-[#E6F4EA] text-[#137333] px-3.5 py-2 text-xs font-semibold flex items-start gap-2">
      <CheckCircle2 className="h-4 w-4 shrink-0 mt-px" />
      <span>{message}</span>
    </p>
  );
}

/** Saisie d'un code à 6 chiffres : 6 cases, avance automatique, retour arrière, collage du code complet. */
function OtpInput({
  value,
  onChange,
  disabled,
  autoFocus,
  idPrefix,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  idPrefix: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const [slots, setSlots] = useState<string[]>(() =>
    Array.from({ length: 6 }, (_, i) => (value[i] && /\d/.test(value[i]) ? value[i] : ""))
  );

  useEffect(() => {
    if (value !== slots.join("")) {
      setSlots(Array.from({ length: 6 }, (_, i) => (value[i] && /\d/.test(value[i]) ? value[i] : "")));
    }
  }, [value, slots]);

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  const updateSlots = (nextSlots: string[]) => {
    setSlots(nextSlots);
    onChange(nextSlots.join(""));
  };

  const setAt = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (clean.length > 1) {
      // Collage ou saisie multiple dans une case.
      const nextSlots = slots.slice();
      for (let offset = 0; offset < clean.length && index + offset < 6; offset++) {
        nextSlots[index + offset] = clean[offset];
      }
      updateSlots(nextSlots);
      refs.current[Math.min(index + clean.length, 5)]?.focus();
      return;
    }
    const nextSlots = slots.slice();
    nextSlots[index] = clean;
    updateSlots(nextSlots);
    if (clean && index < 5) refs.current[index + 1]?.focus();
  };

  return (
    <div
      className="grid grid-cols-6 gap-2"
      onPaste={(e) => {
        const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
        if (text) {
          e.preventDefault();
          const nextSlots = Array.from({ length: 6 }, (_, i) => text[i] ?? "");
          updateSlots(nextSlots);
          refs.current[Math.min(text.length, 5)]?.focus();
        }
      }}
    >
      {slots.map((d, i) => (
        <input
          key={i}
          id={idPrefix + "-" + i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          maxLength={6}
          aria-label={"Chiffre " + (i + 1) + " du code"}
          disabled={disabled}
          value={d}
          onChange={(e) => setAt(i, e.target.value)}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              const nextSlots = slots.slice();
              if (nextSlots[i]) {
                nextSlots[i] = "";
                updateSlots(nextSlots);
              } else if (i > 0) {
                nextSlots[i - 1] = "";
                updateSlots(nextSlots);
                refs.current[i - 1]?.focus();
              }
            } else if (e.key === "ArrowLeft" && i > 0) {
              refs.current[i - 1]?.focus();
            } else if (e.key === "ArrowRight" && i < 5) {
              refs.current[i + 1]?.focus();
            }
          }}
          className="h-12 w-full min-w-0 rounded-xl border border-[#DFE4ED] bg-[#F5F7FD] text-center text-lg font-bold text-[#111827] outline-none focus:border-[#4285F4] focus:bg-white transition-colors disabled:opacity-60"
        />
      ))}
    </div>
  );
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  onFocusChange,
  placeholder = "••••••••••••",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  onFocusChange?: (focused: boolean) => void;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-[#161519]">
        {label}
      </label>
      <div className="relative">
        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5F6368]" />
        <input
          id={id}
          type={show ? "text" : "password"}
          required
          autoComplete={autoComplete}
          value={value}
          onFocus={() => onFocusChange?.(true)}
          onBlur={() => onFocusChange?.(false)}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={inputClass + " pr-10"}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5F6368] hover:text-[#111827] cursor-pointer"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [view, setView] = useState<View>("login");

  // Étape 1 : identifiants
  const [email, setEmail] = useState("admin@gdglome.org");
  const [password, setPassword] = useState("");
  const [hidingEyes, setHidingEyes] = useState(false);
  const [lookingEmail, setLookingEmail] = useState(false);
  const [btnState, setBtnState] = useState<BtnState>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  // Étape 2 : OTP de connexion
  const [challengeToken, setChallengeToken] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [trustDevice, setTrustDevice] = useState(false);
  const [otpState, setOtpState] = useState<BtnState>("idle");
  const [otpError, setOtpError] = useState("");
  const [otpInfo, setOtpInfo] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [resending, setResending] = useState(false);

  // Mot de passe oublié
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotCode, setForgotCode] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [forgotState, setForgotState] = useState<BtnState>("idle");
  const [forgotError, setForgotError] = useState("");
  const [forgotInfo, setForgotInfo] = useState("");
  const [forgotResendIn, setForgotResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (forgotResendIn <= 0) return;
    const t = setTimeout(() => setForgotResendIn((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [forgotResendIn]);

  const finishLogin = useCallback(
    (token: string, user: Record<string, unknown> | undefined, mode: "api" | "local") => {
      localStorage.setItem("gdg-admin-token", token);
      localStorage.setItem("gdg-admin-mode", mode);
      if (user) saveStoredAdminUser(normalizeAdminUser(user));
      setTimeout(() => router.push("/dashboard"), 450);
    },
    [router]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setBtnState("loading");

    try {
      if (API_URL) {
        const trusted = readTrustedDevice(email);
        const { res, json } = await postJson("/auth/login", {
          email,
          password,
          ...(trusted ? { trusted_device_token: trusted } : {}),
        });
        if (!res.ok || !json?.ok) {
          throw new Error(json?.error || "Identifiants invalides.");
        }
        if (json.data?.requires_2fa) {
          if (trusted && json.data?.trusted_device_invalid) clearTrustedDevice(email);
          setChallengeToken(String(json.data.challenge_token || ""));
          setMaskedEmail(String(json.data.email_masked || email));
          setOtpCode("");
          setTrustDevice(false);
          setOtpError("");
          setOtpInfo(
            json.data.email_sent === false
              ? ""
              : "Un code à 6 chiffres vient de vous être envoyé par e-mail."
          );
          if (json.data.email_sent === false) {
            setOtpError("L'e-mail n'a pas pu être envoyé. Essayez « Renvoyer un code » ou contactez l'Admin Principal.");
          }
          setResendIn(Number(json.data.resend_cooldown) || RESEND_COOLDOWN);
          setBtnState("idle");
          setView("otp");
          return;
        }
        if (trusted && !json.data?.token) throw new Error("Réponse inattendue du serveur.");
        setBtnState("success");
        finishLogin(json.data.token, json.data.user, "api");
        return;
      }
      await new Promise((r) => setTimeout(r, 550));
      if (!email.includes("@") || password.length < 4) {
        throw new Error("Utilisez admin@gdglome.org et un mot de passe (ex. gdglome2027).");
      }
      setBtnState("success");
      saveStoredAdminUser({ ...DEFAULT_SUPER_ADMIN_USER, email: email.trim().toLowerCase() });
      finishLogin("local-demo-session", undefined, "local");
    } catch (err) {
      setBtnState("error");
      setErrorMsg(err instanceof Error ? err.message : "Erreur de connexion.");
      setTimeout(() => setBtnState("idle"), 1800);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError("");
    if (otpCode.length !== 6) {
      setOtpError("Saisissez les 6 chiffres du code reçu par e-mail.");
      return;
    }
    setOtpState("loading");
    try {
      const { res, json } = await postJson("/auth/verify-2fa", {
        challenge_token: challengeToken,
        code: otpCode,
        trust_device: trustDevice,
      });
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Code incorrect.");
      }
      if (trustDevice && json.data?.trusted_device_token) {
        saveTrustedDevice(email, String(json.data.trusted_device_token), json.data.trusted_device_expires_at);
      }
      setOtpState("success");
      finishLogin(json.data.token, json.data.user, "api");
    } catch (err) {
      setOtpState("error");
      setOtpError(err instanceof Error ? err.message : "Vérification impossible.");
      setOtpCode("");
      setTimeout(() => setOtpState("idle"), 1500);
    }
  };

  const handleResendOtp = async () => {
    if (resendIn > 0 || resending) return;
    setResending(true);
    setOtpError("");
    setOtpInfo("");
    try {
      const { res, json } = await postJson("/auth/resend-2fa", { challenge_token: challengeToken });
      if (!res.ok || !json?.ok) throw new Error(json?.error || "Impossible de renvoyer un code.");
      setOtpCode("");
      if (json.data?.email_sent === false) {
        setOtpError("L'e-mail n'a pas pu être envoyé et l'ancien code n'est plus valable. Réessayez dans un instant ou contactez l'Admin Principal.");
      } else {
        setOtpInfo("Un nouveau code vient de vous être envoyé. L'ancien code n'est plus valable.");
      }
      setResendIn(Number(json.data?.cooldown) || RESEND_COOLDOWN);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Impossible de renvoyer un code.");
    } finally {
      setResending(false);
    }
  };

  const backToLogin = (message = "") => {
    setView("login");
    setOtpCode("");
    setChallengeToken("");
    setPassword("");
    setErrorMsg("");
    setForgotError("");
    setForgotInfo(message);
    setForgotState("idle");
    setBtnState("idle");
  };

  const openForgot = () => {
    setForgotEmail(email.includes("@") && email !== "admin@gdglome.org" ? email : "");
    setForgotCode("");
    setNewPwd("");
    setConfirmPwd("");
    setForgotError("");
    setForgotInfo("");
    setForgotState("idle");
    setView("forgot-email");
  };

  const requestResetCode = async (resend = false) => {
    setForgotError("");
    if (!forgotEmail.trim() || !forgotEmail.includes("@")) {
      setForgotError("Saisissez une adresse e-mail valide.");
      return;
    }
    setForgotState("loading");
    try {
      if (API_URL) {
        const { res, json } = await postJson("/auth/forgot-password", { email: forgotEmail.trim() });
        if (!res.ok || !json?.ok) throw new Error(json?.error || "Demande impossible pour le moment.");
        setForgotInfo(
          String(
            json.data?.message ||
              "Si un compte actif correspond à cette adresse, un code de vérification à 6 chiffres vient d'être envoyé."
          )
        );
        setForgotResendIn(Number(json.data?.cooldown) || RESEND_COOLDOWN);
      } else {
        await new Promise((r) => setTimeout(r, 400));
        setForgotInfo("Si un compte actif correspond à cette adresse, un code de vérification à 6 chiffres vient d'être envoyé.");
      }
      setForgotState("idle");
      if (resend) setForgotCode("");
      setView("forgot-reset");
    } catch (err) {
      setForgotState("error");
      setForgotError(err instanceof Error ? err.message : "Demande impossible pour le moment.");
      setTimeout(() => setForgotState("idle"), 1500);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError("");
    if (forgotCode.length !== 6) {
      setForgotError("Saisissez les 6 chiffres du code reçu par e-mail.");
      return;
    }
    if (newPwd.length < 8) {
      setForgotError("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (newPwd !== confirmPwd) {
      setForgotError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setForgotState("loading");
    try {
      if (API_URL) {
        const { res, json } = await postJson("/auth/reset-password", {
          email: forgotEmail.trim(),
          code: forgotCode,
          new_password: newPwd,
          confirm_password: confirmPwd,
        });
        if (!res.ok || !json?.ok) throw new Error(json?.error || "Réinitialisation impossible.");
      } else {
        await new Promise((r) => setTimeout(r, 400));
      }
      clearTrustedDevice(forgotEmail);
      setForgotState("success");
      await showAlert({
        title: "Mot de passe réinitialisé",
        text: "Votre nouveau mot de passe est enregistré. Connectez-vous avec celui-ci.",
        icon: "success",
        confirmText: "Se connecter",
      });
      setEmail(forgotEmail.trim());
      setNewPwd("");
      setConfirmPwd("");
      setForgotCode("");
      backToLogin("");
    } catch (err) {
      setForgotState("error");
      setForgotError(err instanceof Error ? err.message : "Réinitialisation impossible.");
      setTimeout(() => setForgotState("idle"), 1500);
    }
  };

  const title =
    view === "otp"
      ? "Vérification en deux étapes"
      : view === "forgot-email"
      ? "Mot de passe oublié"
      : view === "forgot-reset"
      ? "Nouveau mot de passe"
      : "Connexion Administrateur";
  const subtitle =
    view === "otp"
      ? "Saisissez le code à 6 chiffres envoyé à " + maskedEmail
      : view === "forgot-email"
      ? "Recevez un code de vérification par e-mail pour réinitialiser votre mot de passe."
      : view === "forgot-reset"
      ? "Entrez le code reçu par e-mail puis choisissez votre nouveau mot de passe."
      : "Application séparée du site public · Protégée par JWT et double authentification";

  const linkBtn =
    "inline-flex items-center gap-1.5 text-xs font-semibold text-[#4285F4] hover:text-[#2B6EE0] cursor-pointer disabled:text-[#9AA0A6] disabled:cursor-default";

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-[#F5F7FD]">
      <div className="w-full max-w-[420px] rounded-[28px] bg-white border border-[#DFE4ED] p-7 sm:p-8 shadow-sm">
        <div className="flex items-center justify-center gap-2 mb-3">
          <img src="/images/logos/gdg-mark.png" alt="GDG Lomé" className="h-6 w-auto" />
          <span className="text-sm font-bold tracking-tight text-[#111827]">
            GDG Lomé · Console Privée
          </span>
        </div>

        {view === "otp" ? (
          <div className="flex justify-center py-3" aria-hidden="true">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E8F0FE] text-[#1967D2]">
              <ShieldCheck className="h-8 w-8" />
            </div>
          </div>
        ) : view === "login" ? (
          <BirdMascot hidingEyes={hidingEyes} lookingAtEmail={lookingEmail} />
        ) : (
          <div className="flex justify-center py-3" aria-hidden="true">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E8F0FE] text-[#1967D2]">
              <KeyRound className="h-8 w-8" />
            </div>
          </div>
        )}

        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">{title}</h1>
          <p className="text-xs text-[#5F6368] mt-1 break-words">{subtitle}</p>
        </div>

        {view === "login" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-xs font-semibold text-[#161519]">
                Adresse email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5F6368]" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onFocus={() => {
                    setLookingEmail(true);
                    setHidingEyes(false);
                  }}
                  onBlur={() => setLookingEmail(false)}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@gdglome.org"
                  className={inputClass}
                />
              </div>
            </div>

            <PasswordField
              id="password"
              label="Mot de passe"
              value={password}
              autoComplete="current-password"
              onChange={(v) => {
                setPassword(v);
                setHidingEyes(true);
              }}
              onFocusChange={(f) => {
                setHidingEyes(f);
                if (f) setLookingEmail(false);
              }}
            />

            <div className="flex justify-end -mt-1">
              <button type="button" onClick={openForgot} className={linkBtn}>
                Mot de passe oublié ?
              </button>
            </div>

            <ErrorBox message={errorMsg} />

            <button
              type="submit"
              disabled={btnState === "loading" || btnState === "success"}
              className={primaryBtn(btnState)}
            >
              <span className="inline-flex items-center justify-center gap-2">
                {btnState === "loading" && "Vérification en cours…"}
                {btnState === "success" && (
                  <>
                    <Check className="h-4 w-4" /> Accès autorisé
                  </>
                )}
                {btnState === "error" && "Échec de connexion"}
                {btnState === "idle" && "Se connecter"}
              </span>
            </button>
          </form>
        )}

        {view === "otp" && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <InfoBox message={otpInfo} />
            <div className="space-y-1.5">
              <label htmlFor="otp-0" className="block text-xs font-semibold text-[#161519]">
                Code de vérification
              </label>
              <OtpInput idPrefix="otp" value={otpCode} onChange={setOtpCode} autoFocus disabled={otpState === "loading"} />
              <p className="text-[11px] text-[#5F6368]">Le code expire dans 10 minutes. Vous pouvez le coller directement.</p>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3.5 py-3 cursor-pointer">
              <input
                type="checkbox"
                checked={trustDevice}
                onChange={(e) => setTrustDevice(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#4285F4] cursor-pointer"
              />
              <span className="text-xs text-[#161519] leading-snug">
                <span className="font-semibold">Faire confiance à cet appareil pendant 14 jours</span>
                <span className="block text-[11px] text-[#5F6368] mt-0.5">
                  Le code ne sera plus demandé sur ce navigateur pendant cette période.
                </span>
              </span>
            </label>

            <ErrorBox message={otpError} />

            <button
              type="submit"
              disabled={otpState === "loading" || otpState === "success"}
              className={primaryBtn(otpState)}
            >
              <span className="inline-flex items-center justify-center gap-2">
                {otpState === "loading" && "Vérification du code…"}
                {otpState === "success" && (
                  <>
                    <Check className="h-4 w-4" /> Accès autorisé
                  </>
                )}
                {otpState === "error" && "Code refusé"}
                {otpState === "idle" && "Vérifier et se connecter"}
              </span>
            </button>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button type="button" onClick={() => backToLogin()} className={linkBtn + " !text-[#5F6368] hover:!text-[#111827]"}>
                <ArrowLeft className="h-3.5 w-3.5" /> Retour
              </button>
              <button type="button" onClick={handleResendOtp} disabled={resendIn > 0 || resending} className={linkBtn}>
                <RotateCw className={"h-3.5 w-3.5 " + (resending ? "animate-spin" : "")} />
                {resendIn > 0 ? "Renvoyer un code (" + resendIn + " s)" : "Renvoyer un code"}
              </button>
            </div>
          </form>
        )}

        {view === "forgot-email" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void requestResetCode(false);
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="forgot-email" className="block text-xs font-semibold text-[#161519]">
                Adresse email du compte
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5F6368]" />
                <input
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="username"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="vous@gdglome.org"
                  className={inputClass}
                />
              </div>
            </div>

            <ErrorBox message={forgotError} />

            <button
              type="submit"
              disabled={forgotState === "loading"}
              className={primaryBtn(forgotState)}
            >
              <span className="inline-flex items-center justify-center gap-2">
                {forgotState === "loading" ? "Envoi du code…" : "Envoyer le code OTP"}
              </span>
            </button>

            <div className="flex justify-center pt-1">
              <button type="button" onClick={() => backToLogin()} className={linkBtn + " !text-[#5F6368] hover:!text-[#111827]"}>
                <ArrowLeft className="h-3.5 w-3.5" /> Retour à la connexion
              </button>
            </div>
          </form>
        )}

        {view === "forgot-reset" && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <InfoBox message={forgotInfo} />
            <div className="space-y-1.5">
              <label htmlFor="reset-otp-0" className="block text-xs font-semibold text-[#161519]">
                Code OTP (6 chiffres)
              </label>
              <OtpInput idPrefix="reset-otp" value={forgotCode} onChange={setForgotCode} autoFocus />
            </div>

            <PasswordField
              id="new-password"
              label="Nouveau mot de passe"
              value={newPwd}
              onChange={setNewPwd}
              autoComplete="new-password"
              placeholder="8 caractères minimum"
            />
            <PasswordField
              id="confirm-password"
              label="Confirmer le nouveau mot de passe"
              value={confirmPwd}
              onChange={setConfirmPwd}
              autoComplete="new-password"
              placeholder="Retapez le mot de passe"
            />
            {confirmPwd && newPwd !== confirmPwd && (
              <p className="text-[11px] font-semibold text-[#C5221F]">Les deux mots de passe ne correspondent pas.</p>
            )}
            {newPwd && newPwd.length < 8 && (
              <p className="text-[11px] font-semibold text-[#C5221F]">Le mot de passe doit contenir au moins 8 caractères.</p>
            )}

            <ErrorBox message={forgotError} />

            <button
              type="submit"
              disabled={forgotState === "loading" || forgotState === "success"}
              className={primaryBtn(forgotState)}
            >
              <span className="inline-flex items-center justify-center gap-2">
                {forgotState === "loading" && "Réinitialisation…"}
                {forgotState === "success" && (
                  <>
                    <Check className="h-4 w-4" /> Mot de passe réinitialisé
                  </>
                )}
                {(forgotState === "idle" || forgotState === "error") && "Réinitialiser le mot de passe"}
              </span>
            </button>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button type="button" onClick={() => backToLogin()} className={linkBtn + " !text-[#5F6368] hover:!text-[#111827]"}>
                <ArrowLeft className="h-3.5 w-3.5" /> Retour
              </button>
              <button
                type="button"
                onClick={() => void requestResetCode(true)}
                disabled={forgotResendIn > 0 || forgotState === "loading"}
                className={linkBtn}
              >
                <RotateCw className="h-3.5 w-3.5" />
                {forgotResendIn > 0 ? "Renvoyer un code (" + forgotResendIn + " s)" : "Renvoyer un code"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-[#DFE4ED] flex items-start gap-2 text-[11px] text-[#5F6368]">
          <ShieldCheck className="h-4 w-4 text-[#34A853] shrink-0 mt-0.5" />
          <p>
            {API_URL
              ? "Connexion sécurisée active · Double authentification par code e-mail · Accès réservé aux administrateurs autorisés."
              : "Mode aperçu local actif · Accès console administrateur."}
          </p>
        </div>
      </div>
    </main>
  );
}
