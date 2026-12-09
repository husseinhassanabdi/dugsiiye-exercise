
// import { inngest } from "@/app/inngest/client";

// export async function POST(request: Request) {
//   try {
//     const { name, data } = await request.json();

//     const allowedEvents = [
//       "data/validate",
//       "data/process",
//       "email/send",
//       "workflow/start",
//       "workflow/approval",
//       "reminder/schedule",
//     ];

//     if (!allowedEvents.includes(name)) {
//       return Response.json(
//         { error: "Invalid event name" },
//         { status: 400 }
//       );
//     }

//     const result = await inngest.send({
//       name,
//       data,
//     });

//     return Response.json({
//       success: true,
//       result,
//     });
//   } catch (error) {
//     console.error("Event error:", error);

//     return Response.json(
//       { error: "Failed to trigger workflow" },
//       { status: 500 }
//     );
//   }
// }



import { inngest } from "@/app/inngest/client";

const INNGEST_DEV_URL = "http://localhost:8288";

export async function POST(request: Request) {
  try {
    const { name, data } = await request.json();

    const allowedEvents = [
      "data/validate",
      "data/process",
      "email/send",
      "workflow/start",
      "workflow/approval",
      "reminder/schedule",
    ];

    if (!allowedEvents.includes(name)) {
      return Response.json(
        { error: "Invalid event name" },
        { status: 400 }
      );
    }

    const result = await inngest.send({ name, data });

    return Response.json({
      success: true,
      eventId: result.ids[0],
    });
  } catch (error) {
    console.error("Event error:", error);

    return Response.json(
      { error: "Failed to trigger workflow" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get("eventId");

    if (!eventId) {
      return Response.json(
        { error: "Event ID is required" },
        { status: 400 }
      );
    }

    const response = await fetch(
      `${INNGEST_DEV_URL}/v1/events/${encodeURIComponent(eventId)}/runs`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Could not retrieve workflow status");
    }

    const result = await response.json();
    const run = result.data?.[0];

    if (!run) {
      return Response.json({
        status: "pending",
        output: null,
      });
    }

    return Response.json({
      status: run.status,
      output: run.output ?? null,
      error: run.error ?? null,
    });
  } catch (error) {
    console.error("Workflow status error:", error);

    return Response.json(
      { error: "Failed to retrieve workflow result" },
      { status: 500 }
    );
  }
}

