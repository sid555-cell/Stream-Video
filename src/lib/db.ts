import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prismaClientSingleton = () => {
  return new PrismaClient();
};

declare global {
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>;
}

export const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma;
}

// Automatically seed admin credentials from environment if table is empty
async function seedAdmin() {
  try {
    const adminCount = await prisma.admin.count();
    if (adminCount === 0) {
      const username = process.env.ADMIN_USERNAME || 'admin';
      const password = process.env.ADMIN_PASSWORD || 'adminpassword';
      const passwordHash = await bcrypt.hash(password, 10);
      
      // Use upsert to handle concurrent inserts safely (e.g. during static page generation builds)
      await prisma.admin.upsert({
        where: { username },
        update: {}, // do nothing if already exists
        create: {
          username,
          passwordHash,
        },
      });
      console.log(`[Database Seed] Ensured admin account exists: "${username}"`);
    }
  } catch (error: any) {
    // Ignore unique constraint error if another concurrent worker inserted it first
    if (error.code === 'P2002') {
      return;
    }
    console.error('[Database Seed] Failed to seed default admin:', error);
  }
}

// Invoke seeding asynchronously on database load
seedAdmin();
