

// // "use client";

// // import Link from "next/link";
// // import { useEffect, useState } from "react";

// // type Conversation = {
// //   _id: string;
// //   title: string;
// // };

// // export default function ChatHistory() {
// //   const [conversations, setConversations] = useState<Conversation[]>([]);
// //   const [loading, setLoading] = useState(true);

// //   useEffect(() => {
// //     async function fetchConversations() {
// //       try {
// //         const response = await fetch("/api/conversations");

// //         if (!response.ok) {
// //           throw new Error("Failed to load conversations");
// //         }

// //         const data = await response.json();
// //         setConversations(data.conversations ?? []);
// //       } catch (error) {
// //         console.error("Conversation history error:", error);
// //       } finally {
// //         setLoading(false);
// //       }
// //     }

// //     fetchConversations();
// //   }, []);

// //   return (
// //     <div className="mt-6 flex-1 overflow-y-auto">
// //       <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
// //         Recent Chats
// //       </h2>

// //       {loading ? (
// //         <p className="text-sm text-gray-500">Loading chats...</p>
// //       ) : conversations.length === 0 ? (
// //         <p className="text-sm text-gray-500">No conversations yet.</p>
// //       ) : (
// //         <div className="flex flex-col gap-1">
// //           {conversations.map((conversation) => (
// //             <Link
// //               key={conversation._id}
// //               href={`/workspace/chat/${conversation._id}`}
// //               className="truncate rounded-lg px-3 py-2 text-sm text-gray-300 hover:bg-gray-800 hover:text-white"
// //             >
// //               {conversation.title}
// //             </Link>
// //           ))}
// //         </div>
// //       )}
// //     </div>
// //   );
// // }



// "use client";

// import Link from "next/link";
// import { useEffect, useState } from "react";
// import { usePathname } from "next/navigation";

// type Conversation = {
//   _id: string;
//   title: string;
// };

// export default function ChatHistory() {
//   const [conversations, setConversations] = useState<Conversation[]>([]);
//   const [loading, setLoading] = useState(true);
//   const pathname = usePathname();

//   async function fetchConversations() {
//     try {
//       const response = await fetch("/api/conversations");

//       if (!response.ok) {
//         throw new Error("Failed to load conversations");
//       }

//       const data = await response.json();
//       setConversations(data.conversations ?? []);
//     } catch (error) {
//       console.error("Conversation history error:", error);
//     } finally {
//       setLoading(false);
//     }
//   }

//   useEffect(() => {
//     fetchConversations();

//     function handleUpdate() {
//       fetchConversations();
//     }

//     window.addEventListener("conversations-updated", handleUpdate);

//     return () => {
//       window.removeEventListener("conversations-updated", handleUpdate);
//     };
//   }, []);

//   useEffect(() => {
//     fetchConversations();
//   }, [pathname]);

//   return (
//     <div className="mt-4 flex-1 overflow-y-auto">
//       {loading ? (
//         <p className="text-sm text-gray-400">Loading chats...</p>
//       ) : conversations.length === 0 ? (
//         <p className="text-sm text-gray-400">No conversations yet.</p>
//       ) : (
//         <div className="flex flex-col gap-1">
//           {conversations.map((conversation) => (
//             <Link
//               key={conversation._id}
//               href={`/workspace/chat/${conversation._id}`}
//               className={`truncate rounded-lg px-3 py-2 text-sm transition ${
//                 pathname === `/workspace/chat/${conversation._id}`
//                   ? "bg-gray-100 text-gray-900"
//                   : "text-gray-700 hover:bg-gray-100"
//               }`}
//             >
//               {conversation.title}
//             </Link>
//           ))}
//         </div>
//       )}
//     </div>
//   );
// }




"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type Conversation = {
  id: string;
  title: string;
};

export default function ChatHistory() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();

  useEffect(() => {
    async function fetchConversations() {
      try {
        const response = await fetch("/api/auth/conversations");

        if (!response.ok) {
          throw new Error("Failed to load conversations");
        }

        const data = await response.json();
        setConversations(data.conversations ?? []);
      } catch (error) {
        console.error("Conversation history error:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchConversations();

    function handleUpdate() {
      fetchConversations();
    }

    window.addEventListener("conversations-updated", handleUpdate);

    return () => {
      window.removeEventListener("conversations-updated", handleUpdate);
    };
  }, [pathname]);

  return (
    <div className="mt-4 flex-1 overflow-y-auto">
      {loading ? (
        <p className="text-sm text-gray-400">Loading chats...</p>
      ) : conversations.length === 0 ? (
        <p className="text-sm text-gray-400">No conversations yet.</p>
      ) : (
        <div className="flex flex-col gap-1">
          {conversations.map((conversation) => (
            <Link
              key={conversation.id}
              href={`/workspace/chat/${conversation.id}`}
              className={`truncate rounded-lg px-3 py-2 text-sm transition ${
                pathname === `/workspace/chat/${conversation.id}`
                  ? "bg-gray-100 text-gray-900"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              {conversation.title}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
