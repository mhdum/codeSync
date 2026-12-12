import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";

interface CompletedProjectDoc {
  projectId: string;
  projectTitle?: string;
  completedAt?: { toDate?: () => Date };
}

interface ProjectDoc {
  project_id: string;
  [key: string]: unknown;
}

export async function POST(req: Request) {
  try {
    const { userEmail } = await req.json();

    if (!userEmail) {
      return NextResponse.json({ error: "userEmail is required" }, { status: 400 });
    }

    const completedRef = adminDb.collection("completed_projects").doc(userEmail);
    const completedSnap = await completedRef.get();

    let completedProjects: CompletedProjectDoc[] = [];
    let completedProjectIds: string[] = [];

    if (completedSnap.exists) {
      const data = completedSnap.data() || {};
      completedProjects = Array.isArray(data.projects)
        ? (data.projects as CompletedProjectDoc[])
        : [];
      completedProjectIds = completedProjects.map((p) => p.projectId);
    }

    const snapshot = await adminDb
      .collection("projects")
      .where("ownerid", "==", userEmail)
      .get();

    const allUserProjects: ProjectDoc[] = snapshot.docs.map((doc) => ({
      project_id: doc.id,
      ...doc.data(),
    }));

    const nonCompletedProjects = allUserProjects.filter(
      (p) => !completedProjectIds.includes(p.project_id)
    );

    const formattedCompleted = completedProjects.map((p) => ({
      projectId: p.projectId,
      projectTitle: p.projectTitle,
      completedAt: p.completedAt?.toDate?.() ?? null,
    }));

    return NextResponse.json({
      completed: formattedCompleted,
      nonCompleted: nonCompletedProjects,
    });
  } catch (err: unknown) {
    console.error("Error fetching completed status:", err);
    return NextResponse.json(
      {
        error: "Server error",
        details: getErrorMessage(err),
      },
      { status: 500 }
    );
  }
}
