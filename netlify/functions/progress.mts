import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import { getUser } from "@netlify/identity";

export default async (req: Request) => {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = getStore("dsa-tracker-progress");

  if (req.method === "GET") {
    const progress = (await store.get(user.id, { type: "json" })) ?? {};
    return Response.json({
      progress,
      user: {
        id: user.id,
        email: user.email,
        name: user.user_metadata?.full_name || "",
      },
    });
  }

  if (req.method === "PUT") {
    let body: { progress?: unknown };
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const progress = body?.progress;
    if (!progress || typeof progress !== "object" || Array.isArray(progress)) {
      return Response.json({ error: "progress must be an object" }, { status: 400 });
    }

    await store.setJSON(user.id, progress, {
      metadata: {
        email: user.email || "",
        updatedAt: new Date().toISOString(),
      },
    });

    return Response.json({ ok: true });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/progress",
  method: ["GET", "PUT"],
};
