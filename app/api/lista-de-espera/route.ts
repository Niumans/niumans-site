import { getDb } from "../../../db";
import { waitlist } from "../../../db/schema";

function result(status: number) {
  return Response.json({ ok: status === 200 }, {
    status, headers: { "Cache-Control": "no-store" }
  });
}

export async function POST(request: Request) {
  const { headers } = request;
  if (headers.get("sec-fetch-site") === "cross-site") return result(403);
  if (headers.get("content-type")?.split(";")[0].trim() !== "application/json") return result(415);
  if (Number(headers.get("content-length")) > 1024) return result(413);

  let email: string;
  try {
    const data = await request.json();
    if (!data || typeof data !== "object" || !("email" in data) || typeof data.email !== "string") return result(400);
    email = data.email.trim().toLowerCase();
  } catch {
    return result(400);
  }
  const [local, domain] = email.split("@");
  if (email.length > 254 || !domain || local.length > 64 ||
      !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+$/.test(email) ||
      local.startsWith(".") || local.endsWith(".") || email.includes("..") ||
      !domain.includes(".") || domain.split(".").some(part => !part || part.length > 63 || part.startsWith("-") || part.endsWith("-"))) {
    return result(400);
  }

  try {
    // A second request gets the same response and keeps the original signup time.
    await getDb().insert(waitlist).values({ email }).onConflictDoNothing().run();
    return result(200);
  } catch {
    return result(503);
  }
}
