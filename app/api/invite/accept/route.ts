import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { admin } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";
import { SelectedProject } from "@/types/codesync";

const db = admin.firestore();

interface InviteData {
  email: string;
  selectedProjects: SelectedProject[];
  status?: string;
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const { inviteId, email } = await req.json();

    const sessionEmail = session?.user?.email?.trim().toLowerCase() || "";
    const bodyEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const userEmail = sessionEmail || bodyEmail;

    if (!inviteId) {
      return NextResponse.json({ error: "Missing invitation ID" }, { status: 400 });
    }

    if (!userEmail) {
      return NextResponse.json(
        { error: "Please sign in to accept this invitation" },
        { status: 401 }
      );
    }

    const inviteRef = db.collection("collaborationInvites").doc(inviteId);
    const inviteSnap = await inviteRef.get();

    if (!inviteSnap.exists) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    }

    const invite = inviteSnap.data() as InviteData;
    const inviteEmail = invite.email?.trim().toLowerCase();

    if (!inviteEmail) {
      return NextResponse.json(
        { error: "Invalid invitation: missing email field" },
        { status: 400 }
      );
    }

    if (inviteEmail !== userEmail) {
      return NextResponse.json(
        {
          error: `Unauthorized. This invite was sent to ${invite.email}, but you are signed in as ${userEmail}.`,
          invitedEmail: invite.email,
          currentEmail: userEmail,
        },
        { status: 403 }
      );
    }

    if (!Array.isArray(invite.selectedProjects) || invite.selectedProjects.length === 0) {
      return NextResponse.json({ error: "No projects in invitation" }, { status: 400 });
    }

    if (invite.status === "accepted") {
      return NextResponse.json({
        success: true,
        alreadyAccepted: true,
        message: "Invitation already accepted",
      });
    }

    const updatedSelectedProjects = invite.selectedProjects.map((proj) => ({
      ...proj,
      role: proj.role === "editor" ? "editor" : "viewer",
    }));

    await inviteRef.update({
      status: "accepted",
      acceptedAt: new Date().toISOString(),
      selectedProjects: updatedSelectedProjects,
    });

    const batch = db.batch();
    let hasProjectUpdates = false;
    for (const proj of updatedSelectedProjects) {
      const projectId = proj.projectId || proj.project_id;
      if (!projectId) continue;
      const projectRef = db.collection("projects").doc(projectId);
      const projectSnap = await projectRef.get();
      if (!projectSnap.exists) continue;

      hasProjectUpdates = true;
      batch.update(projectRef, {
        collaborators: admin.firestore.FieldValue.arrayUnion(inviteEmail),
      });
    }

    if (hasProjectUpdates) {
      await batch.commit();
    }

    return NextResponse.json({ success: true, message: "Invitation accepted successfully" });
  } catch (error: unknown) {
    console.error("Invite accept error:", error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
