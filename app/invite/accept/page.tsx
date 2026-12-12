"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

function AcceptInviteContent() {
  const searchParams = useSearchParams();
  const inviteId = searchParams.get("inviteId");
  const [message, setMessage] = useState("Loading invitation...");

  useEffect(() => {
    const handleAccept = async () => {
      const email = localStorage.getItem("userEmail");

      if (!inviteId) {
        setMessage("Invalid or missing invitation ID.");
        return;
      }

      if (!email) {
        localStorage.setItem("pendingInvite", inviteId);
        window.location.href = "/login";
        return;
      }

      try {
        const res = await fetch("/api/invite/accept", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteId, email }),
        });

        const data = await res.json();

        if (!res.ok) {
          setMessage(`❌ ${data.error || "Failed to accept invitation."}`);
          return;
        }

        setMessage("🎉 Invitation accepted! Redirecting...");
        setTimeout(() => {
          window.location.href = "/dashboard?refresh=true";
        }, 1200);
      } catch {
        setMessage("Error accepting invitation.");
      }
    };

    handleAccept();
  }, [inviteId]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-xl text-center px-4">{message}</p>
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
