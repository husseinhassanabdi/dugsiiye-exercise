// import { Inngest } from "inngest";
import { inngest } from "./client";
import { NonRetriableError } from "inngest";


export const validationFunction = inngest.createFunction(
  {
    id: "validation-Function",
    triggers: [{ event: "data/validate" }],
  },
  async ({ event, step }) => {

    const { email } = event.data;
// Step 1: Validate email format
    const isValid = await step.run("validate-email", async () => {
      if (!email.includes("@")) {
        throw new NonRetriableError("Invalid email format");
      }
      return `Hello, ${email}! Your email is valid.`;
    });

    return isValid;
  }
);


// export const validationFunction = inngest.createFunction(
//   { id: "validation-Function" },
//   { event: "data/validate" },


//   async ({ event, step }) => {
