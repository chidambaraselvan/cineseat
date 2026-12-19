import { render, screen } from "@testing-library/react";
import { FilmPoster } from "@/components/film-poster";

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => <img {...props} />,
}));

describe("FilmPoster", () => {
  it("renders an accessible poster for a multi-word film", () => {
    render(<FilmPoster film="Dune Part Two" />);
    expect(screen.getByRole("img", { name: "Dune Part Two poster" })).toBeInTheDocument();
  });

  it("renders an accessible poster for a single-word film", () => {
    render(<FilmPoster film="Interstellar" />);
    expect(screen.getByRole("img", { name: "Interstellar poster" })).toBeInTheDocument();
  });
});
