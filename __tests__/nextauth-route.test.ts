/** @jest-environment node */

import { handlers } from "@/auth";
import { GET, POST, runtime } from "@/app/api/auth/[...nextauth]/route";

jest.mock("@/auth", () => ({
  handlers: {
    GET: jest.fn(() => new Response("GET handled")),
    POST: jest.fn(() => new Response("POST handled")),
  },
}));

describe("NextAuth route exports", () => {
  it("exports the configured handlers for both methods on the Node runtime", async () => {
    expect(runtime).toBe("nodejs");
    expect(GET).toBe(handlers.GET);
    expect(POST).toBe(handlers.POST);
    const request = new Request("http://localhost/api/auth/session") as never;
    expect(await GET(request)).toBeInstanceOf(Response);
    expect(await POST(request)).toBeInstanceOf(Response);
  });
});
