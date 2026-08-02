"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, AlertCircle, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AdminLogin() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError("");
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError("Email or password is incorrect.");
      return;
    }
    router.push("/admin/dashboard");
    router.refresh();
  };

  return (
    <div className="max-w-sm mx-auto pt-16">
      <Link href="/" className="flex items-center gap-1 text-sm text-muted mb-8 hover:text-ink w-fit">
        <ArrowLeft size={14} /> Back
      </Link>
      <div className="text-[11px] tracking-[0.2em] uppercase text-muted mb-2">Administrator</div>
      <h2 className="display-font text-2xl mb-6">Sign in</h2>

      <div className="space-y-3">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoFocus
          className="w-full border border-border2 rounded-md px-3 py-2.5 outline-none focus:border-ink transition-colors"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Password"
          className="w-full border border-border2 rounded-md px-3 py-2.5 outline-none focus:border-ink transition-colors"
        />
      </div>

      {error && (
        <div className="flex items-center gap-1.5 text-sm text-red mt-3">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      <button
        onClick={submit}
        disabled={loading}
        className="w-full bg-ink text-paper rounded-md py-2.5 text-sm font-medium mt-5 hover:bg-ink/85 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {loading && <Loader2 size={14} className="animate-spin" />}
        Sign in
      </button>

      <div className="text-xs text-muted mt-4 leading-relaxed">
        Admin accounts are created in your Supabase dashboard under Authentication → Users — see the README for
        setup steps. There's no public sign-up on this page.
      </div>
    </div>
  );
}
