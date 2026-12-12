import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";
import { SelectedProject } from "@/types/codesync";

export const dynamic = "force-dynamic";

interface FirestoreTimestampLike {
  seconds?: number;
}

export async function GET(req: NextRequest) {
  try {
    const rawEmail = req.nextUrl.searchParams.get("email");
    if (!rawEmail) return NextResponse.json({ projects: [] });

    const trimmedEmail = rawEmail.trim();
    const emailCandidates = Array.from(new Set([trimmedEmail, trimmedEmail.toLowerCase()]));

    const snapshot = await adminDb
      .collection("collaborationInvites")
      .where("status", "==", "accepted")
      .where("email", "in", emailCandidates)
      .get();

    const collaboratedProjects: {
      project_id: string | null;
      name: string;
      ownerId: string | null;
      inviteId: string;
      createdAt: string | null;
      _raw: SelectedProject;
    }[] = [];

    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (Array.isArray(data.selectedProjects)) {
        (data.selectedProjects as SelectedProject[]).forEach((proj) => {
          let createdAtIso: string | null = null;
          const ts = proj.createdAt as FirestoreTimestampLike | string | Date | undefined;
          if (ts && typeof ts === "object" && "seconds" in ts && typeof ts.seconds === "number") {
            createdAtIso = new Date(ts.seconds * 1000).toISOString();
          } else if (typeof ts === "string") {
            createdAtIso = ts;
          } else if (ts instanceof Date) {
            createdAtIso = ts.toISOString();
          } else {
            createdAtIso = new Date().toISOString();
          }

          collaboratedProjects.push({
            project_id: proj.project_id ?? proj.projectId ?? proj.id ?? null,
            name: proj.name ?? proj.projectName ?? "Untitled",
            ownerId: proj.ownerid ?? (typeof data.senderId === "string" ? data.senderId : null),
            inviteId: docSnap.id,
            createdAt: createdAtIso,
            _raw: proj,
          });
        });
      }
    });

    return NextResponse.json({ projects: collaboratedProjects });
  } catch (error: unknown) {
    console.error("collaborations/get error:", error);
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch collaborations") },
      { status: 500 }
    );
  }
}
