import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveWorkspace } from "@/lib/auth";
import { getWorkspaceContacts, withStore } from "@/lib/store";
import type { Contact } from "@/lib/types";
import { generateId, normalizePhone } from "@/lib/utils";

const contactInputSchema = z.object({
  name: z.string().trim().optional(),
  phone: z.string().trim().min(5),
  email: z.string().trim().optional(),
  tags: z.array(z.string().trim()).optional(),
  attributes: z.record(z.string()).optional(),
});

const postSchema = z.union([
  z.object({ contacts: z.array(contactInputSchema).min(1).max(5000) }),
  contactInputSchema,
]);

export async function GET() {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ contacts: getWorkspaceContacts(ws.id) });
}

export async function POST(request: Request) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid contact data" },
        { status: 400 }
      );
    }

    const list = "contacts" in parsed.data ? parsed.data.contacts : [parsed.data];

    const result = await withStore((store) => {
      let added = 0;
      let updated = 0;
      let skipped = 0;
      const now = new Date().toISOString();

      for (const item of list) {
        const phone = normalizePhone(item.phone);
        if (!phone) {
          skipped++;
          continue;
        }
        const existing = store.contacts.find(
          (c) => c.workspaceId === ws.id && c.phone === phone
        );
        if (existing) {
          if (item.name) existing.name = item.name;
          if (item.email !== undefined) existing.email = item.email;
          if (item.tags && item.tags.length > 0) {
            existing.tags = Array.from(new Set([...existing.tags, ...item.tags.filter(Boolean)]));
          }
          if (item.attributes) {
            existing.attributes = { ...existing.attributes, ...item.attributes };
          }
          updated++;
        } else {
          const contact: Contact = {
            id: generateId("cnt"),
            workspaceId: ws.id,
            name: item.name?.trim() || `+${phone}`,
            phone,
            email: item.email?.trim() || undefined,
            tags: (item.tags || []).filter(Boolean),
            attributes: item.attributes || {},
            optedOut: false,
            createdAt: now,
          };
          store.contacts.push(contact);
          added++;
        }
      }
      return { added, updated, skipped };
    });

    return NextResponse.json({
      ...result,
      contacts: getWorkspaceContacts(ws.id),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save contacts" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json()) as {
    id?: string;
    optedOut?: boolean;
    tags?: string[];
    name?: string;
  };
  if (!body.id) {
    return NextResponse.json({ error: "Contact id is required" }, { status: 400 });
  }

  const updated = await withStore((store) => {
    const c = store.contacts.find((item) => item.id === body.id && item.workspaceId === ws.id);
    if (!c) return null;
    if (typeof body.optedOut === "boolean") {
      c.optedOut = body.optedOut;
      c.optedOutAt = body.optedOut ? new Date().toISOString() : undefined;
    }
    if (Array.isArray(body.tags)) {
      c.tags = body.tags.map((t) => t.trim()).filter(Boolean);
    }
    if (typeof body.name === "string" && body.name.trim()) {
      c.name = body.name.trim();
    }
    return c;
  });

  if (!updated) {
    return NextResponse.json({ error: "Contact not found" }, { status: 404 });
  }
  return NextResponse.json({ contact: updated });
}

export async function DELETE(request: Request) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Contact id is required" }, { status: 400 });
  }

  await withStore((store) => {
    store.contacts = store.contacts.filter((c) => !(c.id === id && c.workspaceId === ws.id));
  });
  return NextResponse.json({ ok: true });
}
