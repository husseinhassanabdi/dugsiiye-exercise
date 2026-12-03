
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";

import { db } from "@/app/DB/drizzle";
import { conversations, messages } from "@/app/DB/schema";
import { getSession } from "@/app/lib/get-session";
import { executeDatabaseQuestion } from "@/app/tools/database-tool";

export async function POST(req: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { prompt, conversationId } = await req.json();

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json(
        { error: "Please provide a question." },
        { status: 400 }
      );
    }

    if (
      typeof conversationId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(conversationId)
    ) {
      return NextResponse.json(
        { error: "Invalid conversation ID." },
        { status: 400 }
      );
    }

    const [conversation] = await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userId, session.user.id)
        )
      )
      .limit(1);

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 }
      );
    }

    const result = await executeDatabaseQuestion(prompt.trim());

    const text =
      typeof result === "string"
        ? result
        : JSON.stringify(result);

    // Save both messages in Neon.
    await db.insert(messages).values([
      {
        conversationId,
        role: "user",
        content: prompt.trim(),
      },
      {
        conversationId,
        role: "assistant",
        content: text,
      },
    ]);

    await db
      .update(conversations)
      .set({
        title:
          conversation.title === "New Conversation"
            ? prompt.trim().slice(0, 50)
            : conversation.title,
        updatedAt: new Date(),
      })
      .where(eq(conversations.id, conversationId));

    return NextResponse.json({
      success: true,
      result,
      joke: result?.joke ? result : null,
      text,
    });
  } catch (error) {
    console.error("Chat error:", error);

    return NextResponse.json(
      { error: "Failed to process your question." },
      { status: 500 }
    );
  }
}
