// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import LoginPage from "../../app/login/page";

const mocks = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_EMAIL_OTP_ENABLED = "true";
  return { next: "", push: vi.fn(), refresh: vi.fn(), signInWithPassword: vi.fn(async () => ({ error: null })) };
});
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams({ next: mocks.next }),
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@/lib/analytics", () => ({ logEvent: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { signInWithPassword: mocks.signInWithPassword } }) }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const orderPath = "/shanghai-arrival-check/order";
const savedOrder = orderPath + "?id=00000000-0000-4000-8000-000000000000";

it("keeps the arrival product clear in login, signup, and email-code modes", () => {
  mocks.next = orderPath;
  render(<LoginPage />);
  expect(screen.getByRole("heading", { name: "Continue to GoEast Arrival Check" })).toBeTruthy();
  expect(screen.getByText(/no charge to submit/i)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
  expect(screen.getByRole("heading", { name: "Continue to GoEast Arrival Check" })).toBeTruthy();
  expect(screen.queryByText(/Oracle consultations/i)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /one-time code instead/ }));
  expect(screen.getByRole("heading", { name: "Continue to GoEast Arrival Check" })).toBeTruthy();
  expect(screen.getByText(/one-time verification code/i)).toBeTruthy();
  expect(mocks.signInWithPassword).not.toHaveBeenCalled();
});

it("preserves the exact saved-order return after password sign-in", async () => {
  mocks.next = savedOrder;
  render(<LoginPage />);
  expect(screen.getByRole("heading", { name: "Continue to GoEast Arrival Check" })).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "buyer@example.test" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "synthetic-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign In", exact: true }));
  await waitFor(() => expect(mocks.push).toHaveBeenCalledWith(savedOrder));
});

it.each(["/consult/iching", orderPath+"-history", "/account?next="+orderPath, "https://example.test"+orderPath])(
  "retains the usual login copy for %s",
  (next) => {
    mocks.next = next;
    render(<LoginPage />);
    expect(screen.getByRole("heading", { name: "Welcome Back" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Continue to GoEast Arrival Check" })).toBeNull();
  },
);

it.each([
  ["/china-travel-cards/hotel", "Continue to Hotel Decision Card"],
  ["/china-travel-cards/itinerary", "Continue to China Itinerary Review"],
])("keeps login about the right trip service and preserves a saved request at %s", async (path, title) => {
  const target = path + "?id=00000000-0000-4000-8000-000000000003";
  mocks.next = target;
  render(<LoginPage />);
  expect(screen.getByRole("heading", { name: title })).toBeTruthy();
  expect(screen.getByText(/nothing is charged at sign-in/i)).toBeTruthy();
  expect(screen.queryByText(/Oracle consultations/i)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /one-time code instead/ }));
  expect(screen.getByRole("heading", { name: title })).toBeTruthy();
  expect(screen.getByText(/one-time verification code/i)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Sign in", exact: true }));
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "buyer@example.test" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "synthetic-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign In", exact: true }));
  await waitFor(() => expect(mocks.push).toHaveBeenCalledWith(target));
});
