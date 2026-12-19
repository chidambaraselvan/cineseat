import { render, waitFor } from "@testing-library/react";
import { AxeInit } from "@/components/axe-init";

jest.mock("@axe-core/react", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const axeMock = jest.requireMock("@axe-core/react").default as jest.Mock;
const setNodeEnv = (value: string) => {
  Reflect.set(process.env, "NODE_ENV", value);
};

describe("AxeInit", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    axeMock.mockReset();
    jest.spyOn(console, "info").mockImplementation(() => undefined);
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    setNodeEnv(originalNodeEnv);
    jest.restoreAllMocks();
  });

  it("does not load the checker outside development", () => {
    setNodeEnv("production");
    const { container } = render(<AxeInit />);
    expect(container).toBeEmptyDOMElement();
    expect(axeMock).not.toHaveBeenCalled();
  });

  it("starts axe in development", async () => {
    setNodeEnv("development");
    render(<AxeInit />);

    await waitFor(() => expect(axeMock).toHaveBeenCalledWith(expect.anything(), expect.anything(), 1000));
    expect(console.info).toHaveBeenCalledWith("[axe] accessibility checks running - watch this console.");
  });

  it("contains development checker failures without crashing the component", async () => {
    setNodeEnv("development");
    axeMock.mockImplementation(() => {
      throw new Error("axe init failed");
    });
    render(<AxeInit />);

    await waitFor(() => expect(console.warn).toHaveBeenCalledWith(
      "[axe] dev-only checker did not start:",
      expect.any(Error),
    ));
  });
});
