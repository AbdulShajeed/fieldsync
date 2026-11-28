import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

// Demo accounts for local development only.
const DEMO_PASSWORD = "fieldsync123";

const users = [
  { email: "admin@fieldsync.dev", name: "Meera Iyer", role: "ADMIN" },
  { email: "arjun@fieldsync.dev", name: "Arjun Rao", role: "TECHNICIAN" },
  { email: "sara@fieldsync.dev", name: "Sara Khan", role: "TECHNICIAN" },
] as const;

// Fake customers around central Bengaluru.
const jobs = [
  { title: "Replace Wi-Fi router", customerName: "Priya Nair", address: "12 Church Street, Bengaluru", lat: 12.9752, lng: 77.6033, priority: "HIGH" },
  { title: "Air conditioner filter service", customerName: "Rohan Mehta", address: "48 Indiranagar 100 Ft Road, Bengaluru", lat: 12.9719, lng: 77.6412, priority: "NORMAL" },
  { title: "Install smart door lock", customerName: "Ananya Das", address: "7 Koramangala 5th Block, Bengaluru", lat: 12.9352, lng: 77.6245, priority: "NORMAL" },
  { title: "Fix leaking kitchen tap", customerName: "Vikram Shetty", address: "221 Jayanagar 4th Block, Bengaluru", lat: 12.9299, lng: 77.5826, priority: "LOW" },
  { title: "Security camera check", customerName: "Fatima Sheikh", address: "3 MG Road, Bengaluru", lat: 12.9756, lng: 77.6066, priority: "HIGH" },
  { title: "Water purifier service", customerName: "Karthik Reddy", address: "90 HSR Layout Sector 2, Bengaluru", lat: 12.9121, lng: 77.6446, priority: "NORMAL" },
  { title: "Install ceiling fan", customerName: "Neha Gupta", address: "15 Malleswaram 8th Cross, Bengaluru", lat: 13.0035, lng: 77.5709, priority: "LOW" },
  { title: "Inverter battery check", customerName: "Imran Ali", address: "64 Whitefield Main Road, Bengaluru", lat: 12.9698, lng: 77.75, priority: "NORMAL" },
] as const;

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await prisma.processedMutation.deleteMany();
  await prisma.job.deleteMany();
  await prisma.user.deleteMany();

  const created = await Promise.all(
    users.map((u) => prisma.user.create({ data: { ...u, passwordHash } })),
  );
  const admin = created[0]!;
  const technicians = created.slice(1);

  const now = Date.now();
  for (const [i, job] of jobs.entries()) {
    await prisma.job.create({
      data: {
        ...job,
        description: "Customer will be home after 10 AM. Call before arriving.",
        customerPhone: `+91 90000 0000${i}`,
        // Spread jobs across today and the next few days.
        scheduledAt: new Date(now + (i - 1) * 4 * 60 * 60 * 1000),
        assigneeId: technicians[i % technicians.length]!.id,
        createdById: admin.id,
      },
    });
  }

  console.log(`Seeded ${created.length} users and ${jobs.length} jobs.`);
  console.log(`Sign in with any of these and the password "${DEMO_PASSWORD}":`);
  for (const u of users) console.log(`  ${u.role.padEnd(10)} ${u.email}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
