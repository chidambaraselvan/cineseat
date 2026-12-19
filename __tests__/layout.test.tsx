/** @jest-environment node */

import RootLayout from "@/app/layout";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("@/components/axe-init", () => ({ AxeInit: () => <span data-testid="axe-init" /> }));

describe("RootLayout", () => {
  it("provides document language, skip link, site header, and main landmark", () => {
    const html = renderToStaticMarkup(
      <RootLayout><p>Page content</p></RootLayout>,
    );
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('href="#main"');
    expect(html).toContain("Skip to main content");
    expect(html).toContain("CineSeat");
    expect(html).toContain('<main id="main"><p>Page content</p></main>');
    expect(html).toContain("data-testid=\"axe-init\"");
  });
});
