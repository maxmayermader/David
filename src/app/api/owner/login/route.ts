import { owner } from "@/lib/server/owner-routes";

export const POST = (req: Request) => owner.login(req);
