import { actionJson } from "@/lib/action-headers";

export function GET() {
  return actionJson({
    rules: [{ pathPattern: "/api/actions/**", apiPath: "/api/actions/**" }],
  });
}

export function OPTIONS() {
  return actionJson({ ok: true });
}
