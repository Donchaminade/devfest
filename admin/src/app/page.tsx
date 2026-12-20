"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import { BirdMascot } from "@/components/BirdMascot";
import { API_URL } from "@/lib/admin-store";
import { DEFAULT_SUPER_ADMIN_USER, normalizeAdminUser, saveStoredAdminUser } from "@/lib/rbac";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@gdglome.org");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [hidingEyes, setHidingEyes] = useState(false);
  const [lookingEmail, setLookingEmail] = useState(false);
  const [btnState, setBtnState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setBtnState("loading");

    try {
      if (API_URL) {
        const res = await fetch(`${API_URL}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const json = await res.json();
        if (!res.ok || !json?.ok) {
          throw new Error(json?.error || "Identifiants invalides.");
        }
        localStorage.setItem("gdg-admin-token", json.data.token);
        localStorage.setItem("gdg-admin-mode", "api");
        if (json.data.user) {
          saveStoredAdminUser(normalizeAdminUser(json.data.user));
        }
      } else {
        await new Promise((r) => setTimeout(r, 550));
        if (!email.includes("@") || password.length < 4) {
          throw new Error("Utilisez admin@gdglome.org et un mot de passe (ex. gdglome2027).");
        }
        localStorage.setItem("gdg-admin-token", "local-demo-session");
        localStorage.setItem("gdg-admin-mode", "local");
        saveStoredAdminUser({ ...DEFAULT_SUPER_ADMIN_USER, email: email.trim().toLowerCase() });
      }

      setBtnState("success");
      setTimeout(() => {
        router.push("/dashboard");
      }, 450);
    } catch (err) {
      setBtnState("error");
      setErrorMsg(err instanceof Error ? err.message : "Erreur de connexion.");
      setTimeout(() => setBtnState("idle"), 1800);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-[#F5F7FD]">
      <div className="w-full max-w-[420px] rounded-[28px] bg-white border border-[#DFE4ED] p-7 sm:p-8 shadow-sm">
        <div className="flex items-center justify-center gap-2 mb-3">
          <img src="/images/logos/gdg-mark.png" alt="GDG Lomé" className="h-6 w-auto" />
          <span className="text-sm font-bold tracking-tight text-[#111827]">
            GDG Lomé · Console Privée
          </span>
        </div>

        <BirdMascot hidingEyes={hidingEyes} lookingAtEmail={lookingEmail} />

        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Connexion Administrateur
          </h1>
          <p className="text-xs text-[#5F6368] mt-1">
            Application séparée du site public · Protégée par JWT
          </p>
        </div>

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
                value={email}
                onFocus={() => {
                  setLookingEmail(true);
                  setHidingEyes(false);
                }}
                onBlur={() => setLookingEmail(false)}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@gdglome.org"
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F5F7FD] pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[#4285F4] focus:bg-white transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-xs font-semibold text-[#161519]">
              Mot de passe
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5F6368]" />
              <input
                id="password"
                type={showPwd ? "text" : "password"}
                required
                value={password}
                onFocus={() => {
                  setHidingEyes(true);
                  setLookingEmail(false);
                }}
                onBlur={() => setHidingEyes(false)}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setHidingEyes(true);
                }}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F5F7FD] pl-10 pr-10 py-2.5 text-sm outline-none focus:border-[#4285F4] focus:bg-white transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5F6368] hover:text-[#111827] cursor-pointer"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-[#FCE8E6] text-[#C5221F] px-3.5 py-2 text-xs font-semibold">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={btnState === "loading" || btnState === "success"}
            className={`relative overflow-hidden w-full rounded-full py-3 text-sm font-semibold text-white transition-all cursor-pointer ${
              btnState === "loading" ? "btn-wave bg-[#4285F4]" : ""
            } ${btnState === "success" ? "bg-[#34A853]" : ""} ${
              btnState === "error" ? "bg-[#EA4335]" : ""
            } ${btnState === "idle" ? "bg-[#4285F4] hover:bg-[#2B6EE0]" : ""}`}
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

        <div className="mt-6 pt-4 border-t border-[#DFE4ED] flex items-start gap-2 text-[11px] text-[#5F6368]">
          <ShieldCheck className="h-4 w-4 text-[#34A853] shrink-0 mt-0.5" />
          <p>
            {API_URL
              ? `Connecté à l'API PHP : ${API_URL}`
              : "Mode local actif (API Hostinger non encore configurée) : entrez n'importe quel mot de passe (ex. gdglome2027) pour accéder au tableau de bord."}
          </p>
        </div>
      </div>
    </main>
  );
}
