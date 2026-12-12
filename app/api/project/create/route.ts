import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, ownerid } = body ?? {};

    if (!name || !ownerid) {
      return NextResponse.json(
        { message: "Missing project name or ownerid" },
        { status: 400 }
      );
    }

    const projectData = {
      name,
      ownerid,
      collaborators: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const docRef = await adminDb.collection("projects").add(projectData);
    await docRef.set({ project_id: docRef.id }, { merge: true });

    return NextResponse.json(
      { message: "Project created", project_id: docRef.id },
      { status: 200 }
    );
  } catch (err: unknown) {
    console.error("Error creating project:", err);
    return NextResponse.json(
      {
        message: "Error creating project",
        error: getErrorMessage(err),
      },
      { status: 500 }
    );
  }
}
