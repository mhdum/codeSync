import { NextResponse } from "next/server";
import { admin, adminDb } from "@/lib/firebaseAdmin";
import { SelectedProject } from "@/types/codesync";

export async function POST(req: Request) {
  try {
    const { project_id, collaboratorsToRemove } = await req.json();

    if (!project_id || !Array.isArray(collaboratorsToRemove) || !collaboratorsToRemove.length) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const projectRef = adminDb.collection("projects").doc(project_id);

    await projectRef.update({
      collaborators: admin.firestore.FieldValue.arrayRemove(...collaboratorsToRemove),
    });

    const invitesRef = adminDb.collection("collaborationInvites");

    for (const email of collaboratorsToRemove) {
      const snapshot = await invitesRef.where("email", "==", email).get();
      if (snapshot.empty) continue;

      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (!Array.isArray(data.selectedProjects)) continue;

        const projects = data.selectedProjects as SelectedProject[];
        const hasProject = projects.some(
          (item) => item.project_id === project_id || item.projectId === project_id
        );

        if (!hasProject) continue;

        const remaining = projects.filter(
          (item) => item.project_id !== project_id && item.projectId !== project_id
        );

        if (remaining.length === 0) {
          await doc.ref.delete();
        } else {
          await doc.ref.update({ selectedProjects: remaining });
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Remove collaborator error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
