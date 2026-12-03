import { NextResponse } from "next/server";
import { eq, desc } from "drizzle-orm";

import { db } from "@/app/DB/drizzle";
import { conversations } from "@/app/DB/schema";
import { getSession } from "@/app/lib/get-session";

// GET: Load the logged-in user's conversations
export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const userConversations = await db
      .select()
      .from(conversations)
      .where(eq(conversations.userId, session.user.id))
      .orderBy(desc(conversations.updatedAt));

    return NextResponse.json({
      success: true,
      conversations: userConversations,
    });
  } catch (error) {
    console.error("Load conversations error:", error);

    return NextResponse.json(
      { error: "Failed to load conversations" },
      { status: 500 }
    );
  }
}

// POST: Create a new conversation
export async function POST(req: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { title } = await req.json();

    const [conversation] = await db
      .insert(conversations)
      .values({
        userId: session.user.id,
        title:
          typeof title === "string" && title.trim()
            ? title.trim().slice(0, 50)
            : "New Conversation",
      })
      .returning();

    return NextResponse.json({
      success: true,
      conversation,
    });
  } catch (error) {
    console.error("Create conversation error:", error);

    return NextResponse.json(
      { error: "Failed to create conversation" },
      { status: 500 }
    );
  }
}