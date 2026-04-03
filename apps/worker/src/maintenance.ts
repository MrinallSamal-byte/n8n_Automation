import { prisma } from "@automation-platform/db";
import { createLogger } from "@automation-platform/shared";

const logger = createLogger("maintenance");

async function main() {
  const now = new Date();
  const expiredApprovals = await prisma.approval.updateMany({
    where: {
      status: "pending",
      expiresAt: {
        lt: now
      }
    },
    data: {
      status: "expired"
    }
  });

  const oldNotifications = await prisma.notification.deleteMany({
    where: {
      createdAt: {
        lt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      }
    }
  });

  logger.info(
    {
      expiredApprovals: expiredApprovals.count,
      deletedNotifications: oldNotifications.count
    },
    "Maintenance job completed"
  );
}

main()
  .catch((error) => {
    logger.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
