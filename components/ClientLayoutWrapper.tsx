"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SessionProvider, useSession } from "next-auth/react";

interface Props {
  children: ReactNode;
}

const PUBLIC_ROUTES = ["/", "/login", "/signup", "/invite/accept"];

function RedirectLogic({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [checking, setChecking] = useState(true);
  const redirectingRef = useRef(false);

  useEffect(() => {
    redirectingRef.current = false;
  }, [pathname]);

  useEffect(() => {
    if (status === "loading") return;

    if (status === "authenticated" && session?.user?.email && typeof window !== "undefined") {
      localStorage.setItem("userEmail", session.user.email.toLowerCase());
    }

    const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

    if (status === "unauthenticated" && !isPublicRoute) {
      if (!redirectingRef.current) {
        redirectingRef.current = true;
        router.push("/login");
      }
      return;
    }

    if (
      status === "authenticated" &&
      (pathname === "/" || pathname === "/login" || pathname === "/signup")
    ) {
      const searchParams =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const callbackUrl = searchParams?.get("callbackUrl");
      const target =
        callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")
          ? callbackUrl
          : "/dashboard";

      if (!redirectingRef.current) {
        redirectingRef.current = true;
        router.push(target);
      }
      return;
    }

    setChecking(false);
  }, [status, session, router, pathname]);

  if (checking && status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        Loading...
      </div>
    );
  }

  return <>{children}</>;
}

export default function ClientLayoutWrapper({ children }: Props) {
  return (
    <SessionProvider refetchOnWindowFocus={false}>
      <RedirectLogic>{children}</RedirectLogic>
    </SessionProvider>
  );
}
