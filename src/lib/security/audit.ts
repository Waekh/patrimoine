import { db } from "@/lib/db";

// Ne jamais y mettre de montant ni de secret : le journal reste lisible en clair.
export function audit(action: string, detail?: string) {
  return db.auditLog.create({ data: { action, detail } });
}
