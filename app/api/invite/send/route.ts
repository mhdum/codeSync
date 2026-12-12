import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { adminDb } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";
import { SelectedProject } from "@/types/codesync";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(req: NextRequest) {
  try {
    const { email, selectedProjects, senderId } = await req.json();

    if (!email || !Array.isArray(selectedProjects) || !senderId || selectedProjects.length === 0) {
      return NextResponse.json(
        { error: "Missing required fields or projects" },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedSenderId = String(senderId).trim().toLowerCase();

    const senderRef = adminDb.collection("users").doc(normalizedSenderId);
    const senderSnap = await senderRef.get();

    let senderName = "Someone";
    if (senderSnap.exists) {
      const senderData = senderSnap.data();
      senderName = typeof senderData?.name === "string" && senderData.name ? senderData.name : "Someone";
    }

    const inviteRef = await adminDb.collection("collaborationInvites").add({
      email: normalizedEmail,
      selectedProjects,
      senderId: normalizedSenderId,
      status: "pending",
      createdAt: new Date(),
    });

    const baseUrl = process.env.NEXTAUTH_URL || new URL(req.url).origin;
    const inviteLink = `${baseUrl}/invite/accept?inviteId=${inviteRef.id}`;

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const projectListHTML = (selectedProjects as SelectedProject[])
      .map((p) => `<li>${escapeHtml(p.name || p.projectName || "Untitled Project")}</li>`)
      .join("");

    await transporter.sendMail({
      from: `"CodeSync" <${process.env.SMTP_USER}>`,
      to: normalizedEmail,
      subject: "CodeSync Collaboration Invitation",
      html: `
        <div style="font-family:Arial,sans-serif;padding:20px;">
          <h2 style="color:#4f46e5;">You've been invited to collaborate!</h2>
          <p>Hi there, <strong>${escapeHtml(senderName)}</strong> invited you to collaborate on the following project(s):</p>
          <ul>${projectListHTML}</ul>
          <a href="${inviteLink}"
            style="display:inline-block;margin-top:12px;padding:10px 20px;background-color:#4f46e5;color:#fff;border-radius:6px;text-decoration:none;">
            Accept Invitation
          </a>
          <p style="margin-top:12px;">If you didn't expect this, you can ignore this email.</p>
        </div>
      `,
    });

    return NextResponse.json({
      success: true,
      inviteId: inviteRef.id,
      message: "Invitation email sent successfully!",
    });
  } catch (error: unknown) {
    console.error("Error sending invite:", error);
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to send invite") },
      { status: 500 }
    );
  }
}
