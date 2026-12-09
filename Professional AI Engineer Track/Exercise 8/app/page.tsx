// "use client";

// import { useState } from "react";

// export default function Home() {
//   const [email, setEmail] = useState("");
//   const [emails, setEmails] = useState("");
//   const [requestId, setRequestId] = useState("");
//   const [action, setAction] = useState("");
//   const [reminderMessage, setReminderMessage] = useState("");
//   const [delayMinutes, setDelayMinutes] = useState("1");

//   const [output, setOutput] = useState("");
//   const [loading, setLoading] = useState(false);

//   async function sendEvent(name: string, data: object) {
//     setLoading(true);
//     setOutput("Sending event to Inngest...");

//     try {
//       const response = await fetch("/api/events", {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json",
//         },
//         body: JSON.stringify({ name, data }),
//       });

//       const result = await response.json();

//       if (!response.ok) {
//         throw new Error(result.error || "Request failed");
//       }

//       setOutput(JSON.stringify(result, null, 2));
//     } catch (error) {
//       setOutput(
//         error instanceof Error ? error.message : "Something went wrong"
//       );
//     } finally {
//       setLoading(false);
//     }
//   }

//   return (
//     <main>
//       <h1>Inngest Workflows</h1>
//       <p>Test and manage your AI agent workflows.</p>

//       <section>
//         <h2>Email Validation</h2>
//         <input
//           type="email"
//           placeholder="Enter email address"
//           value={email}
//           onChange={(e) => setEmail(e.target.value)}
//         />
//         <button
//           disabled={loading || !email}
//           onClick={() => sendEvent("data/validate", { email })}
//         >
//           Validate Email
//         </button>
//       </section>

//       <section>
//         <h2>Data Processor</h2>
//         <p>Fetch, transform, and save sample user data.</p>
//         <button
//           disabled={loading}
//           onClick={() => sendEvent("data/process", { source: "frontend" })}
//         >
//           Process Data
//         </button>
//       </section>

//       <section>
//         <h2>Email Sender</h2>
//         <textarea
//           placeholder="Enter email addresses, separated by commas"
//           value={emails}
//           onChange={(e) => setEmails(e.target.value)}
//         />
//         <button
//           disabled={loading || !emails.trim()}
//           onClick={() =>
//             sendEvent("email/send", {
//               emails: emails.split(",").map((item) => item.trim()).filter(Boolean),
//             })
//           }
//         >
//           Send Emails
//         </button>
//       </section>

//       <section>
//         <h2>Approval Workflow</h2>
//         <input
//           placeholder="Request ID"
//           value={requestId}
//           onChange={(e) => setRequestId(e.target.value)}
//         />
//         <input
//           placeholder="Action"
//           value={action}
//           onChange={(e) => setAction(e.target.value)}
//         />
//         <button
//           disabled={loading || !requestId.trim() || !action.trim()}
//           onClick={() =>
//             sendEvent("workflow/start", { requestId, action })
//           }
//         >
//           Start Workflow
//         </button>
//         <button
//           disabled={loading || !requestId.trim()}
//           onClick={() =>
//             sendEvent("workflow/approval", {
//               requestId,
//               approved: true,
//             })
//           }
//         >
//           Approve
//         </button>
//         <button
//           disabled={loading || !requestId.trim()}
//           onClick={() =>
//             sendEvent("workflow/approval", {
//               requestId,
//               approved: false,
//               reason: "Request rejected from frontend",
//             })
//           }
//         >
//           Reject
//         </button>
//       </section>

//       <section>
//         <h2>Reminder</h2>
//         <input
//           placeholder="Reminder message"
//           value={reminderMessage}
//           onChange={(e) => setReminderMessage(e.target.value)}
//         />
//         <input
//           type="number"
//           min="1"
//           placeholder="Delay in minutes"
//           value={delayMinutes}
//           onChange={(e) => setDelayMinutes(e.target.value)}
//         />
//         <button
//           disabled={
//             loading || !reminderMessage.trim() ||
//             !delayMinutes || Number(delayMinutes) < 1
//           }
//           onClick={() =>
//             sendEvent("reminder/schedule", {
//               message: reminderMessage,
//               delayMinutes: Number(delayMinutes),
//             })
//           }
//         >
//           Schedule Reminder
//         </button>
//       </section>

//       <section>
//         <h2>Workflow Output</h2>
//         <pre>{output || "Results will appear here..."}</pre>
//       </section>
//     </main>
//   );
// }




"use client";

import { useState } from "react";

export default function Home() {
  const [email, setEmail] = useState("");
  const [emails, setEmails] = useState("");
  const [requestId, setRequestId] = useState("");
  const [action, setAction] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [delayMinutes, setDelayMinutes] = useState("1");

  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);

  async function watchWorkflow(eventId: string) {
    setOutput("Event accepted. Waiting for workflow to finish...");

    try {
      while (true) {
        await new Promise((resolve) => setTimeout(resolve, 1500));

        const response = await fetch(
          `/api/events?eventId=${encodeURIComponent(eventId)}`,
          { cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Could not retrieve workflow result");
        }

        if (result.status === "Completed") {
          setOutput(
            JSON.stringify(
              {
                status: result.status,
                output: result.output,
              },
              null,
              2
            )
          );
          return;
        }

        if (
          result.status === "Failed" ||
          result.status === "Cancelled"
        ) {
          setOutput(
            JSON.stringify(
              {
                status: result.status,
                error: result.error,
                output: result.output,
              },
              null,
              2
            )
          );
          return;
        }

        setOutput(
          `Workflow status: ${result.status || "Pending"}\nWaiting for the final result...`
        );
      }
    } catch (error) {
      setOutput(
        error instanceof Error ? error.message : "Something went wrong"
      );
    }
  }

  async function sendEvent(name: string, data: object) {
    setLoading(true);
    setOutput("Sending event to Inngest...");

    try {
      const response = await fetch("/api/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, data }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Request failed");
      }

      if (name === "workflow/approval") {
        setOutput("Approval response sent. Waiting for the workflow to finish...");
        return;
      }

      if (!result.eventId) {
        throw new Error("Inngest did not return an event ID");
      }

      void watchWorkflow(result.eventId);
    } catch (error) {
      setOutput(
        error instanceof Error ? error.message : "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>Inngest Workflows</h1>
      <p>Test and manage your AI agent workflows.</p>

      <section>
        <h2>Email Validation</h2>
        <input
          type="email"
          placeholder="Enter email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button
          disabled={loading || !email}
          onClick={() => sendEvent("data/validate", { email })}
        >
          Validate Email
        </button>
      </section>

      <section>
        <h2>Data Processor</h2>
        <p>Fetch, transform, and save sample user data.</p>
        <button
          disabled={loading}
          onClick={() =>
            sendEvent("data/process", { source: "frontend" })
          }
        >
          Process Data
        </button>
      </section>

      <section>
        <h2>Email Sender</h2>
        <textarea
          placeholder="Enter email addresses, separated by commas"
          value={emails}
          onChange={(e) => setEmails(e.target.value)}
        />
        <button
          disabled={loading || !emails.trim()}
          onClick={() =>
            sendEvent("email/send", {
              emails: emails
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
            })
          }
        >
          Send Emails
        </button>
      </section>

      <section>
        <h2>Approval Workflow</h2>
        <input
          placeholder="Request ID"
          value={requestId}
          onChange={(e) => setRequestId(e.target.value)}
        />
        <input
          placeholder="Action"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        />
        <button
          disabled={loading || !requestId.trim() || !action.trim()}
          onClick={() =>
            sendEvent("workflow/start", { requestId, action })
          }
        >
          Start Workflow
        </button>
        <button
          disabled={loading || !requestId.trim()}
          onClick={() =>
            sendEvent("workflow/approval", {
              requestId,
              approved: true,
            })
          }
        >
          Approve
        </button>
        <button
          disabled={loading || !requestId.trim()}
          onClick={() =>
            sendEvent("workflow/approval", {
              requestId,
              approved: false,
              reason: "Request rejected from frontend",
            })
          }
        >
          Reject
        </button>
      </section>

      <section>
        <h2>Reminder</h2>
        <input
          placeholder="Reminder message"
          value={reminderMessage}
          onChange={(e) => setReminderMessage(e.target.value)}
        />
        <input
          type="number"
          min="1"
          placeholder="Delay in minutes"
          value={delayMinutes}
          onChange={(e) => setDelayMinutes(e.target.value)}
        />
        <button
          disabled={
            loading ||
            !reminderMessage.trim() ||
            !delayMinutes ||
            Number(delayMinutes) < 1
          }
          onClick={() =>
            sendEvent("reminder/schedule", {
              message: reminderMessage,
              delayMinutes: Number(delayMinutes),
            })
          }
        >
          Schedule Reminder
        </button>
      </section>

      <section>
        <h2>Workflow Output</h2>
        <pre>{output || "Results will appear here..."}</pre>
      </section>
    </main>
  );
}

