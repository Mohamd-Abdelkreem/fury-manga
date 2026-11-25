async (page) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("http://localhost:3107/dashboard");
  await page.getByRole("button", { name: "تسجيل الخروج", exact: true }).click();
  await page.waitForURL("**/auth/login");
  await page
    .getByRole("textbox", { name: "البريد الإلكتروني", exact: true })
    .fill("reader-a@p07.example.test");
  await page
    .getByRole("textbox", { name: "كلمة المرور", exact: true })
    .fill("Disposable-reader-123!");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.includes("/auth/login"));
  return { actor: "reader-a" };
};
