// // import ChatHistory from "./ChatHistory";


// // "use client";

// // import Link from "next/link";
// // import { useState } from "react";

// // export default function Sidebar() {
// //   const [collapsed, setCollapsed] = useState(false);

// //   return (
// //     <aside
// //       className={`${
// //         collapsed ? "w-20" : "w-64"
// //       } flex min-h-screen flex-col border-r border-gray-800 bg-gray-900 p-4 transition-all duration-300`}
// //     >
// //       {/* Sidebar header */}
// //       <div className="mb-8 flex items-center justify-between">
// //         {!collapsed && (
// //           <h1 className="text-xl font-bold">AI Workspace</h1>
// //         )}

// //         <button
// //           onClick={() => setCollapsed(!collapsed)}
// //           className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-white"
// //           title="Toggle sidebar"
// //         >
// //           ☰
// //         </button>
// //       </div>

// //       {/* New chat */}
// //       <Link
// //         href="/workspace/chat"
// //         className="mb-6 rounded-lg bg-white px-3 py-3 text-center text-sm font-medium text-black hover:bg-gray-200"
// //       >
// //         {collapsed ? "+" : "+ New Chat"}
// //       </Link>

// //       {/* Navigation */}
// //       <nav className="flex flex-col gap-2">
// //         <SidebarLink
// //           href="/workspace/dashboard"
// //           label="Dashboard"
// //           icon="⌂"
// //           collapsed={collapsed}
// //         />

// //         <SidebarLink
// //           href="/workspace/images"
// //           label="Image Generation"
// //           icon="▧"
// //           collapsed={collapsed}
// //         />

// //         <SidebarLink
// //           href="/workspace/movies"
// //           label="Movies"
// //           icon="🎬"
// //           collapsed={collapsed}
// //         />

// //         <SidebarLink
// //           href="/workspace/jokes"
// //           label="Dad Jokes"
// //           icon="😂"
// //           collapsed={collapsed}
// //         />

// //         <SidebarLink
// //           href="/workspace/settings"
// //           label="Settings"
// //           icon="⚙"
// //           collapsed={collapsed}
// //         />
// //       </nav>

// //        // Chat history
// //       {!collapsed && <ChatHistory />}

// //       {/* Bottom section */}
// //       <div className="mt-auto border-t border-gray-800 pt-4">
// //         <p className="text-xs text-gray-500">
// //           {!collapsed && "AI Workspace"}
// //         </p>
// //       </div>
// //     </aside>
// //   );
// // }

// // function SidebarLink({
// //   href,
// //   label,
// //   icon,
// //   collapsed,
// // }: {
// //   href: string;
// //   label: string;
// //   icon: string;
// //   collapsed: boolean;
// // }) {
// //   return (
// //     <Link
// //       href={href}
// //       title={collapsed ? label : undefined}
// //       className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-gray-300 hover:bg-gray-800 hover:text-white"
// //     >
// //       <span>{icon}</span>
// //       {!collapsed && <span>{label}</span>}
// //     </Link>
// //   );
// // }



// "use client";

// import Link from "next/link";
// import { useState } from "react";
// import ChatHistory from "./ChatHistory";

// export default function Sidebar() {
//   const [collapsed, setCollapsed] = useState(false);

//   return (
//     <aside
//       className={`${
//         collapsed ? "w-20" : "w-64"
//       } flex min-h-screen flex-col border-r border-[#e8e8e2] bg-white p-4 transition-all duration-200`}
//     >
//       <div className="mb-8 flex items-center justify-between">
//         {!collapsed && (
//           <h1 className="text-lg font-semibold tracking-tight">
//             AI Workspace
//           </h1>
//         )}

//         <button
//           onClick={() => setCollapsed(!collapsed)}
//           className="rounded-md p-2 text-gray-500 hover:bg-gray-100"
//           title="Toggle sidebar"
//         >
//           ☰
//         </button>
//       </div>

//       <Link
//         href="/workspace/chat"
//         className="mb-6 rounded-lg bg-[#315c4b] px-3 py-3 text-center text-sm font-medium text-white transition hover:bg-[#264b3c]"
//       >
//         {collapsed ? "+" : "+ New Chat"}
//       </Link>

//       <nav className="flex flex-col gap-1">
//         <SidebarLink href="/workspace/dashboard" label="Dashboard" icon="⌂" collapsed={collapsed} />
//         <SidebarLink href="/workspace/images" label="Images" icon="▧" collapsed={collapsed} />
//         <SidebarLink href="/workspace/movies" label="Movies" icon="🎬" collapsed={collapsed} />
//         <SidebarLink href="/workspace/jokes" label="Dad Jokes" icon="😂" collapsed={collapsed} />
//         <SidebarLink href="/workspace/settings" label="Settings" icon="⚙" collapsed={collapsed} />
//       </nav>

//       {!collapsed && <ChatHistory />}

//       <div className="mt-auto border-t border-[#e8e8e2] pt-4">
//         {!collapsed && (
//           <p className="text-xs text-gray-400">AI Workspace</p>
//         )}
//       </div>
//     </aside>
//   );
// }

// function SidebarLink({
//   href,
//   label,
//   icon,
//   collapsed,
// }: {
//   href: string;
//   label: string;
//   icon: string;
//   collapsed: boolean;
// }) {
//   return (
//     <Link
//       href={href}
//       title={collapsed ? label : undefined}
//       className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-[#555d55] transition hover:bg-[#f1f4ef] hover:text-[#315c4b]"
//     >
//       <span>{icon}</span>
//       {!collapsed && <span>{label}</span>}
//     </Link>
//   );
// }



"use client";

import { useState } from "react";
import Link from "next/link";
import ChatHistory from "./ChatHistory";

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`${
        collapsed ? "w-20" : "w-64"
      } flex min-h-screen flex-col border-r border-gray-200 bg-white p-4 transition-all duration-200`}
    >
      <div className="mb-8 flex items-center justify-between">
        {!collapsed && (
          <h1 className="text-lg font-semibold text-gray-900">
            AI Workspace
          </h1>
        )}

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="rounded-md p-2 text-gray-500 hover:bg-gray-100"
          title="Toggle sidebar"
        >
          ☰
        </button>
      </div>

      <Link
        href="/workspace/chat"
        className="mb-6 rounded-lg bg-gray-900 px-3 py-3 text-center text-sm font-medium text-white hover:bg-gray-700"
      >
        {collapsed ? "+" : "+ New Chat"}
      </Link>

      {!collapsed && (
        <div className="flex-1">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Chat History
          </p>

          <ChatHistory />
        </div>
      )}

      <div className="mt-auto border-t border-gray-100 pt-4">
        {!collapsed && (
          <p className="text-xs text-gray-400">AI Workspace</p>
        )}
      </div>
    </aside>
  );
}
