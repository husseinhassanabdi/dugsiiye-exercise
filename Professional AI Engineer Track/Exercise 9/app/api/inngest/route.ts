import { serve } from "inngest/next";
import { functions } from "@/app/inngest/functions";
import { inngest } from "@/app/inngest/client";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions,
});