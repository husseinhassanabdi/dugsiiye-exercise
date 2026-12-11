import { Inngest } from "inngest";

export const inngest = new Inngest({
  id: "shopping-research",
  isDev: process.env.NODE_ENV === "development",
});