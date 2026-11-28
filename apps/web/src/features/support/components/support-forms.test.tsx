import {
  contactSubmissionInputSchema,
  issueSubmissionInputSchema,
} from "@fury/contracts";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import { afterEach, expect, it } from "vitest";
import { ContactForm } from "./ContactForm/ContactForm";
import { IssueReportForm } from "./IssueReportForm/IssueReportForm";
import {
  adminHarness,
  mockAdminTransport,
  restoreAdminAdapter,
  wire,
} from "@/features/admin/test/admin-transport";

afterEach(restoreAdminAdapter);

const input = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("keeps the contact draft and original submission identity after a lost response", async () => {
  const { wrapper } = adminHarness(null);
  const requests: unknown[] = [];
  mockAdminTransport((config) => {
    expect(config.url).toBe("/support/contact");
    expect(config.method).toBe("post");
    requests.push(JSON.parse(String(config.data)) as unknown);
    if (requests.length === 1)
      throw new AxiosError("Response lost", "ERR_NETWORK", config);
    return wire(config, { accepted: true });
  });
  render(<ContactForm />, { wrapper });
  const submit = screen.getByRole("button", { name: "إرسال الطلب" });
  fireEvent.click(submit);
  expect(screen.getAllByRole("alert")).toHaveLength(4);
  expect(requests).toHaveLength(0);
  input("الاسم", "سلمى");
  input("البريد الإلكتروني", "salma@example.com");
  input("الموضوع", "استفسار عن الحساب");
  const message = "هذه رسالة واضحة تتجاوز الحد الأدنى المطلوب للاختبار.";
  input("الرسالة", message);
  fireEvent.click(submit);
  expect(await screen.findByText(/لم يصل تأكيد الاستلام/)).toBeInTheDocument();
  expect(screen.getByLabelText("الرسالة")).toHaveValue(message);
  expect(screen.queryByText("تم استلام رسالتك")).not.toBeInTheDocument();
  fireEvent.click(submit);
  expect(
    await screen.findByRole("heading", { name: "تم استلام رسالتك" }),
  ).toBeInTheDocument();
  expect(requests).toHaveLength(2);
  expect(requests[0]).toMatchObject({
    name: "سلمى",
    email: "salma@example.com",
    subject: "استفسار عن الحساب",
    message,
  });
  expect(requests[1]).toEqual(requests[0]);
  expect(contactSubmissionInputSchema.safeParse(requests[0]).success).toBe(
    true,
  );
});

it("submits the normalized issue details only after its existing fields pass validation", async () => {
  const { wrapper } = adminHarness(null);
  const requests: unknown[] = [];
  mockAdminTransport((config) => {
    expect(config.url).toBe("/support/issues");
    requests.push(JSON.parse(String(config.data)) as unknown);
    return wire(config, { accepted: true });
  });
  const url = "/story/trait-hoarder/chapter/43";
  render(<IssueReportForm initialUrl={url} />, { wrapper });
  expect(
    screen.getByLabelText("رابط الصفحة أو العمل أو الفصل أو التعليق"),
  ).toHaveValue(url);
  const submit = screen.getByRole("button", { name: "إرسال البلاغ" });
  fireEvent.click(submit);
  expect(screen.getByText("اختر نوع المشكلة.")).toBeInTheDocument();
  expect(screen.getByText(/اكتب وصفًا من 30 حرفًا/)).toBeInTheDocument();
  expect(requests).toHaveLength(0);
  input("نوع المشكلة", "broken-image");
  const description =
    "الصورة الثالثة في الفصل لا تظهر بينما بقية الصور تعمل بصورة طبيعية.";
  input("وصف المشكلة", description);
  fireEvent.click(submit);
  await waitFor(() =>
    expect(screen.getByText("تم استلام البلاغ")).toBeInTheDocument(),
  );
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    type: "broken-image",
    url,
    description,
    email: "",
  });
  expect(issueSubmissionInputSchema.safeParse(requests[0]).success).toBe(true);
});
