import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";

export const dynamic = "force-dynamic";

interface CompletedEntry {
  projectId?: string;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const userEmail = url.searchParams.get("userEmail");
    const projectId = url.searchParams.get("projectId");

    if (!projectId) {
      return NextResponse.json({ error: "Missing projectId" }, { status: 400 });
    }

    if (userEmail) {
      const doc = await adminDb.collection("completed_projects").doc(userEmail).get();

      if (!doc.exists) {
        return NextResponse.json({ completed: false }, { status: 200 });
      }

      const data = doc.data() ?? {};
      const projects = Array.isArray(data.projects) ? (data.projects as CompletedEntry[]) : [];
      const found = projects.some((p) => p.projectId === projectId);

      return NextResponse.json({ completed: found }, { status: 200 });
    }

    const snapshot = await adminDb.collection("completed_projects").get();
    let projectFound = false;

    snapshot.forEach((doc) => {
      const data = doc.data() ?? {};
      const projects = Array.isArray(data.projects) ? (data.projects as CompletedEntry[]) : [];
      if (projects.some((p) => p.projectId === projectId)) {
        projectFound = true;
      }
    });

    return NextResponse.json({ completed: projectFound }, { status: 200 });
  } catch (err: unknown) {
    return NextResponse.json({ error: getErrorMessage(err) }, { status: 500 });
  }
}
