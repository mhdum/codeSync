import { adminDb } from "@/lib/firebaseAdmin";
import { getErrorMessage } from "@/lib/errorUtils";

export async function POST(req: Request) {
  try {
    const { name, email, localEmail } = await req.json();

    if (!email || !localEmail) {
      return new Response("Email missing", { status: 400 });
    }

    const localEmailLower = String(localEmail).toLowerCase();
    const emailLower = String(email).toLowerCase();

    const userRef = adminDb.collection("users").doc(localEmailLower);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return new Response("Original user not found", { status: 404 });
    }

    await userRef.set(
      {
        name: name || "",
        email: emailLower,
      },
      { merge: true }
    );

    return new Response(JSON.stringify({ message: "Profile updated" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    console.error("Error updating profile:", err);
    return new Response(
      JSON.stringify({
        message: "Error updating profile",
        error: getErrorMessage(err),
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
