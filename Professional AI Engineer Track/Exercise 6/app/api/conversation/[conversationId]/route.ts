
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { dbConnect } from "@/app/lib/db";
import { getSession } from "@/app/lib/get-session";
import Conversation from "@/app/models/Conversation";
import Message from "@/app/models/Message";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ conversationId: string }> }
) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { conversationId } = await params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return NextResponse.json(
        { error: "Invalid conversation ID." },
        { status: 400 }
      );
    }

    await dbConnect();

    const conversation = await Conversation.findOne({
      _id: conversationId,
      user_id: session.user.id,
    }).lean();

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 }
      );
    }

    const messages = await Message.find({
      conversation_id: conversation._id,
    })
      .sort({ createdAt: 1 })
      .lean();

    return NextResponse.json({
      success: true,
      conversation,
      messages,
    });
  } catch (error) {
    console.error("Failed to load conversation:", error);

    return NextResponse.json(
      { error: "Failed to load conversation." },
      { status: 500 }
    );
  }
}
