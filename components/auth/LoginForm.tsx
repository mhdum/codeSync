"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { FaGithub, FaGoogle } from "react-icons/fa";

function getSafeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

export default function LoginForm() {
  const searchParams = useSearchParams();
  const callbackUrl = getSafeCallbackUrl(searchParams.get("callbackUrl"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();
    const res = await signIn("credentials", {
      redirect: false,
      email: normalizedEmail,
      password,
      callbackUrl,
    });

    if (res?.error) {
      toast.error(res.error || "Login failed. Please try again.");
      return;
    }

    if (typeof window !== "undefined") {
      localStorage.setItem("userEmail", normalizedEmail);
    }

    if (callbackUrl.startsWith("/invite/accept")) {
      window.location.href = callbackUrl;
      return;
    }

    const pendingInvite = localStorage.getItem("pendingInvite");

    if (pendingInvite) {
      localStorage.removeItem("pendingInvite");

      try {
        const apiRes = await fetch("/api/invite/accept", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteId: pendingInvite, email: normalizedEmail }),
        });

        if (!apiRes.ok) {
          const data = await apiRes.json().catch(() => ({}));
          toast.error(
            data.error || "You have a pending invitation that could not be processed."
          );
        }
      } catch {
        toast.error("Error processing your pending invitation.");
      }

      window.location.href = "/dashboard?refresh=true";
    } else {
      window.location.href = callbackUrl;
    }
  };

  const handleGoogleLogin = async () => {
    await signIn("google", { callbackUrl });
  };

  const handleGithubLogin = async () => {
    await signIn("github", { callbackUrl });
  };

  const signupHref =
    callbackUrl !== "/dashboard"
      ? `/signup?callbackUrl=${encodeURIComponent(callbackUrl)}`
      : "/signup";

  return (
    <Card className="w-full max-w-sm sm:max-w-lg md:max-w-xl lg:max-w-sm mx-auto shadow-lg p-4">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl font-bold">Welcome Back</CardTitle>
        <CardDescription>Login to your account</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="Your password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
          <Button type="submit" className="w-full">
            Log In
          </Button>
        </form>

        <div className="flex items-center my-6">
          <hr className="flex-grow border-t border-gray-300" />
          <span className="mx-3 text-muted-foreground whitespace-nowrap">
            Or continue with
          </span>
          <hr className="flex-grow border-t border-gray-300" />
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <Button
            type="button"
            variant="outline"
            className="flex-1 flex items-center justify-center gap-2"
            onClick={handleGoogleLogin}
            aria-label="Login with Google"
          >
            <FaGoogle className="h-5 w-5" />
            Google
          </Button>

          <Button
            type="button"
            variant="outline"
            className="flex-1 flex items-center justify-center gap-2"
            onClick={handleGithubLogin}
            aria-label="Login with GitHub"
          >
            <FaGithub className="h-5 w-5" />
            GitHub
          </Button>
        </div>
        <div className="mx-auto w-[80%] my-2 text-muted-foreground">
          Don&apos;t have an account?
          <Link href={signupHref} className="px-2 underline text-primary">
            Sign Up
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
