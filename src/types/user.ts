import { z } from "zod";

// The four roles from the pre-build pack (section 4). "public" needs no account.
export const Role = z.enum(["lab_tech", "regional_staff", "national_admin"]);
export type Role = z.infer<typeof Role>;

// Stored at users/{uid}. Created by an admin for now.
export const UserProfile = z.object({
  name: z.string().min(1),
  role: Role,
  siteId: z.string().nullable(), // null for national admins
  phone: z.string().optional(),
});
export type UserProfile = z.infer<typeof UserProfile>;
