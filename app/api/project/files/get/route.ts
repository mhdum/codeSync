import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";

export const dynamic = "force-dynamic";

interface FileRecord {
  file_id: string;
  project_id?: string;
  file_extension?: string;
  createdAt: Date | null;
  updatedAt: Date | null;
  [key: string]: unknown;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const ownerid = url.searchParams.get("ownerid");

    if (!ownerid) {
      return NextResponse.json(
        { message: "Missing ownerid" },
        { status: 400 }
      );
    }

    const projectsSnapshot = await adminDb
      .collection("projects")
      .where("ownerid", "==", ownerid)
      .get();

    if (projectsSnapshot.empty) {
      return NextResponse.json({ projects: [] }, { status: 200 });
    }

    const projectIds = projectsSnapshot.docs.map((doc) => doc.id);
    const filesByProjectId: Record<string, FileRecord[]> = {};

    // Firestore `in` filter supports at most 30 values per query
    const chunkSize = 30;
    for (let i = 0; i < projectIds.length; i += chunkSize) {
      const chunk = projectIds.slice(i, i + chunkSize);
      const filesSnapshot = await adminDb
        .collection("project_files")
        .where("project_id", "in", chunk)
        .get();

      filesSnapshot.docs.forEach((doc) => {
        const data = doc.data();
        const pid = typeof data.project_id === "string" ? data.project_id : "";
        if (!pid) return;

        if (!filesByProjectId[pid]) {
          filesByProjectId[pid] = [];
        }

        filesByProjectId[pid].push({
          file_id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate?.() ?? null,
          updatedAt: data.updatedAt?.toDate?.() ?? null,
        });
      });
    }

    const projects = projectsSnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        project_id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate?.() ?? null,
        updatedAt: data.updatedAt?.toDate?.() ?? null,
        files: filesByProjectId[doc.id] || [],
      };
    });

    return NextResponse.json({ projects }, { status: 200 });
  } catch (err: unknown) {
    console.error("Error fetching projects with files:", err);
    return NextResponse.json(
      {
        message: "Error fetching projects with files",
        error: getErrorMessage(err),
      },
      { status: 500 }
    );
  }
}
