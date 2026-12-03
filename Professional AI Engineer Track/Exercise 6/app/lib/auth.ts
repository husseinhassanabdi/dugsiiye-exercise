
// import { betterAuth } from "better-auth";
// import { drizzleAdapter } from "@better-auth/drizzle-adapter";
// import { db } from "@/app/DB/drizzle";

// export const auth = betterAuth({
//   database: drizzleAdapter(db, {
//     provider: "pg",
//   }),

//   emailAndPassword: {
//     enabled: true,
//   },

//   socialProviders: {
//     ...(process.env.GOOGLE_CLIENT_ID &&
//     process.env.GOOGLE_CLIENT_SECRET
//       ? {
//           google: {
//             clientId: process.env.GOOGLE_CLIENT_ID,
//             clientSecret: process.env.GOOGLE_CLIENT_SECRET,
//           },
//         }
//       : {}),
//   },
// });



import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";

import { db } from "@/app/DB/drizzle";
import * as schema from "@/app/DB/auth-schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),

  emailAndPassword: {
    enabled: true,
  },

  socialProviders: {
    ...(process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
  },
});

