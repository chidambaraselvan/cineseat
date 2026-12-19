/** @jest-environment node */

import { auth, signIn, signOut } from "@/auth";
import { AuthButtons } from "@/components/auth-buttons";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("@/auth", () => ({
  AUTH_PROVIDER_ID: "google",
  auth: jest.fn(),
  signIn: jest.fn(),
  signOut: jest.fn(),
}));

const authMock = auth as jest.Mock;
const signInMock = signIn as jest.Mock;
const signOutMock = signOut as jest.Mock;

describe("AuthButtons", () => {
  beforeEach(() => {
    authMock.mockReset();
    signInMock.mockReset();
    signOutMock.mockReset();
  });

  it("shows sign-in for a signed-out visitor", async () => {
    authMock.mockResolvedValue({ user: {} });
    const element = await AuthButtons();
    const html = renderToStaticMarkup(element);
    expect(html).toContain("Sign in with Google");
    expect(html).not.toContain("Sign out");
    const signInAction = (element as React.ReactElement<{ action: () => Promise<void> }>).props.action;
    await signInAction();
    expect(signInMock).toHaveBeenCalledWith("google", { redirectTo: "/" });
  });

  it("shows the signed-in email and sign-out control", async () => {
    authMock.mockResolvedValue({ user: { email: "guest@example.com" } });
    const element = await AuthButtons();
    const html = renderToStaticMarkup(element);
    expect(html).toContain("Signed in as guest@example.com");
    expect(html).toContain("Sign out");
    const wrapper = element as React.ReactElement<{ children: React.ReactNode }>;
    const forms = wrapper.props.children as React.ReactElement[];
    const signOutAction = (forms[1] as React.ReactElement<{ action: () => Promise<void> }>).props.action;
    await signOutAction();
    expect(signOutMock).toHaveBeenCalledWith({ redirectTo: "/" });
  });
});
