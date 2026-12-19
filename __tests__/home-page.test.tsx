/** @jest-environment node */

import Home from "@/app/page";
import { prisma } from "@/lib/prisma";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("@/lib/prisma", () => ({ prisma: { showtime: { findMany: jest.fn() } } }));
jest.mock("@/components/auth-buttons", () => ({ AuthButtons: () => <div>Auth actions</div> }));
jest.mock("@/components/film-poster", () => ({ FilmPoster: ({ film }: { film: string }) => <span>{film} poster</span> }));
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    <a href={href} {...props}>{children}</a>,
}));

const findManyMock = prisma.showtime.findMany as jest.Mock;

describe("home page", () => {
  beforeEach(() => findManyMock.mockReset());

  it("renders showtimes, available-seat counts, and navigation links", async () => {
    findManyMock.mockResolvedValue([{
      id: "show-1", film: "Dune: Part Two", time: new Date("2026-12-19T21:15:00Z"),
      screen: 2, seats: [{ id: "s1" }, { id: "s2" }],
    }]);

    const html = renderToStaticMarkup(await Home());
    expect(html).toContain("What’s playing today");
    expect(html).toContain("Dune: Part Two");
    expect(html).toContain("2 seats free");
    expect(html).toContain('href="/showtimes/show-1"');
  });

  it("shows database setup guidance when the query fails", async () => {
    findManyMock.mockRejectedValue(new Error("database unavailable"));
    const html = renderToStaticMarkup(await Home());
    expect(html).toContain("Database not ready");
    expect(html).toContain("npm run db:migrate");
    expect(html).toContain("npm run db:seed");
  });
});
