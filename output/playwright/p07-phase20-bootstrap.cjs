async (page) => {
  await page.goto("http://localhost:3107/auth/login");
  await page
    .getByRole("textbox", { name: "البريد الإلكتروني", exact: true })
    .fill("reader-a@p07.example.test");
  await page
    .getByRole("textbox", { name: "كلمة المرور", exact: true })
    .fill("Disposable-reader-123!");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.includes("/auth/login"));
  return { version: page.context().browser().version(), actor: "reader-a" };
};
