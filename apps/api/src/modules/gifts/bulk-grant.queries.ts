import { Prisma } from "@fury/database";

type BulkCounts = Readonly<{
  hash: string;
  totalUsers: number;
  excludedCount: number;
  alreadyOwnedCount: number;
  eligibleCount: number;
  sampleUserIds: string[];
}>;

const classifiedRecipients = (giftId: string) => Prisma.sql`
  SELECT u.id, (u.role = 'USER' AND u.status = 'ACTIVE' AND u.email_verified_at IS NOT NULL) AS qualified,
    (g.id IS NOT NULL) AS owned
  FROM users u
  LEFT JOIN gift_grants g ON (g.user_id = u.id AND g.gift_id = ${giftId}::uuid AND g.revoked_at IS NULL)
`;

export const bulkRecipientCounts = async (
  transaction: Prisma.TransactionClient,
  giftId: string,
) => {
  // Hashes use server-generated recipient IDs. XOR gives a fixed-memory, order-independent aggregate.
  const [counts] = await transaction.$queryRaw<[BulkCounts]>`
    WITH recipients AS (${classifiedRecipients(giftId)})
    SELECT ARRAY(SELECT id FROM recipients WHERE qualified AND NOT owned ORDER BY id LIMIT 20) AS "sampleUserIds",
      COUNT(*)::int AS "totalUsers",
      COUNT(*) FILTER (WHERE NOT qualified)::int AS "excludedCount",
      COUNT(*) FILTER (WHERE qualified AND owned)::int AS "alreadyOwnedCount",
      COUNT(*) FILTER (WHERE qualified AND NOT owned)::int AS "eligibleCount",
      COALESCE(
        bit_xor(('x' || encode(sha256(uuid_send(id)), 'hex'))::bit(256))
          FILTER (WHERE qualified AND NOT owned), B'0'::bit(256)
      )::text AS "hash"
    FROM recipients
  `;
  return counts;
};

export const insertBulkTargets = async (
  transaction: Prisma.TransactionClient,
  giftId: string,
  operationId: string,
) => {
  await transaction.$executeRaw`
    INSERT INTO gift_bulk_targets (operation_id, user_id)
    SELECT ${operationId}::uuid, id
    FROM (${classifiedRecipients(giftId)}) recipients
    WHERE qualified AND NOT owned
  `;
};
