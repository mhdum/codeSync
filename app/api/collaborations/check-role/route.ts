import { admin } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";
import { SelectedProject } from "@/types/codesync";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { projectId, userEmail } = await req.json();

    if (!projectId || !userEmail) {
      return NextResponse.json(
        { error: "Missing projectId or userEmail" },
        { status: 400 }
      );
    }

    const rawEmail = String(userEmail).trim();
    const normalizedEmail = rawEmail.toLowerCase();
    const emailCandidates = Array.from(new Set([rawEmail, normalizedEmail]));

    const firestore = admin.firestore();

    let isAdmin = false;
    let isCollaborator = false;
    let role: "editor" | "viewer" | null = null;

    // 1) Check project document ownership & collaborators directly (works even with 0 invites)
    const projectSnap = await firestore.collection("projects").doc(projectId).get();
    if (projectSnap.exists) {
      const projectData = projectSnap.data();
      const ownerId =
        typeof projectData?.ownerid === "string"
          ? projectData.ownerid.trim().toLowerCase()
          : "";
      if (ownerId && ownerId === normalizedEmail) {
        isAdmin = true;
      }

      if (Array.isArray(projectData?.collaborators)) {
        const listed = projectData.collaborators.some(
          (c: unknown) => typeof c === "string" && c.trim().toLowerCase() === normalizedEmail
        );
        if (listed) {
          isCollaborator = true;
          role = "viewer";
        }
      }
    }

    // 2) Check accepted invites sent by this user (legacy admin fallback)
    if (!isAdmin) {
      const adminSnap = await firestore
        .collection("collaborationInvites")
        .where("senderId", "in", emailCandidates)
        .where("status", "==", "accepted")
        .get();

      adminSnap.forEach((doc) => {
        const data = doc.data();
        const selectedProjects: SelectedProject[] = Array.isArray(data.selectedProjects)
          ? (data.selectedProjects as SelectedProject[])
          : [];

        const match = selectedProjects.find(
          (p) => p && (p.project_id === projectId || p.projectId === projectId)
        );
        if (match) {
          isAdmin = true;
        }
      });
    }

    // 3) Check accepted invites received by this user to resolve editor/viewer role
    const collabSnap = await firestore
      .collection("collaborationInvites")
      .where("email", "in", emailCandidates)
      .where("status", "==", "accepted")
      .get();

    collabSnap.forEach((doc) => {
      const data = doc.data();
      const selectedProjects: SelectedProject[] = Array.isArray(data.selectedProjects)
        ? (data.selectedProjects as SelectedProject[])
        : [];

      const match = selectedProjects.find(
        (p) => p && (p.project_id === projectId || p.projectId === projectId)
      );

      if (match) {
        isCollaborator = true;
        if (match.role === "editor" || match.role === "viewer") {
          role = match.role;
        } else if (!role) {
          role = "viewer";
        }
      }
    });

    return NextResponse.json({
      isAdmin,
      isCollaborator,
      role,
    });
  } catch (err: unknown) {
    console.error("check-role error:", err);
    return NextResponse.json(
      { error: "Server error", details: getErrorMessage(err) },
      { status: 500 }
    );
  }
}
