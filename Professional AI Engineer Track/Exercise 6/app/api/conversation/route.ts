
// import { NextResponse } from "next/server";
// import { dbConnect } from "@/app/lib/db";
// import Conversation from "@/app/models/Conversation";

// export async function GET() {
//   try {
//     await dbConnect();

//     const conversations = await Conversation.find()
//       .sort({ updatedAt: -1 })
//       .lean();

//     return NextResponse.json({
//       success: true,
//       conversations,
//     });
//   } catch (error) {
//     console.error("Failed to fetch conversations:", error);

//     return NextResponse.json(
//       { success: false, message: "Failed to fetch conversations" },
//       { status: 500 }
//     );
//   }
// }



import { NextResponse } from "next/server";
import { dbConnect } from "@/app/lib/db";
import { getSession } from "@/app/lib/get-session";
import Conversation from "@/app/models/Conversation";

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    await dbConnect();

    const conversations = await Conversation.find({
      user_id: session.user.id,
    })
      .sort({ updatedAt: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      conversations,
    });
  } catch (error) {
    console.error("Failed to fetch conversations:", error);

    return NextResponse.json(
      { error: "Failed to fetch conversations" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    await dbConnect();

    const body = await req.json();
    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim()
        : "New Conversation";

    const conversation = await Conversation.create({
      user_id: session.user.id,
      title,
    });

    return NextResponse.json(
      { success: true, conversation },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create conversation:", error);

    return NextResponse.json(
      { error: "Failed to create conversation" },
      { status: 500 }
    );
  }
}
