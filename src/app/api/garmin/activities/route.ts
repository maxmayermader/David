import { owner } from "@/lib/server/owner-routes";

export const GET = (req: Request) => owner.activities(req);
