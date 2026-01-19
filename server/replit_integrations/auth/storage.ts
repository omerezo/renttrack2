import { users, type User, type UpsertUser, type UserRole } from "@shared/models/auth";
import { db } from "../../db";
import { eq, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";

// Interface for auth storage operations
export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(userData: { username: string; password: string; firstName?: string; lastName?: string; email?: string; role?: UserRole }): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUserRole(id: string, role: UserRole): Promise<User | undefined>;
  updateUserPassword(id: string, password: string): Promise<User | undefined>;
  deleteUser(id: string): Promise<boolean>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async updateUserRole(id: string, role: UserRole): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async updateUserPassword(id: string, password: string): Promise<User | undefined> {
    const hashedPassword = await bcrypt.hash(password, 10);
    const [user] = await db
      .update(users)
      .set({ password: hashedPassword, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async deleteUser(id: string): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return true;
  }

  async createUser(userData: { username: string; password: string; firstName?: string; lastName?: string; email?: string; role?: UserRole }): Promise<User> {
    const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(users);
    const isFirstUser = Number(countResult?.count || 0) === 0;

    const hashedPassword = await bcrypt.hash(userData.password, 10);

    const [user] = await db
      .insert(users)
      .values({
        username: userData.username,
        password: hashedPassword,
        firstName: userData.firstName,
        lastName: userData.lastName,
        email: userData.email,
        role: isFirstUser ? "admin" : (userData.role || "viewer")
      })
      .returning();
    return user;
  }
}

export const authStorage = new AuthStorage();
