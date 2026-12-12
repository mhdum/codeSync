import { NextResponse } from "next/server";
import { admin } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";
import { SelectedProject } from "@/types/codesync";

const db = admin.firestore();

interface RouteContext {
  params: { projectId: string };
}

export async function GET(req: Request, { params }: RouteContext) {
  try {
    const { projectId } = params;
    const senderEmail = req.headers.get("x-user-email");

    if (!senderEmail) {
      return NextResponse.json({ error: "Missing user email" }, { status: 400 });
    }

    const trimmedSender = senderEmail.trim();
    const senderCandidates = Array.from(new Set([trimmedSender, trimmedSender.toLowerCase()]));

    const snap = await db
      .collection("collaborationInvites")
      .where("senderId", "in", senderCandidates)
      .where("status", "==", "accepted")
      .get();

    const collaborators: {
      inviteId: string;
      email: string;
      role: string;
      project_id: string;
    }[] = [];

    snap.forEach((doc) => {
      const data = doc.data();
      if (!Array.isArray(data.selectedProjects)) return;

      (data.selectedProjects as SelectedProject[]).forEach((proj) => {
        if (proj.project_id === projectId || proj.projectId === projectId) {
          collaborators.push({
            inviteId: doc.id,
            email: typeof data.email === "string" ? data.email : "",
            role: proj.role || "viewer",
            project_id: proj.project_id || proj.projectId || projectId,
          });
        }
      });
    });

    return NextResponse.json({ collaborators });
  } catch (err: unknown) {
    console.error("Error fetching collaborators:", err);
    return NextResponse.json({ error: getErrorMessage(err) }, { status: 500 });
  }
}
