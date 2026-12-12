import { NextResponse } from "next/server";
import { admin } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";
import { SelectedProject } from "@/types/codesync";

const db = admin.firestore();

export async function POST(req: Request) {
  try {
    const { projectId, editorEmail, senderEmail } = await req.json();

    if (!projectId || !editorEmail || !senderEmail) {
      return NextResponse.json(
        { error: "Missing parameters" },
        { status: 400 }
      );
    }

    const snap = await db
      .collection("collaborationInvites")
      .where("senderId", "==", senderEmail)
      .where("status", "==", "accepted")
      .get();

    const batch = db.batch();
    let hasUpdates = false;

    snap.forEach((doc) => {
      const data = doc.data();
      if (!Array.isArray(data.selectedProjects)) return;

      const updatedProjects = (data.selectedProjects as SelectedProject[]).map((proj) => {
        if (proj.project_id === projectId || proj.projectId === projectId) {
          hasUpdates = true;
          return {
            ...proj,
            role: data.email === editorEmail ? "editor" : "viewer",
          };
        }
        return proj;
      });

      batch.update(doc.ref, { selectedProjects: updatedProjects });
    });

    if (hasUpdates) {
      await batch.commit();
    }

    return NextResponse.json({ message: "Role updated successfully" });
  } catch (err: unknown) {
    console.error("Role update error:", err);
    return NextResponse.json({ error: getErrorMessage(err) }, { status: 500 });
  }
}
