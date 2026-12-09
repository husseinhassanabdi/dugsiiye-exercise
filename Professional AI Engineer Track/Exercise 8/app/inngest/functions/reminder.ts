
import { inngest } from "../client";

export const reminderFunction = inngest.createFunction(
  {
    id: "reminder-function",
    triggers: [{ event: "reminder/schedule" }]
    // event: "reminder/schedule"
  },
  async ({ event, step }) => {
    const { message, delayMinutes } = event.data as {
      message: string;
      delayMinutes: number;
    };

    // Step 1: Wait for the requested delay
    await step.sleep("wait-before-reminder", `${delayMinutes}m`);

    // Step 2: Send reminder
    const result = await step.run("send-reminder", async () => {
      console.log(`Reminder: ${message}`);

      return {
        message,
        status: "sent",
        sentAt: new Date().toISOString()
      };
    });

    return result;
  }
);
