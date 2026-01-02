/**
 * Shared Schema Definitions
 *
 * This file defines the database schema using Drizzle ORM for type safety.
 *
 * IMPORTANT: This schema should match your Supabase/PostgreSQL table definitions.
 * For complex features like RLS policies and triggers, use SQL files in the /database folder.
 *
 * Schema Organization:
 * - Table definitions use Drizzle ORM for TypeScript type generation
 * - Zod schemas for runtime validation of inserts/updates
 * - Types exported for use across the app
 */

import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

// ===========================================
// USERS TABLE (Legacy - for server-side auth if needed)
// ===========================================
export const users = pgTable("users", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// ===========================================
// PROFILES TABLE (Matches Supabase profiles table)
// ===========================================
export const profiles = pgTable("profiles", {
  id: varchar("id").primaryKey(), // References auth.users.id
  email: text("email"),
  full_name: text("full_name"),
  job_title: text("job_title"),
  company_name: text("company_name"),
  bio: text("bio"),
  avatar_url: text("avatar_url"),
  linkedin_url: text("linkedin_url"),
  twitter_handle: text("twitter_handle"),
  website_url: text("website_url"),
  phone: text("phone"),
  nex_id: text("nex_id").unique(),
  is_profile_complete: boolean("is_profile_complete").default(false),
  vibe: text("vibe"),
  website_html: text("website_html"),
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
});

export const insertProfileSchema = createInsertSchema(profiles).omit({
  id: true, // ID comes from auth.users
  created_at: true,
  updated_at: true,
  nex_id: true, // Auto-generated
});

export const updateProfileSchema = insertProfileSchema.partial();

export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type UpdateProfile = z.infer<typeof updateProfileSchema>;
export type Profile = typeof profiles.$inferSelect;

// ===========================================
// VALIDATION SCHEMAS
// ===========================================

// Email validation
export const emailSchema = z.string().email("Invalid email address");

// Profile completion validation
export const profileCompletionSchema = z.object({
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  job_title: z.string().min(2, "Job title must be at least 2 characters"),
  company_name: z.string().optional(),
  bio: z.string().max(500, "Bio must be 500 characters or less").optional(),
});
