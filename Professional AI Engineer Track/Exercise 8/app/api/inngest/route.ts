// import { dataProcessor } from "../../inngest/functions/data-processor";

// export const { GET, POST, PUT } = serve({
//   client: inngest,
//   functions: [dataProcessor],
// });

import { serve } from "inngest/next";
import { inngest } from "../../inngest/client";

import { validationFunction } from "@/app/inngest/function"; 

import { dataProcessor } from "@/app/inngest/functions/data-processor";
import { emailSender } from "@/app/inngest/functions/email-sender";
import { approvalWorkflow } from "@/app/inngest/functions/approval-workflow";
import { reminderFunction } from "@/app/inngest/functions/reminder";


export const { GET, POST, PUT } = serve({
  client: inngest,
  functions:[       
    validationFunction,
    dataProcessor,
    emailSender,
    approvalWorkflow,
    reminderFunction
  ],
});
