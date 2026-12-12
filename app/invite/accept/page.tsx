"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";

function AcceptInviteContent() {
  const searchParams = useSearchParams();
  const inviteId = searchParams.get("inviteId");
  const { data: session, status } = useSession();

  const [message, setMessage] = useState("Checking your session...");
  const [mismatch, setMismatch] = useState<{
    invitedEmail?: string;
    currentEmail?: string;
  } | null>(null);

  useEffect(() => {
    if (!inviteId) {
      setMessage("Invalid or missing invitation ID.");
      return;
    }

    if (status === "loading") {
      return;
    }

    const callbackUrl = `/invite/accept?inviteId=${encodeURIComponent(inviteId)}`;

    if (status === "unauthenticated" || !session?.user?.email) {
      localStorage.removeItem("userEmail");
      localStorage.setItem("pendingInvite", inviteId);
      window.location.href = `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`;
      return;
    }

    const authEmail = session.user.email.trim().toLowerCase();
    localStorage.setItem("userEmail", authEmail);

    const handleAccept = async () => {
      try {
        setMessage("Accepting invitation...");
        const res = await fetch("/api/invite/accept", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteId, email: authEmail }),
        });

        const data = await res.json();

        if (!res.ok) {
          if (res.status === 401) {
            localStorage.removeItem("userEmail");
            localStorage.setItem("pendingInvite", inviteId);
            window.location.href = `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`;
            return;
          }

          if (res.status === 403) {
            setMismatch({
              invitedEmail: data.invitedEmail,
              currentEmail: data.currentEmail || authEmail,
            });
            setMessage(data.error || "Unauthorized.");
            return;
          }

          setMessage(`❌ ${data.error || "Failed to accept invitation."}`);
          return;
        }

        localStorage.removeItem("pendingInvite");
        setMessage("🎉 Invitation accepted! Redirecting...");
        setTimeout(() => {
          window.location.href = "/dashboard?refresh=true";
        }, 1000);
      } catch {
        setMessage("Error accepting invitation.");
      }
    };

    handleAccept();
  }, [inviteId, status, session]);

  const handleSwitchAccount = async () => {
    if (!inviteId) return;
    const callbackUrl = `/invite/accept?inviteId=${encodeURIComponent(inviteId)}`;
    localStorage.removeItem("userEmail");
    localStorage.setItem("pendingInvite", inviteId);
    await signOut({
      callbackUrl: `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`,
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-lg border bg-card p-6 text-center space-y-4 shadow-sm">
        <p className="text-lg font-medium">{message}</p>
        {mismatch && (
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Sign out of <strong>{mismatch.currentEmail}</strong> and sign in with{" "}
              <strong>{mismatch.invitedEmail}</strong> to accept this invitation.
            </p>
            <Button onClick={handleSwitchAccount} className="w-full">
              Switch Account &amp; Accept Invite
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <p className="text-xl text-center px-4">Loading invitation...</p>
        </div>
      }
    >
      <AcceptInviteContent />
    </Suspense>
  );
}
