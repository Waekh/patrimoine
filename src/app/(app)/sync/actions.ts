"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { acceptExcel } from "@/lib/excel/sync";
import { requireSession } from "@/lib/security/session";

export async function acceptImport(_: unknown, form: FormData): Promise<{ error?: string }> {
  await requireSession();
  const hash = z.string().regex(/^[a-f0-9]{64}$/).parse(form.get("hash"));
  const result = await acceptExcel(hash);
  if (!result.ok) return { error: result.error };
  revalidatePath("/", "layout");
  redirect("/sync?imported=1");
}
