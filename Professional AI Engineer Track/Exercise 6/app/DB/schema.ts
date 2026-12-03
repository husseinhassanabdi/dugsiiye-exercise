
import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  real,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

// Conversations
export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("New Conversation"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("conversations_user_id_idx").on(table.userId)]
);

// Chat messages
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    toolUsed: text("tool_used"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("messages_conversation_id_idx").on(table.conversationId)]
);

// Movies
export const movies = pgTable(
  "movies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    imdbID: text("imdb_id").notNull().unique(),
    title: text("title").notNull(),
    year: integer("year").notNull(),
    genre: text("genre").array().notNull().default(sql`'{}'::text[]`),
    rating: real("rating"),
    director: text("director"),
    description: text("description"),
    poster: text("poster"),
    runtime: text("runtime"),
    cast: text("cast").array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  }
);

// Movie reviews
export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    movieId: uuid("movie_id")
      .notNull()
      .references(() => movies.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: real("rating").notNull(),
    comment: text("comment").notNull(),
    date: timestamp("date").defaultNow().notNull(),
  },
  (table) => [
    index("reviews_movie_id_idx").on(table.movieId),
    index("reviews_user_id_idx").on(table.userId),
  ]
);

// Dad jokes
export const jokes = pgTable("jokes", {
  id: uuid("id").defaultRandom().primaryKey(),
  joke: text("joke").notNull(),
  category: text("category").notNull().default("dad"),
  source: text("source").notNull().default("icanhazdadjoke"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Generated images
export const generatedImages = pgTable(
  "generated_images",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    prompt: text("prompt").notNull(),
    imageUrl: text("image_url").notNull(),
    model: text("model"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("generated_images_user_id_idx").on(table.userId)]
);
