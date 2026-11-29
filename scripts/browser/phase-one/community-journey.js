async (page) => {
  const web = "http://localhost:31819";
  const api = "http://localhost:41819/api/v1";
  const output = "output/playwright/phase-one-repair";
  const phaseName = "phase-19";
  const phaseExitOutput = `${output}/${phaseName}`;
  const password = "Disposable-reader-123!";
  const browser = page.context().browser();
  const contexts = [];
  const results = [];
  const routeList = [
    ["work-illustrated", "/story/p08-proof-manga"],
    ["work-text", "/story/p08-proof-novel"],
    ["chapter-illustrated", "/story/p08-proof-manga/chapter/1"],
    ["chapter-text", "/story/p08-proof-novel/chapter/2"],
    ["admin-comments", "/admin/comments", "عرض التفاصيل"],
    ["admin-reports", "/admin/reports", "فحص المحتوى وتفاصيل البلاغ"],
  ];
  const check = (condition, description) => {
    if (!condition) throw new Error(description);
  };
  const read = async (response, expected = 200) => {
    const payload = await response.json();
    const code =
      typeof payload.code === "string" && /^[A-Z_]+$/.test(payload.code)
        ? payload.code
        : "unclassified";
    check(
      response.status() === expected,
      `HTTP ${response.status()} (${code}) from ${new URL(response.url()).pathname}, expected ${expected}`,
    );
    return payload.data;
  };
  const login = async (tab, actor, destination = "/auth/login") => {
    await tab.goto(web + destination);
    await tab
      .getByLabel("البريد الإلكتروني", { exact: true })
      .fill(`${actor}@p08.example.test`);
    await tab.getByLabel("كلمة المرور", { exact: true }).fill(password);
    const submitted = tab.waitForResponse(
      (candidate) => candidate.url() === `${api}/auth/login`,
    );
    await tab
      .getByRole("button", { name: "تسجيل الدخول", exact: true })
      .click();
    const session = await read(await submitted);
    await tab.waitForURL((url) => url.pathname !== "/auth/login");
    return session.tokens.accessToken;
  };
  const newSession = async (actor) => {
    const context = await browser.newContext({
      viewport: { width: 1366, height: 900 },
      reducedMotion: "reduce",
    });
    contexts.push(context);
    const tab = await context.newPage();
    tab.setDefaultTimeout(10000);
    const token = actor === undefined ? undefined : await login(tab, actor);
    const request = async (method, path, data) => {
      const csrf = (await context.cookies(api)).find(
        (cookie) => cookie.name === "csrfToken",
      )?.value;
      return tab.request.fetch(api + path, {
        method,
        data,
        headers: {
          Origin: web,
          ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
          ...(csrf === undefined ? {} : { "X-CSRF-Token": csrf }),
        },
      });
    };
    const call = async (method, path, data, status = 200) =>
      read(await request(method, path, data), status);
    return { tab, context, call, request };
  };
  const go = async (tab, path) => {
    const response = await tab.goto(web + path);
    check(response?.status() === 200, `Navigation failed for ${path}`);
  };
  const signOut = async (tab) => {
    await go(tab, "/dashboard");
    await tab
      .getByRole("button", { name: "تسجيل الخروج", exact: true })
      .click();
    await tab.waitForURL((url) => url.pathname === "/auth/login");
  };
  const discussion = (tab, chapter = false) =>
    tab.getByRole("region", {
      name: chapter ? "تعليقات الفصل" : "تعليقات العمل",
      exact: true,
    });
  const composer = (area) => area.getByRole("textbox").first();
  const submitComment = (area) =>
    area.getByRole("button", { name: /^(إضافة تعليق|إرسال تعليق)$/ });
  const card = (area, body) =>
    area.locator("article, li").filter({ hasText: body });
  const write = (tab, method, path) =>
    tab.waitForResponse(
      (response) =>
        response.request().method() === method &&
        new URL(response.url()).pathname === `/api/v1${path}`,
    );
  const post = async (session, route, body) => {
    const [, path] = route;
    await go(session.tab, path);
    const chapter = path.includes("/chapter/");
    const area = discussion(session.tab, chapter);
    await submitComment(area).waitFor();
    await composer(area).fill(body);
    const submitted = session.tab.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        new URL(response.url()).pathname.startsWith(
          "/api/v1/community/works/",
        ) &&
        new URL(response.url()).pathname.endsWith("/comments"),
    );
    await submitComment(area).click();
    await read(await submitted, 201);
    try {
      await area.getByText("نُشر تعليقك.", { exact: true }).waitFor();
    } catch (error) {
      throw new Error(
        `Comment acknowledgement missing on ${path}: ${(await area.getByRole("status").allTextContents()).join(" | ")}`,
        { cause: error },
      );
    }
    await area.getByText(body, { exact: true }).waitFor();
    return area;
  };
  const fileReport = async (session, path, body, commentId, description) => {
    await go(session.tab, path);
    const row = card(discussion(session.tab, path.includes("/chapter/")), body);
    await row.getByRole("button", { name: "إبلاغ", exact: true }).click();
    const reason = row.getByLabel("سبب البلاغ", { exact: true });
    await row.getByLabel("وصف البلاغ").fill(description);
    await row.getByRole("button", { name: "إرسال البلاغ" }).click();
    await row.getByText("اختر سبب البلاغ.", { exact: true }).waitFor();
    check(
      await reason.evaluate((field) => field === document.activeElement),
      "Report validation focus did not move to reason",
    );
    await reason.selectOption("abuse");
    const sent = write(
      session.tab,
      "POST",
      `/community/comments/${commentId}/reports`,
    );
    await row.getByRole("button", { name: "إرسال البلاغ" }).click();
    const receipt = await read(await sent, 201);
    await row.getByText("أُرسل البلاغ للمراجعة.", { exact: true }).waitFor();
    return receipt.reportId;
  };
  const selectReport = async (dialog, actor, id) => {
    await dialog
      .getByRole("button", { name: `فحص بلاغ ${actor} ${id}`, exact: true })
      .click();
    await dialog
      .getByRole("button", { name: "إضافة البلاغ إلى القرار", exact: true })
      .click();
  };
  const findReport = async (session, reportId) => {
    await go(session.tab, "/admin/reports");
    await session.tab
      .getByRole("textbox", { name: "بحث في البلاغات" })
      .fill(reportId);
    const opener = session.tab.getByTitle("فحص المحتوى وتفاصيل البلاغ", {
      exact: true,
    });
    await opener.waitFor();
    await opener.focus();
    await opener.click();
    const dialog = session.tab.getByRole("dialog", { name: "تفاصيل البلاغ" });
    await dialog.getByText(/نص التعليق وقت البلاغ/).waitFor();
    return { dialog, opener };
  };
  const capture = async (tab, mode) => {
    for (const [size, width, height] of [
      ["wide", 1366, 900],
      ["narrow", 390, 844],
    ]) {
      await tab.setViewportSize({ width, height });
      for (const [label, path, dialog] of routeList) {
        await go(tab, path);
        await tab.getByRole("heading", { level: 1 }).first().waitFor();
        if (label.startsWith("chapter"))
          await tab
            .getByRole("heading", { name: "تعليقات الفصل", exact: true })
            .waitFor();
        if (mode !== "before" && label.startsWith("work"))
          await discussion(tab).waitFor();
        if (dialog !== undefined)
          await tab.getByTitle(dialog, { exact: true }).first().waitFor();
        check(
          (await tab.locator("html").getAttribute("dir")) === "rtl",
          `Expected RTL on ${path}`,
        );
        await tab.screenshot({
          path: `${mode === phaseName ? phaseExitOutput : output}/${mode}-${label}-${size}.png`,
          fullPage: true,
          animations: "disabled",
        });
        if (dialog !== undefined) {
          await tab.getByTitle(dialog, { exact: true }).first().click();
          const modal = tab.getByRole("dialog");
          await modal.waitFor();
          if (mode !== "before") {
            await modal
              .getByText(
                label === "admin-comments"
                  ? "نص التعليق الكامل:"
                  : /نص التعليق وقت البلاغ/,
              )
              .waitFor();
            await tab.keyboard.press("Tab");
            check(
              await modal.evaluate((node) =>
                node.contains(document.activeElement),
              ),
              "Dialog focus escaped",
            );
          }
          await tab.screenshot({
            path: `${mode === phaseName ? phaseExitOutput : output}/${mode}-${label}-dialog-${size}.png`,
            fullPage: true,
            animations: "disabled",
          });
        }
      }
    }
  };
  const runInlineReport = async (admin) => {
    const workPath = routeList[0][1];
    const workEndpoint = "/community/works/p08-proof-manga/comments";
    const detailUrl = `${api}/content/catalog/works/p08-proof-manga`;
    const failWork = (route) => route.abort("failed");
    const refocus = async (tab) => {
      await tab.bringToFront();
      const tabTime = await tab.evaluate(() => Date.now());
      await tab.clock.setFixedTime(tabTime + 61_000);
      await tab.evaluate(() =>
        window.dispatchEvent(new Event("visibilitychange")),
      );
    };
    const phaseAuthor = await newSession("p08-phase13-author");
    const phaseReporter = await newSession("p08-phase13-reporter");
    const detachedReporter = phaseReporter;
    const detachedBody = "p08-phase12 report target";
    await post(phaseAuthor, routeList[0], detachedBody);
    const detachedTarget = (
      await phaseAuthor.call("GET", workEndpoint)
    ).items.find(({ body }) => body === detachedBody);
    check(detachedTarget !== undefined, "Expected a persisted report target");
    await go(detachedReporter.tab, workPath);
    const inlineArea = discussion(detachedReporter.tab);
    const inlineCard = card(inlineArea, detachedBody);
    await composer(inlineArea).fill("p08-phase12 unrelated draft");
    await inlineCard
      .getByRole("button", { name: "إبلاغ", exact: true })
      .click();
    await inlineCard.getByLabel("سبب البلاغ").selectOption("spam");
    await inlineCard
      .getByLabel("وصف البلاغ")
      .fill("p08-phase12 original report");
    const filed = Promise.withResolvers();
    const deliverFiling = Promise.withResolvers();
    let filingCount = 0;
    const detachedFilingPath = `/community/comments/${detachedTarget.id}/reports`;
    const holdFiling = async (route) => {
      filingCount++;
      const committed = await route.fetch();
      check(committed.status() === 201, "The original report did not commit");
      filed.resolve(route.request().postDataJSON().commandId);
      await deliverFiling.promise;
      await route.fulfill({ response: committed });
    };
    await detachedReporter.tab.route(api + detachedFilingPath, holdFiling);
    await inlineCard.getByRole("button", { name: "إرسال البلاغ" }).click();
    const originalFilingKey = await filed.promise;
    await detachedReporter.tab.route(detailUrl, failWork);
    await refocus(detachedReporter.tab);
    await inlineArea.waitFor({ state: "hidden" });
    await detachedReporter.tab.unroute(detailUrl, failWork);
    await detachedReporter.tab
      .getByRole("button", { name: "إعادة المحاولة" })
      .click();
    // The parent retry refreshes the server-rendered Work after the client read.
    // Wait for recovery focus on that render before reconciling the receipt.
    await detachedReporter.tab.waitForFunction(() =>
      document.activeElement?.hasAttribute("data-public-catalog-focus"),
    );
    await inlineArea.waitFor();
    deliverFiling.resolve();
    const originalFilingReceipt = write(
      detachedReporter.tab,
      "GET",
      `/community/me/commands/${originalFilingKey}`,
    );
    await inlineArea
      .getByRole("button", { name: "تحقّق من حالة الإجراء" })
      .press("Enter");
    const receipt = await read(await originalFilingReceipt);
    check(
      receipt.state === "committed" &&
        receipt.ack.commandId === originalFilingKey &&
        receipt.ack.commentId === detachedTarget.id,
      "Wrong inline receipt",
    );
    try {
      await inlineArea
        .getByText("أُرسل البلاغ للمراجعة.", { exact: true })
        .waitFor();
    } catch (error) {
      const statuses = await inlineArea.getByRole("status").allTextContents();
      throw new Error(
        `Inline receipt was not announced. Discussion statuses: ${statuses.join(" | ")}`,
        { cause: error },
      );
    }
    await inlineCard.getByLabel("وصف البلاغ").waitFor({ state: "hidden" });
    await inlineArea
      .getByRole("button", { name: "تحقّق من حالة الإجراء" })
      .waitFor({ state: "hidden" });
    check(
      (await composer(inlineArea).inputValue()) ===
        "p08-phase12 unrelated draft",
      "Report recovery cleared the unrelated Work composer draft",
    );
    check(filingCount === 1, "Report recovery replayed the original filing");
    await detachedReporter.tab.waitForFunction(
      () => document.activeElement?.textContent === "أُرسل البلاغ للمراجعة.",
    );
    await detachedReporter.tab.unroute(api + detachedFilingPath, holdFiling);
    const retainedReports = await admin.call(
      "POST",
      "/community/admin/reports/search",
      { commentId: detachedTarget.id },
    );
    check(
      retainedReports.pagination.total === 1,
      "Stored report count differs from the original write",
    );
    results.push(
      "A persisted inline report survives a real same-Work remount and reconciles through its original receipt without clearing another draft",
    );
    return { phaseAuthor, phaseReporter, detachedBody, detachedFilingPath };
  };
  let stage = "startup";
  try {
    if (new URL(page.url()).searchParams.get("p08") === "focused") {
      stage = "focused same-Work report recovery";
      await runInlineReport(await newSession("admin"));
      return { mode: "focused", results };
    }
    if (new URL(page.url()).searchParams.get("p08") === "baseline") {
      const admin = await newSession("admin");
      await capture(admin.tab, "before");
      return { mode: "baseline", screenshots: 16, browser: browser.version() };
    }
    stage = "independent sessions";
    const guest = await newSession();
    const author = await newSession("reader-a");
    const firstReporter = await newSession("reader-b");
    const secondReporter = await newSession("reader-c");
    const lateReporter = await newSession("reader-d");
    const admin = await newSession("admin");
    const otherAdmin = await newSession("admin-b");

    stage = "fresh moderation queues";
    await go(admin.tab, "/admin/comments");
    await admin.tab
      .getByText("لا توجد تعليقات على هذا المحتوى بعد.", { exact: true })
      .waitFor();
    await go(admin.tab, "/admin/reports");
    await admin.tab
      .getByText("لا توجد بلاغات في هذه القائمة بعد.", { exact: true })
      .waitFor();
    results.push("Fresh database shows confirmed empty moderation queues");

    stage = "four persisted discussion targets";
    const bodies = [
      "<em>p08-v5 illustrative work</em>",
      "p08-v5 text work",
      "p08-v5 illustrated chapter",
      "p08-v5 text chapter",
    ];
    const readerWriteURLs = [];
    const inspectReaderWrite = (request) => {
      if (request.method() !== "GET" && request.url().includes("/reader/"))
        readerWriteURLs.push(request.url());
    };
    author.tab.on("request", inspectReaderWrite);
    for (const [index, route] of routeList.slice(0, 4).entries()) {
      const area = await post(author, route, bodies[index]);
      await author.tab.reload();
      await area.getByText(bodies[index], { exact: true }).waitFor();
      if (index < 2)
        check(
          readerWriteURLs.length === 0,
          "A Work discussion caused a reader write",
        );
    }
    author.tab.off("request", inspectReaderWrite);
    await go(guest.tab, "/story/p08-proof-manga");
    const guestArea = discussion(guest.tab);
    await guestArea.getByText(bodies[0], { exact: true }).waitFor();
    check(
      (await guestArea.locator("em").count()) === 0,
      "A markup-shaped comment was rendered as HTML",
    );
    check(
      await guestArea
        .getByRole("link", { name: "سجّل الدخول للمتابعة." })
        .isVisible(),
      "Guest sign-in affordance missing",
    );
    check(
      (await guestArea.getByRole("textbox").count()) === 0,
      "Guest composer exposed",
    );
    await go(guest.tab, "/story/p08-proof-novel/chapter/2");
    await guest.tab.waitForURL((url) => url.pathname === "/auth/login");
    results.push(
      "Four isolated persisted targets, reload, guest privacy, protected Chapter access",
    );

    stage = "report-time snapshot, like and edit";
    const workPath = "/story/p08-proof-manga";
    const workEndpoint = "/community/works/p08-proof-manga/comments";
    const firstWorkComment = (await guest.call("GET", workEndpoint)).items.find(
      (comment) => comment.body === bodies[0],
    );
    check(firstWorkComment !== undefined, "Public Work comment missing");
    const commentId = firstWorkComment.id;
    check(
      !("version" in firstWorkComment) && !("isOwn" in firstWorkComment),
      "Private fields leaked in public projection",
    );
    await go(firstReporter.tab, workPath);
    const likedRow = card(discussion(firstReporter.tab), bodies[0]);
    await likedRow
      .getByRole("button", { name: "إعجاب (0)", exact: true })
      .click();
    await likedRow
      .getByRole("button", { name: "إلغاء الإعجاب (1)", exact: true })
      .waitFor();
    await firstReporter.tab.reload();
    await likedRow
      .getByRole("button", { name: "إلغاء الإعجاب (1)", exact: true })
      .waitFor();
    const report1 = await fileReport(
      firstReporter,
      workPath,
      bodies[0],
      commentId,
      "<b>p08-v5 private report</b>",
    );
    await go(secondReporter.tab, workPath);
    const waitingReport = card(discussion(secondReporter.tab), bodies[0]);
    await waitingReport
      .getByRole("button", { name: "إبلاغ", exact: true })
      .click();
    await waitingReport
      .getByLabel("سبب البلاغ", { exact: true })
      .selectOption("abuse");
    await waitingReport
      .getByLabel("وصف البلاغ", { exact: true })
      .fill("p08-v5 retained reader draft");
    await go(author.tab, workPath);
    const originalRow = card(discussion(author.tab), bodies[0]);
    await originalRow
      .getByRole("button", { name: "تعديل", exact: true })
      .click();
    const edited = "p08-v5 edited current body";
    await originalRow
      .getByRole("textbox", { name: "تعديل التعليق" })
      .fill(edited);
    const editing = write(
      author.tab,
      "PATCH",
      `/community/comments/${commentId}`,
    );
    await originalRow.getByRole("button", { name: "حفظ التعديل" }).click();
    const editedReceipt = await read(await editing);
    await discussion(author.tab)
      .getByText("حُفظ تعديلك.", { exact: true })
      .waitFor();
    await discussion(author.tab).getByText(edited, { exact: true }).waitFor();

    const staleFiling = write(
      secondReporter.tab,
      "POST",
      `/community/comments/${commentId}/reports`,
    );
    await waitingReport
      .getByRole("button", { name: "إرسال البلاغ", exact: true })
      .click();
    check(
      (await staleFiling).status() === 409,
      "A report on the old text revision was accepted",
    );
    const secondDiscussion = discussion(secondReporter.tab);
    await secondDiscussion
      .getByText("تغيّر التعليق أو البلاغ. راجع أحدث نسخة قبل التأكيد.", {
        exact: true,
      })
      .waitFor();
    check(
      (await secondDiscussion
        .getByLabel("وصف البلاغ", { exact: true })
        .inputValue()) === "p08-v5 retained reader draft",
      "Stale comment report lost its draft",
    );
    const updatedRow = card(secondDiscussion, edited);
    await updatedRow.getByRole("button", { name: "راجعت أحدث نسخة" }).click();
    check(
      await updatedRow
        .getByRole("button", { name: "إرسال البلاغ" })
        .isEnabled(),
      "Reviewing the revised comment did not release the report draft",
    );
    results.push(
      "Persisted like, report-time snapshot, edit and stale report draft retention",
    );

    stage = "cross-page reviewed set";
    for (let index = 0; index < 7; index++) {
      const comment = (
        await lateReporter.call(
          "GET",
          "/community/me/works/p08-proof-manga/comments",
        )
      ).items.find((row) => row.id === commentId);
      check(
        comment.version === editedReceipt.version,
        "Fixture read did not observe the acknowledged comment revision",
      );
      const filed = await lateReporter.call(
        "POST",
        `/community/comments/${commentId}/reports`,
        {
          commandId: crypto.randomUUID(),
          reason: "other",
          expectedVersion: comment.version,
        },
        201,
      );
      const current = await admin.call(
        "GET",
        `/community/admin/reports/${filed.reportId}`,
      );
      await admin.call(
        "POST",
        `/community/admin/reports/${filed.reportId}/dismissal`,
        {
          commandId: crypto.randomUUID(),
          expectedVersion: current.report.version,
        },
      );
    }
    const report2 = await fileReport(
      secondReporter,
      workPath,
      edited,
      commentId,
      "p08-v5 second report",
    );
    const { dialog, opener } = await findReport(admin, report2);
    const groupToggle = dialog.getByRole("checkbox", {
      name: "معالجة بلاغات راجعتها",
    });
    check(
      !(await groupToggle.isChecked()),
      "Report detail did not start in single mode",
    );
    await groupToggle.check();
    await selectReport(dialog, "reader-c", report2);
    await dialog.getByRole("button", { name: "الصفحة 2", exact: true }).click();
    await selectReport(dialog, "reader-b", report1);
    check(
      await dialog.getByText(bodies[0], { exact: true }).isVisible(),
      "Report-time snapshot missing",
    );
    check(
      (await dialog.getByText(edited, { exact: true }).count()) >= 1,
      "Distinct retained current text missing",
    );
    check(
      await dialog
        .getByText("<b>p08-v5 private report</b>", { exact: true })
        .isVisible(),
      "Private description was not rendered as plain text",
    );
    const report3 = await fileReport(
      lateReporter,
      workPath,
      edited,
      commentId,
      "p08-v5 late report",
    );
    await dialog
      .getByLabel("ملاحظات المشرف (سجل داخلي):")
      .fill("<b>p08-v5 private note</b>");
    const resolving = write(
      admin.tab,
      "POST",
      `/community/admin/comments/${commentId}/resolutions`,
    );
    await dialog
      .getByRole("button", { name: /تأكيد معالجة.*بلاغات محددة/ })
      .click();
    await read(await resolving);
    await dialog.getByText("حُفظ قرار المراجعة.", { exact: true }).waitFor();
    await admin.tab.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    check(
      await opener.evaluate((node) => node === document.activeElement),
      "Report dialog did not return focus",
    );
    for (const id of [report1, report2]) {
      const record = await admin.call("GET", `/community/admin/reports/${id}`);
      check(
        record.report.status === "resolved",
        "A reviewed report was left open",
      );
    }
    const late = await admin.call("GET", `/community/admin/reports/${report3}`);
    check(
      late.report.status === "open" && late.comment.visibility === "hidden",
      "Invalid late-report or visibility outcome",
    );
    const history = await admin.call(
      "GET",
      `/community/admin/comments/${commentId}/history`,
    );
    check(
      history.items.filter((event) => event.kind === "hide").length === 1,
      "Expected one hide event",
    );
    check(
      history.items.filter((event) => event.kind === "resolve").length === 2,
      "Expected exactly two resolution events",
    );
    check(
      !(await guest.call("GET", workEndpoint)).items.some(
        (row) => row.id === commentId,
      ),
      "Hidden comment remained public",
    );
    results.push(
      "Cross-page explicit reviewed set, later arrival spared, two resolutions and one hide",
    );

    stage = "restore and competing administrator";
    await go(admin.tab, `/admin/comments?commentId=${commentId}`);
    const commentDialog = admin.tab.getByRole("dialog", {
      name: "تفاصيل التعليق",
    });
    await commentDialog
      .getByRole("button", { name: "استعادة التعليق" })
      .click();
    await commentDialog
      .getByText("حُفظ قرار المراجعة.", { exact: true })
      .waitFor();
    const restoredComment = (await guest.call("GET", workEndpoint)).items.find(
      (row) => row.id === commentId,
    );
    check(
      restoredComment?.body === edited &&
        !JSON.stringify(restoredComment).includes("private note"),
      "Public restoration or note privacy failed",
    );
    const otherStaleReport = await fileReport(
      firstReporter,
      workPath,
      edited,
      commentId,
      "p08-v5 competing companion report",
    );
    const stalePrimary = await findReport(admin, report3);
    await stalePrimary.dialog
      .getByRole("checkbox", { name: "معالجة بلاغات راجعتها" })
      .check();
    await selectReport(stalePrimary.dialog, "reader-d", report3);
    await selectReport(stalePrimary.dialog, "reader-b", otherStaleReport);
    await stalePrimary.dialog
      .getByLabel("ملاحظات المشرف (سجل داخلي):")
      .fill("p08-v5 retained decision");
    const competing = await findReport(otherAdmin, report3);
    await competing.dialog
      .getByRole("button", { name: "نقل إلى قيد المراجعة" })
      .click();
    await competing.dialog
      .getByText("حُفظ قرار المراجعة.", { exact: true })
      .waitFor();
    const conflict = write(
      admin.tab,
      "POST",
      `/community/admin/comments/${commentId}/resolutions`,
    );
    await stalePrimary.dialog
      .getByRole("button", { name: /تأكيد معالجة.*بلاغات محددة/ })
      .click();
    check(
      (await conflict).status() === 409,
      "A stale reviewed revision was accepted",
    );
    await stalePrimary.dialog
      .getByText("تغيّر التعليق أو البلاغ. راجع أحدث نسخة قبل التأكيد.", {
        exact: true,
      })
      .waitFor();
    check(
      (await stalePrimary.dialog
        .getByLabel("ملاحظات المشرف (سجل داخلي):")
        .inputValue()) === "p08-v5 retained decision",
      "Stale decision lost its note",
    );
    const unchanged = await admin.call(
      "GET",
      `/community/admin/reports/${report3}`,
    );
    check(
      unchanged.report.status === "under_review" &&
        unchanged.comment.visibility === "visible",
      "Stale decision changed persisted state",
    );
    const companion = await admin.call(
      "GET",
      `/community/admin/reports/${otherStaleReport}`,
    );
    check(
      companion.report.status === "open",
      "Stale grouped decision changed its other member",
    );
    results.push(
      "Restore, competing moderator, stale rollback of both reports, retained Arabic feedback and focus",
    );

    stage = "bounded note and individual dismissal";
    const dismissalDetail = (await findReport(admin, otherStaleReport)).dialog;
    const dismissalNote = dismissalDetail.getByLabel(
      "ملاحظات المشرف (سجل داخلي):",
    );
    const dismissal = dismissalDetail.getByRole("button", {
      name: "رفض البلاغ",
    });
    const dismissalPath = `/community/admin/reports/${otherStaleReport}/dismissal`;
    let dismissalDispatches = 0;
    const countDismissal = async (route) => {
      dismissalDispatches += 1;
      await route.continue();
    };
    await admin.tab.route(api + dismissalPath, countDismissal);
    const oversizedNote = "س".repeat(1001);
    await dismissalNote.fill(oversizedNote);
    await dismissal.click();
    await dismissalDetail
      .getByText("اختصر ملاحظة المشرف إلى ١٠٠٠ حرف أو أقل.")
      .waitFor();
    check(
      dismissalDispatches === 0,
      "An oversized note dispatched a dismissal",
    );
    check(
      (await dismissalNote.inputValue()) === oversizedNote &&
        (await dismissalNote.evaluate(
          (node) => node === document.activeElement,
        )),
      "Oversized note was not retained with field focus",
    );
    const dismissing = write(admin.tab, "POST", dismissalPath);
    await dismissalNote.fill("p08-v5 individual dismissal");
    await dismissal.click();
    await read(await dismissing);
    await dismissalDetail
      .getByText("حُفظ قرار المراجعة.", { exact: true })
      .waitFor();
    await admin.tab.unroute(api + dismissalPath, countDismissal);
    check(
      dismissalDispatches === 1,
      "Individual dismissal did not dispatch exactly once",
    );
    const dismissed = await admin.call(
      "GET",
      `/community/admin/reports/${otherStaleReport}`,
    );
    const stillUnderReview = await admin.call(
      "GET",
      `/community/admin/reports/${report3}`,
    );
    check(
      dismissed.report.status === "dismissed" &&
        stillUnderReview.report.status === "under_review" &&
        stillUnderReview.comment.visibility === "visible",
      "Dismissal changed an unselected report or comment visibility",
    );
    results.push(
      "Oversized moderator note retained with field focus and zero writes, followed by individual dismissal",
    );

    stage =
      "moderator resolution acknowledgement lost and recovered after reload";
    const resolutionHistory = async () => {
      const path = `/community/admin/comments/${commentId}/history`;
      const first = await admin.call("GET", path);
      const events = [...first.items];
      for (
        let historyPage = 2;
        historyPage <= first.pagination.totalPages;
        historyPage += 1
      ) {
        const response = await admin.call("GET", `${path}?page=${historyPage}`);
        events.push(...response.items);
      }
      return events.filter(({ kind }) => kind === "resolve" || kind === "hide");
    };
    const beforeReceipt = await resolutionHistory();
    const decision = (await findReport(admin, report3)).dialog;
    const moderationEndpoint = `${api}/community/admin/comments/${commentId}/resolutions`;
    let resolutionDispatches = 0;
    const lostModerationReply = async (route) => {
      resolutionDispatches += 1;
      const committed = await route.fetch();
      check(committed.status() === 200, "Moderator decision failed to commit");
      await route.abort("connectionreset");
    };
    await admin.tab.route(moderationEndpoint, lostModerationReply);
    await decision
      .getByLabel("ملاحظات المشرف (سجل داخلي):")
      .fill("p08-v5 recovered moderator note");
    await decision.getByRole("button", { name: "تنفيذ المعالجة" }).click();
    await decision
      .getByText("تعذّر تأكيد الإجراء. تحقّق من حالته قبل المحاولة مجددًا.")
      .waitFor();
    await admin.tab.reload();
    const recovered = (await findReport(admin, report3)).dialog;
    await recovered
      .getByRole("button", { name: "تحقّق من حالة الإجراء", exact: true })
      .click();
    await recovered.getByText("حُفظ قرار المراجعة.", { exact: true }).waitFor();
    await admin.tab.unroute(moderationEndpoint, lostModerationReply);
    const afterReceipt = await resolutionHistory();
    const originalIds = new Set(beforeReceipt.map(({ id }) => id));
    const newEvents = afterReceipt.filter(({ id }) => !originalIds.has(id));
    check(
      resolutionDispatches === 1 &&
        newEvents.length === 2 &&
        newEvents.some(
          ({ kind, reportId }) => kind === "resolve" && reportId === report3,
        ) &&
        newEvents.some(({ kind }) => kind === "hide"),
      "Moderator receipt reconciliation replayed or changed the recorded decision",
    );
    results.push(
      "Lost moderator acknowledgement recovered in the original dialog after reload, with one resolution and one hide",
    );
    // Restore visibility for the later read-outage recovery journey.
    const reconciled = await admin.call(
      "GET",
      `/community/admin/comments/${commentId}`,
    );
    await admin.call(
      "PUT",
      `/community/admin/comments/${commentId}/visibility`,
      {
        commandId: crypto.randomUUID(),
        expectedVersion: reconciled.comment.version,
        visibility: "visible",
      },
    );

    stage = "private moderation filters after authority denial";
    await go(admin.tab, "/admin/reports");
    const privateSearch = admin.tab.getByRole("textbox", {
      name: "بحث في البلاغات",
    });
    const privatePhrase = "p08-v5 private search of the previous moderator";
    const moderationSearch = `${api}/community/admin/reports/search`;
    let deniedReads = 0;
    let denialActive = true;
    const observeDenial = async (route) => {
      if (!denialActive) {
        check(
          !route.request().postData()?.includes(privatePhrase),
          "Recovery replayed the private search phrase",
        );
        return route.continue();
      }
      const rejected = await firstReporter.request(
        "POST",
        "/community/admin/reports/search",
        { page: 1 },
      );
      check(
        rejected.status() === 403,
        "Expected a real role denial from the moderation API",
      );
      deniedReads += 1;
      return route.fulfill({ response: rejected });
    };
    await admin.tab
      .getByTitle("فحص المحتوى وتفاصيل البلاغ", { exact: true })
      .first()
      .waitFor();
    await admin.tab.route(moderationSearch, observeDenial);
    await privateSearch.fill(privatePhrase);
    await admin.tab.waitForFunction(() => {
      const search = document.querySelector(
        'input[aria-label="بحث في البلاغات"]',
      );
      return search?.disabled && search.value === "";
    });
    check(deniedReads > 0, "Moderation search did not exercise a role denial");
    denialActive = false;
    const queueRecovery = write(
      admin.tab,
      "POST",
      "/community/admin/reports/search",
    );
    await admin.tab
      .getByRole("button", { name: "إعادة المحاولة", exact: true })
      .click();
    await read(await queueRecovery);
    await admin.tab
      .getByTitle("فحص المحتوى وتفاصيل البلاغ", { exact: true })
      .first()
      .waitFor();
    check(
      (await privateSearch.inputValue()) === "",
      "Reauthorization restored private search text",
    );
    await admin.tab.unroute(moderationSearch, observeDenial);
    results.push(
      "Real moderation authority denial retires private search text and a fresh authorized read recovers the queue",
    );

    stage = "uncertain write recovery and session switch";
    await go(author.tab, "/story/p08-proof-novel");
    const authorArea = discussion(author.tab);
    let attempts = 0;
    const intercepted = `${api}/community/works/p08-proof-novel/comments`;
    const lostResponse = async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      attempts += 1;
      await read(await route.fetch(), 201);
      await route.abort("connectionreset");
    };
    await author.tab.route(intercepted, lostResponse);
    await composer(authorArea).fill("p08-v5 acknowledgement lost");
    await submitComment(authorArea).click();
    await authorArea
      .getByText("تعذّر تأكيد الإجراء. تحقّق من حالته قبل المحاولة مجددًا.", {
        exact: true,
      })
      .waitFor();
    await author.tab.reload();
    const readerReadback = authorArea.getByRole("button", {
      name: "تحقّق من حالة الإجراء",
      exact: true,
    });
    await readerReadback.press("Enter");
    const postedStatus = authorArea.getByText("نُشر تعليقك.", { exact: true });
    await postedStatus.waitFor();
    check(
      await postedStatus.evaluate((node) => node === document.activeElement),
      "Committed reader readback lost keyboard focus",
    );
    check(attempts === 1, "Uncertain write was automatically replayed");
    await author.tab.unroute(intercepted, lostResponse);
    await signOut(author.tab);
    await login(author.tab, "reader-b");
    await go(author.tab, "/story/p08-proof-novel");
    const storedRow = card(
      discussion(author.tab),
      "p08-v5 acknowledgement lost",
    );
    await storedRow
      .getByRole("button", { name: "إبلاغ", exact: true })
      .waitFor();
    check(
      (await storedRow
        .getByRole("button", { name: "تعديل", exact: true })
        .count()) === 0,
      "Account switch carried over ownership",
    );
    results.push(
      "Committed write with lost response, reload readback, zero replay, same-tab account switch",
    );

    stage = "discussion-only failure and explicit closure";
    const failedDiscussionUrl = new URL(
      `${api}/community/works/p08-proof-manga/comments`,
    );
    const publicEndpoint = (url) =>
      url.origin === failedDiscussionUrl.origin &&
      url.pathname === failedDiscussionUrl.pathname;
    const unavailableDiscussion = (route) =>
      route.fulfill({
        status: 503,
        headers: { "access-control-allow-origin": web },
        json: {
          success: false,
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
          message: "Injected discussion outage",
          requestId: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          path: failedDiscussionUrl.pathname,
        },
      });
    await guest.tab.route(publicEndpoint, unavailableDiscussion);
    await go(guest.tab, workPath);
    await discussion(guest.tab)
      .getByText("تعذّر تحميل التعليقات. أعد المحاولة.")
      .waitFor();
    check(
      await guest.tab
        .getByRole("heading", { level: 1, name: "p08-proof-manga" })
        .isVisible(),
      "Discussion outage hid Work details",
    );
    await guest.tab.unroute(publicEndpoint, unavailableDiscussion);
    await discussion(guest.tab)
      .getByRole("button", { name: "إعادة المحاولة" })
      .click();
    await discussion(guest.tab).getByText(edited, { exact: true }).waitFor();
    let beforeCommitAttempts = 0;
    const blockedWrite = async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      beforeCommitAttempts += 1;
      await route.abort("failed");
    };
    await author.tab.route(intercepted, blockedWrite);
    const switchedDiscussion = discussion(author.tab);
    await composer(switchedDiscussion).fill("p08-v5 blocked before submission");
    await submitComment(switchedDiscussion).click();
    await switchedDiscussion
      .getByText("تعذّر تأكيد الإجراء. تحقّق من حالته قبل المحاولة مجددًا.", {
        exact: true,
      })
      .waitFor();
    await author.tab.reload();
    const closeAttempt = switchedDiscussion.getByRole("button", {
      name: "أغلق المحاولة السابقة",
      exact: true,
    });
    await closeAttempt.focus();
    await closeAttempt.press("Enter");
    const closedStatus = switchedDiscussion.getByText(
      "أُغلقت المحاولة دون تنفيذ. راجع المدخلات ثم أرسل إجراءً جديدًا إذا أردت.",
      { exact: true },
    );
    await closedStatus.waitFor();
    check(
      await closedStatus.evaluate((node) => node === document.activeElement),
      "Closing the attempt lost keyboard focus",
    );
    check(
      beforeCommitAttempts === 1,
      "Blocked write was replayed during closure",
    );
    check(
      (await switchedDiscussion
        .getByText("p08-v5 blocked before submission", { exact: true })
        .count()) === 0,
      "Closed attempt appeared as a persisted comment",
    );
    await author.tab.unroute(intercepted, blockedWrite);
    results.push(
      "Discussion-only outage and retry, unconfirmed write explicitly closed after reload",
    );

    stage = "owner deletion";
    await signOut(author.tab);
    await login(author.tab, "reader-a");
    await go(author.tab, "/story/p08-proof-novel");
    await card(discussion(author.tab), "p08-v5 acknowledgement lost")
      .getByRole("button", { name: "حذف", exact: true })
      .click();
    await discussion(author.tab)
      .getByText("حُذف تعليقك.", { exact: true })
      .waitFor();
    await author.tab.reload();
    await discussion(author.tab)
      .getByText(bodies[1], { exact: true })
      .waitFor();
    check(
      (await discussion(author.tab)
        .getByText("p08-v5 acknowledgement lost", { exact: true })
        .count()) === 0,
      "Owner-deleted text survived reload",
    );
    results.push("Owner deletion, acknowledged feedback and reload");

    stage = "second-viewer lifecycle on each discussion target";
    const lifecycleBodies = routeList
      .slice(0, 4)
      .map(([label]) => `p08-phase7 ${label}`);
    const [illustratedChapter, textChapter] = await Promise.all([
      author.call("GET", "/reader/works/p08-proof-manga/chapters/1"),
      author.call("GET", "/reader/works/p08-proof-novel/chapters/2"),
    ]);
    const lifecycleTargets = [
      "/community/works/p08-proof-manga/comments",
      "/community/works/p08-proof-novel/comments",
      `/community/works/p08-proof-manga/chapters/${illustratedChapter.chapterId}/comments`,
      `/community/works/p08-proof-novel/chapters/${textChapter.chapterId}/comments`,
    ];
    for (const [index, route] of routeList.slice(0, 4).entries()) {
      const [, path] = route;
      const chapter = path.includes("/chapter/");
      const initial = lifecycleBodies[index];
      const changed = `${initial} edited`;
      stage = `second-viewer lifecycle for ${route[0]} before reload`;
      const area = await post(author, route, initial);
      await go(firstReporter.tab, path);
      const reading = discussion(firstReporter.tab, chapter);
      const freshViewer = () =>
        card(reading, initial)
          .getByRole("button", { name: "إبلاغ", exact: true })
          .waitFor();
      await freshViewer();
      stage = `second-viewer lifecycle for ${route[0]} after reload`;
      await firstReporter.tab.reload();
      await freshViewer();
      check(
        (await reading.getByText(initial, { exact: true }).count()) === 1,
        "A new comment appeared more than once",
      );
      const otherDiscussions = await Promise.all(
        lifecycleTargets
          .filter((_, position) => position !== index)
          .map((target) => firstReporter.call("GET", target)),
      );
      check(
        otherDiscussions.every(({ items }) =>
          items.every(({ body }) => body !== initial),
        ),
        "Another discussion exposed this comment",
      );
      await author.tab.setViewportSize({ width: 320, height: 768 });
      const row = card(area, initial);
      const edit = row.getByRole("button", { name: "تعديل", exact: true });
      await edit.press("Enter");
      const cancel = row.getByRole("button", { name: "إلغاء", exact: true });
      check(
        await cancel.evaluate((node) => {
          const { left, right } = node.getBoundingClientRect();
          return left >= 0 && right <= innerWidth;
        }),
        "The inline editor controls overflow 320 CSS pixels",
      );
      if (index === 3) {
        await cancel.scrollIntoViewIfNeeded();
        await author.tab.screenshot({
          path: `${phaseExitOutput}/${phaseName}-inline-editor-320.png`,
          animations: "disabled",
        });
      }
      await cancel.press("Enter");
      check(
        await edit.evaluate((node) => node === document.activeElement),
        "Cancel did not restore reader focus",
      );
      await edit.press("Enter");
      await row.getByLabel("تعديل التعليق").fill(changed);
      await row.getByRole("button", { name: "حفظ التعديل" }).press("Enter");
      await area.getByText("حُفظ تعديلك.", { exact: true }).waitFor();
      check(
        await area.evaluate((section) =>
          section.contains(document.activeElement),
        ),
        "Editing lost reader focus",
      );
      await firstReporter.tab.reload();
      await reading.getByText(changed, { exact: true }).waitFor();
      check(
        (await reading.getByText(initial, { exact: true }).count()) === 0,
        "The old text survived the committed edit",
      );
      await card(area, changed)
        .getByRole("button", { name: "حذف", exact: true })
        .press("Enter");
      await area.getByText("حُذف تعليقك.", { exact: true }).waitFor();
      check(
        await area
          .getByRole("heading")
          .evaluate((node) => node === document.activeElement),
        "Deletion did not focus the surviving discussion heading",
      );
      await firstReporter.tab.reload();
      await reading
        .getByText(bodies[index] === bodies[0] ? edited : bodies[index], {
          exact: true,
        })
        .waitFor();
      check(
        (await reading.getByText(changed, { exact: true }).count()) === 0,
        "Deleted comment remained after viewer reload",
      );
    }
    results.push(
      "Full create, edit and delete lifecycle across four targets and independent viewers, with inline keyboard focus at 320 CSS pixels",
    );

    stage = "mounted Chapter publication withdrawal";
    const chapterPath = "/story/p08-proof-novel/chapter/2";
    await go(author.tab, chapterPath);
    const mountedDiscussion = discussion(author.tab, true);
    await mountedDiscussion.getByText(bodies[3], { exact: true }).waitFor();
    const descriptor = await author.call(
      "GET",
      "/reader/works/p08-proof-novel/chapters/2",
    );
    // The discussion contract supplies the stable Work and Chapter IDs.
    const work = await author.call(
      "GET",
      "/community/works/p08-proof-novel/comments",
    );
    const chapterAdminPath = `/content/admin/works/${work.target.workId}/chapters/${descriptor.chapterId}`;
    const chapterDiscussionPath = `/community/works/p08-proof-novel/chapters/${descriptor.chapterId}/comments`;
    for (let i = 1; i <= 25; i += 1) {
      const publisher = i % 2 === 0 ? firstReporter : secondReporter;
      await publisher.call(
        "POST",
        chapterDiscussionPath,
        {
          commandId: crypto.randomUUID(),
          text: `p08-phase7 withdrawal paging ${i}`,
        },
        201,
      );
    }
    await author.tab.reload();
    const newest = "p08-phase7 withdrawal paging 25";
    await mountedDiscussion.getByText(newest, { exact: true }).waitFor();
    const nextDiscussionPage = mountedDiscussion.getByRole("button", {
      name: "الصفحة التالية",
    });
    try {
      const before = await admin.call("GET", chapterAdminPath);
      await admin.call("PUT", `${chapterAdminPath}/publication`, {
        expectedVersion: before.chapter.version,
        targetState: "draft",
      });
      await nextDiscussionPage.click();
      await mountedDiscussion
        .getByRole("status")
        .filter({ hasText: "لم يعد العنصر متاحًا. حدّث القائمة." })
        .waitFor();
      check(
        (await mountedDiscussion.getByText(newest, { exact: true }).count()) ===
          0,
        "Withdrawn Chapter text remained visible",
      );
      await author.call("GET", chapterDiscussionPath, undefined, 404);
      await go(firstReporter.tab, "/story/p08-proof-novel");
      await discussion(firstReporter.tab)
        .getByText(bodies[1], { exact: true })
        .waitFor();
    } finally {
      const state = await admin.call("GET", chapterAdminPath);
      if (state.chapter.publicationStatus === "draft")
        await admin.call("PUT", `${chapterAdminPath}/publication`, {
          expectedVersion: state.chapter.version,
          targetState: "published",
        });
    }
    results.push(
      "Actual Chapter withdrawal suppresses the mounted discussion while its Work stays eligible",
    );

    stage = "moderator context navigation and background failure";
    const otherArea = await post(
      lateReporter,
      routeList[1],
      "p08-phase7 alternate report target",
    );
    await otherArea
      .getByText("p08-phase7 alternate report target", { exact: true })
      .waitFor();
    const secondWork = await admin.call(
      "GET",
      "/community/works/p08-proof-novel/comments",
    );
    const alternate = secondWork.items.find(
      ({ body }) => body === "p08-phase7 alternate report target",
    );
    check(alternate !== undefined, "Second report target was missing");
    const alternateFiling = await fileReport(
      firstReporter,
      routeList[1][1],
      alternate.body,
      alternate.id,
      "p08-phase7 alternate report",
    );
    const priorFiling = await fileReport(
      lateReporter,
      workPath,
      edited,
      commentId,
      "p08-phase7 prior report",
    );
    await go(admin.tab, `/admin/reports?commentId=${commentId}`);
    await admin.tab
      .getByRole("textbox", { name: "بحث في البلاغات" })
      .fill(priorFiling);
    await admin.tab
      .getByTitle("فحص المحتوى وتفاصيل البلاغ", { exact: true })
      .click();
    const activeDialog = admin.tab.getByRole("dialog", {
      name: "تفاصيل البلاغ",
    });
    await activeDialog.getByText(/نص التعليق وقت البلاغ/).waitFor();
    const moderatorNote = activeDialog.getByLabel(
      "ملاحظات المشرف (سجل داخلي):",
    );
    await moderatorNote.fill("p08-phase7 prior decision draft");
    await admin.tab.setViewportSize({ width: 320, height: 768 });
    check(
      await moderatorNote.evaluate((node) => {
        const { left, right } = node.getBoundingClientRect();
        return left >= 0 && right <= innerWidth;
      }),
      "The report note overflowed 320 CSS pixels",
    );

    await admin.tab.evaluate(
      (id) => history.pushState(null, "", `?commentId=${id}`),
      alternate.id,
    );
    await activeDialog.waitFor({ state: "hidden" });
    await admin.tab.setViewportSize({ width: 1366, height: 900 });
    const reportRow = admin.tab.getByTitle("فحص المحتوى وتفاصيل البلاغ", {
      exact: true,
    });
    await reportRow.click();
    await activeDialog
      .getByText(alternate.body, { exact: true })
      .first()
      .waitFor();
    check(
      await activeDialog
        .getByRole("button", { name: "تنفيذ المعالجة", exact: true })
        .isVisible(),
      "The new report did not default to a single decision",
    );
    check(
      (await activeDialog
        .getByLabel("ملاحظات المشرف (سجل داخلي):")
        .inputValue()) === "",
      "The prior decision draft leaked into the next dialog",
    );
    const alternateReportPath = `/community/admin/reports/${alternateFiling}`;
    check(
      (await admin.call("GET", alternateReportPath)).report.status === "open",
      "Navigation sent a decision",
    );

    const queueSearchURL = `${api}/community/admin/reports/search`;
    const failReportSearch = (route) => route.abort("failed");
    await admin.tab.route(queueSearchURL, failReportSearch);
    const reviewing = write(admin.tab, "POST", `${alternateReportPath}/review`);
    await activeDialog
      .getByRole("button", { name: "نقل إلى قيد المراجعة", exact: true })
      .click();
    await read(await reviewing);
    await activeDialog
      .getByText("حُفظ قرار المراجعة.", { exact: true })
      .waitFor();
    await admin.tab.keyboard.press("Escape");
    await activeDialog.waitFor({ state: "hidden" });
    await admin.tab
      .getByText("تعذّر تحميل البلاغات. أعد المحاولة.", { exact: true })
      .waitFor();
    check(
      (await reportRow.count()) === 0,
      "A failed queue refresh still offered stale rows",
    );
    await admin.tab.getByLabel("عدد البلاغات غير متاح").waitFor();
    await admin.tab.unroute(queueSearchURL, failReportSearch);
    await admin.tab
      .getByRole("button", { name: "إعادة المحاولة", exact: true })
      .click();
    await reportRow.waitFor();
    check(
      (await admin.call("GET", alternateReportPath)).report.status ===
        "under_review",
      "Retry did not preserve the committed decision",
    );
    results.push(
      "Same-page report navigation retires the prior dialog and a failed background queue refresh exposes a read retry",
    );

    stage = "reader command session denial and recovery";
    await go(author.tab, workPath);
    const activeDiscussion = discussion(author.tab);
    await activeDiscussion.getByText(edited, { exact: true }).waitFor();
    await submitComment(activeDiscussion).waitFor();
    let deniedWrites = 0;
    const rejectReaderWrite = async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      deniedWrites += 1;
      const response = await guest.request(
        "POST",
        workEndpoint,
        route.request().postDataJSON(),
      );
      check(
        response.status() === 401,
        "The original session-denial response was not a 401",
      );
      return route.fulfill({ response });
    };
    await author.tab.route(api + workEndpoint, rejectReaderWrite);
    await composer(activeDiscussion).fill("p08-phase7 denied draft");
    await submitComment(activeDiscussion).click();
    await activeDiscussion
      .getByRole("link", { name: "سجّل الدخول للمتابعة." })
      .waitFor();
    check(
      await activeDiscussion.getByText(edited, { exact: true }).isVisible(),
      "Session denial obscured public comments",
    );
    check(
      (await activeDiscussion.getByRole("textbox").count()) === 0,
      "The denied draft remained mounted",
    );
    await author.tab.unroute(api + workEndpoint, rejectReaderWrite);
    await activeDiscussion
      .getByRole("button", { name: "إعادة المحاولة" })
      .click();
    await submitComment(activeDiscussion).waitFor();
    check(
      deniedWrites === 1 &&
        (await composer(activeDiscussion).inputValue()) === "",
      "Revalidation replayed or retained the prior draft",
    );
    results.push(
      "Reader command 401 leaves public comments and sign-in recovery, then a newer read restores participation",
    );

    stage = "invalid moderation context and persisted reporter identity";
    await go(admin.tab, "/admin/reports?commentId=malformed");
    await admin.tab
      .getByText("راجع عامل التصفية ثم أعد عرض النتائج.", { exact: true })
      .waitFor();
    check(
      (await admin.tab
        .getByRole("button", { name: "إعادة المحاولة", exact: true })
        .count()) === 0,
      "Invalid context offered to replay the same filter",
    );
    await admin.tab.getByRole("link", { name: "عرض جميع البلاغات" }).click();
    await admin.tab.waitForURL(
      (url) => url.pathname === "/admin/reports" && url.search === "",
    );
    await admin.tab.getByText("عضو مسجل", { exact: true }).first().waitFor();
    check(
      (await admin.tab.getByText("زائر", { exact: true }).count()) === 0,
      "A persisted reporter retained the visitor label",
    );
    results.push(
      "A malformed report context recovers to the all-reports queue with accurate reporter labels",
    );

    stage = "cross-session removal while the reader is editing";
    const editedDuringHide = "p08-phase8 removed during an open edit";
    const readerArea = await post(author, routeList[0], editedDuringHide);
    const readerCard = card(readerArea, editedDuringHide);
    await readerCard
      .getByRole("button", { name: "تعديل", exact: true })
      .click();
    const editDraft = readerCard.getByRole("textbox", {
      name: "تعديل التعليق",
    });
    await editDraft.fill("p08-phase8 draft on removed content");
    const beforeHide = await author.call("GET", workEndpoint);
    const rowBeingEdited = beforeHide.items.find(
      ({ body }) => body === editedDuringHide,
    );
    check(rowBeingEdited !== undefined, "The editable comment is missing");
    const visibilityPath = (id) => `/community/admin/comments/${id}/visibility`;
    const commentDetail = await otherAdmin.call(
      "GET",
      `/community/admin/comments/${rowBeingEdited.id}`,
    );
    await otherAdmin.call("PUT", visibilityPath(rowBeingEdited.id), {
      commandId: crypto.randomUUID(),
      visibility: "hidden",
      expectedVersion: commentDetail.comment.version,
      reason: "p08-phase8 independent hide",
    });
    const rejectedEditLists =
      /\/community\/(?:me\/)?works\/p08-proof-manga\/comments\?page=/;
    const failRejectedEditList = (route) => route.abort("connectionreset");
    await author.tab.route(rejectedEditLists, failRejectedEditList);
    const rejected = write(
      author.tab,
      "PATCH",
      `/community/comments/${rowBeingEdited.id}`,
    );
    await readerCard.getByRole("button", { name: "حفظ التعديل" }).click();
    await read(await rejected, 404);
    await readerCard.waitFor({ state: "hidden" });
    await readerArea
      .getByText("لم يعد العنصر متاحًا. حدّث القائمة.", { exact: true })
      .waitFor();
    await readerArea.getByText(edited, { exact: true }).waitFor();
    const rejectedEditRetry = readerArea.getByRole("button", {
      name: "إعادة المحاولة",
      exact: true,
    });
    await rejectedEditRetry.waitFor();
    check(
      (await readerCard.count()) === 0,
      "A rejected edit exposed its hidden record during the read outage",
    );
    await author.tab.unroute(rejectedEditLists, failRejectedEditList);
    check(
      await readerArea
        .getByRole("heading")
        .evaluate((node) => node === document.activeElement),
      "A vanished reader edit lost keyboard focus",
    );
    results.push(
      "A persisted cross-session hide rejects the edit and suppresses its cached row during a read outage, with sibling text and focus preserved",
    );

    stage = "quick-hide navigation and disappearing opener";
    await go(admin.tab, "/admin/comments");
    const commentSearch = admin.tab.getByRole("textbox", {
      name: "بحث في التعليقات",
    });
    await commentSearch.fill(alternate.body);
    await admin.tab
      .getByRole("combobox", { name: "تصفية حسب الحالة" })
      .selectOption("visible");
    const commentsQueue = admin.tab
      .getByRole("row")
      .filter({ hasText: alternate.body });
    const quickHide = commentsQueue.getByTitle("إخفاء التعليق عن القراء");
    await quickHide.focus();
    await quickHide.click();
    const quickDialog = admin.tab.getByRole("dialog", {
      name: "تأكيد إخفاء التعليق",
    });
    await quickDialog
      .getByRole("textbox")
      .fill("p08-phase8 previous quick-hide reason");
    await admin.tab.evaluate(
      (id) => history.pushState(null, "", `?commentId=${id}`),
      commentId,
    );
    await quickDialog.waitFor({ state: "hidden" });
    await admin.tab
      .getByRole("dialog", { name: "تفاصيل التعليق" })
      .getByText(edited, { exact: true })
      .waitFor();
    check(
      (await admin.tab.getByRole("dialog").count()) === 1,
      "Navigation left two moderation dialogs",
    );
    await admin.tab.goBack();
    await admin.tab.getByRole("dialog").waitFor({ state: "hidden" });
    await admin.tab.waitForURL(
      (url) => url.pathname === "/admin/comments" && url.search === "",
    );
    check(
      (await admin.tab.getByRole("dialog").count()) === 0,
      "Back navigation restored the old quick-hide",
    );
    await commentSearch.fill(alternate.body);
    await admin.tab
      .getByRole("combobox", { name: "تصفية حسب الحالة" })
      .selectOption("visible");
    await quickHide.focus();
    await quickHide.click();
    const beforeExternalHide = await otherAdmin.call(
      "GET",
      `/community/admin/comments/${alternate.id}`,
    );
    check(
      beforeExternalHide.comment.visibility === "visible",
      "Navigation dispatched a visibility command",
    );
    await otherAdmin.call("PUT", visibilityPath(alternate.id), {
      commandId: crypto.randomUUID(),
      visibility: "hidden",
      expectedVersion: beforeExternalHide.comment.version,
      reason: "p08-phase8 independent row removal",
    });
    await admin.tab.bringToFront();
    await admin.tab.clock.setFixedTime(Date.now() + 31_000);
    await admin.tab.evaluate(() =>
      window.dispatchEvent(new Event("visibilitychange")),
    );
    await quickHide.waitFor({ state: "detached" });
    await quickDialog.getByRole("textbox").focus();
    await admin.tab.keyboard.press("Escape");
    await quickDialog.waitFor({ state: "hidden" });
    check(
      await commentSearch.evaluate((node) => node === document.activeElement),
      "Escape did not return focus when the queue opener disappeared",
    );
    await admin.tab.screenshot({
      path: `${phaseExitOutput}/${phaseName}-moderator-focus-wide.png`,
      fullPage: true,
      animations: "disabled",
    });
    results.push(
      "Comment navigation retires the old dialog and Escape returns focus after the selected row disappears",
    );

    stage = "read back a resolution from a sibling report";
    const siblingBody = "p08-phase8 sibling receipts";
    await post(author, routeList[1], siblingBody);
    const siblingRows = await author.call(
      "GET",
      "/community/works/p08-proof-novel/comments",
    );
    const siblingComment = siblingRows.items.find(
      ({ body }) => body === siblingBody,
    );
    check(
      siblingComment !== undefined,
      "The comment for sibling reports is missing",
    );
    const siblingA = await fileReport(
      firstReporter,
      routeList[1][1],
      siblingBody,
      siblingComment.id,
      "p08-phase8 report A",
    );
    const siblingB = await fileReport(
      secondReporter,
      routeList[1][1],
      siblingBody,
      siblingComment.id,
      "p08-phase8 report B",
    );
    const siblingScope = `/admin/reports?commentId=${siblingComment.id}`;
    await go(admin.tab, siblingScope);
    const reportSearch = admin.tab.getByRole("textbox", {
      name: "بحث في البلاغات",
    });
    const inspectSibling = async (id) => {
      await reportSearch.fill(id);
      await admin.tab
        .getByTitle("فحص المحتوى وتفاصيل البلاغ", { exact: true })
        .click();
      const detail = admin.tab.getByRole("dialog", { name: "تفاصيل البلاغ" });
      await detail.getByText(/نص التعليق وقت البلاغ/).waitFor();
      return detail;
    };
    const siblingEndpoint = `${api}/community/admin/comments/${siblingComment.id}/resolutions`;
    let siblingCommand;
    let siblingDispatches = 0;
    const lostSiblingReply = async (route) => {
      siblingDispatches += 1;
      siblingCommand = route.request().postDataJSON().commandId;
      const committed = await route.fetch();
      check(
        committed.status() === 200,
        "The original sibling resolution failed to commit",
      );
      await route.abort("connectionreset");
    };
    await admin.tab.route(siblingEndpoint, lostSiblingReply);
    const firstDecision = await inspectSibling(siblingA);
    await firstDecision.getByLabel("نوع الإجراء:").selectOption("no_violation");
    await firstDecision.getByRole("button", { name: "تنفيذ المعالجة" }).click();
    await firstDecision
      .getByText("تعذّر تأكيد الإجراء. تحقّق من حالته قبل المحاولة مجددًا.")
      .waitFor();
    await firstDecision.getByRole("button", { name: "إغلاق النافذة" }).click();
    await firstDecision.waitFor({ state: "hidden" });
    const siblingDialog = await inspectSibling(siblingB);
    const siblingNote = siblingDialog.getByLabel("ملاحظات المشرف (سجل داخلي):");
    await siblingNote.fill("p08-phase8 independent sibling draft");
    const confirmSibling = siblingDialog.getByRole("button", {
      name: "تنفيذ المعالجة",
    });
    check(
      await confirmSibling.isDisabled(),
      "A replacement decision was available while the original was pending",
    );
    const receiptRead = write(
      admin.tab,
      "GET",
      `/community/me/commands/${siblingCommand}`,
    );
    const siblingReadback = siblingDialog.getByRole("button", {
      name: "تحقّق من حالة الإجراء",
    });
    await siblingReadback.focus();
    await siblingReadback.press("Enter");
    const siblingReceipt = await read(await receiptRead);
    check(
      siblingReceipt.state === "committed" &&
        siblingReceipt.ack.reportId === siblingA,
      "Receipt recovery checked a different decision",
    );
    const siblingOutcome = siblingDialog.getByText("حُفظ قرار المراجعة.", {
      exact: true,
    });
    await siblingOutcome.waitFor();
    check(
      await siblingOutcome.evaluate((node) => node === document.activeElement),
      "Sibling receipt recovery lost keyboard focus",
    );
    await siblingOutcome.press("Tab");
    check(
      await siblingDialog
        .getByRole("button", { name: "إغلاق", exact: true })
        .evaluate((node) => node === document.activeElement),
      "Tab left the open dialog",
    );
    check(
      (await siblingNote.inputValue()) ===
        "p08-phase8 independent sibling draft" &&
        (await confirmSibling.isEnabled()) &&
        siblingDispatches === 1 &&
        (await admin.call("GET", `/community/admin/reports/${siblingB}`)).report
          .status === "open",
      "Receipt recovery replayed the write, closed the sibling, or changed its draft",
    );
    await admin.tab.unroute(siblingEndpoint, lostSiblingReply);
    results.push(
      "A committed resolution with a lost response can be recovered from its sibling with one write and an intact note",
    );

    stage = "reader draft and deletion across discussion pages";
    const pagingRoute = [
      "paged-illustrated-chapter",
      "/story/p08-proof-manga/chapter/3",
    ];
    const olderBody = "p08-phase8 older edited comment";
    const pagedArea = await post(author, pagingRoute, olderBody);
    const olderCard = card(pagedArea, olderBody);
    await olderCard.getByRole("button", { name: "تعديل", exact: true }).click();
    await olderCard
      .getByRole("textbox", { name: "تعديل التعليق" })
      .fill("p08-phase8 retained off-page draft");
    const pagedChapter = await author.call(
      "GET",
      "/reader/works/p08-proof-manga/chapters/3",
    );
    const pagedDiscussionPath = `/community/works/p08-proof-manga/chapters/${pagedChapter.chapterId}/comments`;
    const beforeMove = await author.call("GET", pagedDiscussionPath);
    check(
      beforeMove.items.length === 1 && beforeMove.items[0].body === olderBody,
      "The disposable paging target was not empty before the test",
    );
    const movedComment = beforeMove.items[0];
    for (let index = 1; index <= beforeMove.pagination.limit; index += 1) {
      const publisher = index % 2 === 0 ? firstReporter : secondReporter;
      await publisher.call(
        "POST",
        pagedDiscussionPath,
        {
          commandId: crypto.randomUUID(),
          text: `p08-phase8 page filler ${index}`,
        },
        201,
      );
    }
    await author.tab.bringToFront();
    await author.tab.clock.setFixedTime(Date.now() + 31_000);
    await author.tab.evaluate(() =>
      window.dispatchEvent(new Event("visibilitychange")),
    );
    await pagedArea
      .getByText(`p08-phase8 page filler ${beforeMove.pagination.limit}`, {
        exact: true,
      })
      .waitFor();
    await olderCard.waitFor({ state: "hidden" });
    await pagedArea.getByRole("button", { name: "الصفحة التالية" }).click();
    await olderCard.getByRole("textbox", { name: "تعديل التعليق" }).waitFor();
    check(
      (await olderCard
        .getByRole("textbox", { name: "تعديل التعليق" })
        .inputValue()) === "p08-phase8 retained off-page draft",
      "The draft was lost while the row was off the active page",
    );
    await olderCard.getByRole("button", { name: "تعديل", exact: true }).click();
    check(
      (await olderCard.getByRole("textbox").inputValue()) ===
        "p08-phase8 retained off-page draft",
      "Repeating the edit opener replaced the draft",
    );
    let releaseEdit;
    const waitForPaging = new Promise((resolve) => {
      releaseEdit = resolve;
    });
    const editEndpoint = `${api}/community/comments/${movedComment.id}`;
    let editCount = 0;
    const holdEdit = async (route) => {
      if (route.request().method() !== "PATCH") return route.continue();
      editCount += 1;
      const response = await route.fetch();
      check(response.status() === 200, "The paused edit did not commit");
      await waitForPaging;
      await route.fulfill({ response });
    };
    await author.tab.route(editEndpoint, holdEdit);
    await olderCard.getByRole("button", { name: "حفظ التعديل" }).click();
    await pagedArea.getByRole("button", { name: "الصفحة السابقة" }).click();
    await olderCard.waitFor({ state: "hidden" });
    releaseEdit();
    await pagedArea.getByText("حُفظ تعديلك.", { exact: true }).waitFor();
    check(editCount === 1, "An off-page edit replayed");
    await author.tab.unroute(editEndpoint, holdEdit);
    await pagedArea.getByRole("button", { name: "الصفحة التالية" }).click();
    const savedCard = card(pagedArea, "p08-phase8 retained off-page draft");
    await savedCard.waitFor();
    check(
      (await savedCard.getByRole("textbox").count()) === 0,
      "Committed draft remained open",
    );
    results.push(
      "A repeated edit opener preserves the draft and a delayed persisted edit announces its result on the active page",
    );
    const deletion = write(
      author.tab,
      "POST",
      `/community/comments/${movedComment.id}/deletion`,
    );
    await savedCard.getByRole("button", { name: "حذف", exact: true }).click();
    await read(await deletion);
    await pagedArea.getByText("حُذف تعليقك.", { exact: true }).waitFor();
    await pagedArea
      .getByText(`p08-phase8 page filler ${beforeMove.pagination.limit}`, {
        exact: true,
      })
      .waitFor();
    check(
      (await pagedArea.getByText("الصفحة 2", { exact: true }).count()) === 0 &&
        (await pagedArea
          .getByRole("heading")
          .evaluate((node) => node === document.activeElement)),
      "The reader did not return to the last valid page with keyboard focus",
    );
    results.push(
      "The reader retains an off-page draft and returns to the last valid page after deleting its sole row",
    );

    stage = "confirmed rollback and identical retry";
    const createPath = api + pagedDiscussionPath;
    const rollbackKeys = [];
    const rollback = async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      rollbackKeys.push(route.request().postDataJSON().commandId);
      if (rollbackKeys.length > 1) return route.continue();
      await route.fulfill({
        status: 409,
        json: {
          success: false,
          statusCode: 409,
          code: "COMMUNITY_WRITE_ROLLED_BACK",
          message: "Confirmed rollback",
          requestId: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          path: new URL(createPath).pathname,
        },
      });
    };
    await author.tab.route(createPath, rollback);
    const rollbackBody = "p08-phase9 deliberate retry";
    await composer(pagedArea).fill(rollbackBody);
    await submitComment(pagedArea).click();
    const createRecovery = pagedArea.getByRole("group", {
      name: "إرسال تعليق",
      exact: true,
    });
    await createRecovery
      .getByText(/لم يُحفظ الإجراء بسبب تعارض مؤقت/)
      .waitFor();
    check(
      rollbackKeys.length === 1 &&
        (await composer(pagedArea).inputValue()) === rollbackBody &&
        (await pagedArea.getByText(/لم نتأكد من حفظ الإجراء/).count()) === 0,
      "Confirmed rollback conflicted with the recovery state",
    );
    await createRecovery
      .getByRole("button", { name: "تحقّق من حالة الإجراء" })
      .click();
    await createRecovery
      .getByRole("button", { name: "أعد محاولة الإجراء" })
      .click();
    await pagedArea.getByText(rollbackBody, { exact: true }).waitFor();
    check(
      rollbackKeys.length === 2 && rollbackKeys[0] === rollbackKeys[1],
      "The browser did not retry the original action exactly once",
    );
    await author.tab.unroute(createPath, rollback);
    results.push(
      "Confirmed rollback keeps its own feedback until readback and one deliberate identical retry",
    );

    stage = "identify pending actions after reload";
    await go(lateReporter.tab, pagingRoute[1]);
    const recoveryArea = discussion(lateReporter.tab, true);
    const pendingRows = (
      await lateReporter.call("GET", pagedDiscussionPath)
    ).items.slice(0, 2);
    check(pendingRows.length === 2, "Expected two distinct persisted comments");
    const pendingKeys = new Map();
    for (const row of pendingRows) {
      const endpoint = `${api}/community/comments/${row.id}/like`;
      const interrupt = async (route) => {
        pendingKeys.set(row.id, route.request().postDataJSON().commandId);
        await route.abort("failed");
      };
      await lateReporter.tab.route(endpoint, interrupt);
      const pendingCard = card(recoveryArea, row.body);
      await pendingCard.getByRole("button", { name: /^إعجاب/ }).click();
      await pendingCard.getByText(/لم نتأكد من حفظ الإجراء/).waitFor();
      await lateReporter.tab.unroute(endpoint, interrupt);
    }
    await lateReporter.tab.reload();
    const [firstPending, secondPending] = pendingRows;
    const pendingGroup = (row) =>
      recoveryArea.getByRole("group", { name: new RegExp(row.id) });
    const checkedClosure = write(
      lateReporter.tab,
      "POST",
      `/community/me/commands/${pendingKeys.get(secondPending.id)}/closure`,
    );
    await pendingGroup(secondPending)
      .getByRole("button", { name: "أغلق المحاولة السابقة" })
      .click();
    check(
      (await read(await checkedClosure)).state === "closed" &&
        (await pendingGroup(firstPending)
          .getByRole("button", { name: "تحقّق من حالة الإجراء" })
          .isVisible()),
      "The selected recovery control did not close only its named action",
    );
    const untouched = await lateReporter.call(
      "GET",
      `/community/me/commands/${pendingKeys.get(firstPending.id)}`,
    );
    check(
      untouched.state === "unconfirmed",
      "A different pending attempt was closed",
    );
    results.push(
      "Separate record-labelled attempts survive reload and closure affects only the selected original key",
    );

    stage = "visibility receipt while comment detail is unavailable";
    const visibilityBody = "p08-phase9 comment detail readback";
    await post(author, routeList[0], visibilityBody);
    const visibilityComment = (
      await author.call("GET", workEndpoint)
    ).items.find(({ body }) => body === visibilityBody);
    check(
      visibilityComment !== undefined,
      "Expected a persisted visibility target",
    );
    const commentDetailPath = `${api}/community/admin/comments/${visibilityComment.id}`;
    let visibilityKey;
    let visibilityWrites = 0;
    const dropVisibilityReply = async (route) => {
      visibilityWrites += 1;
      visibilityKey = route.request().postDataJSON().commandId;
      const committed = await route.fetch();
      check(
        committed.status() === 200,
        "The original visibility action failed",
      );
      await route.abort("connectionreset");
    };
    await admin.tab.route(
      commentDetailPath + "/visibility",
      dropVisibilityReply,
    );
    await go(admin.tab, `/admin/comments?commentId=${visibilityComment.id}`);
    const visibilityDialog = admin.tab.getByRole("dialog", {
      name: "تفاصيل التعليق",
    });
    await visibilityDialog
      .getByRole("button", { name: "إخفاء التعليق", exact: true })
      .click();
    await visibilityDialog
      .getByRole("button", { name: "تأكيد الإخفاء" })
      .click();
    await visibilityDialog.getByText(/تعذّر تأكيد الإجراء/).waitFor();
    const failDetail = (route) => route.abort("failed");
    await admin.tab.route(commentDetailPath, failDetail);
    await admin.tab.reload();
    await visibilityDialog
      .getByRole("button", { name: "إعادة المحاولة" })
      .waitFor();
    const visibilityReceipt = write(
      admin.tab,
      "GET",
      `/community/me/commands/${visibilityKey}`,
    );
    await visibilityDialog
      .getByRole("button", { name: "تحقّق من حالة الإجراء" })
      .click();
    check(
      (await read(await visibilityReceipt)).state === "committed" &&
        visibilityWrites === 1,
      "Missing detail prevented recovery or replayed the original action",
    );
    await visibilityDialog
      .getByText("حُفظ قرار المراجعة.", { exact: true })
      .waitFor();
    await admin.tab.unroute(commentDetailPath, failDetail);
    await admin.tab.unroute(
      commentDetailPath + "/visibility",
      dropVisibilityReply,
    );
    results.push(
      "Reload restores a visibility receipt even while its comment detail read fails",
    );

    stage = "Chapter discussion sign-in return";
    await go(author.tab, pagingRoute[1]);
    const chapterDiscussion = discussion(author.tab, true);
    await submitComment(chapterDiscussion).waitFor();
    await author.tab.route(createPath, rejectReaderWrite);
    await composer(chapterDiscussion).fill("p08-phase9 denied Chapter draft");
    await submitComment(chapterDiscussion).click();
    const chapterLogin = chapterDiscussion.getByRole("link", {
      name: "سجّل الدخول للمتابعة.",
    });
    await chapterLogin.waitFor();
    const expectedLoginPath =
      "/auth/login?returnTo=" + encodeURIComponent(pagingRoute[1]);
    check(
      (await chapterLogin.getAttribute("href")) === expectedLoginPath,
      "The sign-in link lost the Chapter route",
    );
    await author.tab.unroute(createPath, rejectReaderWrite);
    await author.context.clearCookies();
    const newLoginTab = author.context.waitForEvent("page");
    await chapterLogin.click({ modifiers: ["ControlOrMeta"] });
    const signedIn = await newLoginTab;
    await signedIn.waitForURL(web + expectedLoginPath);
    await login(signedIn, "reader-a", expectedLoginPath);
    await signedIn.waitForURL(web + pagingRoute[1]);
    await submitComment(discussion(signedIn, true)).waitFor();
    await signedIn.close();
    results.push(
      "Chapter discussion sign-in returns the reader to the same protected Chapter after authentication",
    );

    const focusIs = (locator) =>
      locator.evaluate((node) => document.activeElement === node);
    const waitForFocus = async (tab, locator) => {
      const outcome = await locator.elementHandle();
      try {
        await tab.waitForFunction(
          (node) => document.activeElement === node,
          outcome,
        );
      } finally {
        await outcome.dispose();
      }
    };
    const closedMessage = /أُغلقت المحاولة دون تنفيذ/;
    const receiptButton = (container, closing = false) =>
      container.getByRole("button", {
        name: closing ? "أغلق المحاولة السابقة" : "تحقّق من حالة الإجراء",
      });
    const checkNextTab = async (tab, container) => {
      await tab.keyboard.press("Tab");
      check(
        await container.evaluate((node) =>
          node.contains(document.activeElement),
        ),
        "The next Tab left the expected recovery placement",
      );
    };

    stage = "committed owner deletion during failed list refresh";
    const removed = "p08-phase10 deletion during refetch failure";
    const deletionArea = await post(author, routeList[0], removed);
    const deletedRow = (await author.call("GET", workEndpoint)).items.find(
      ({ body }) => body === removed,
    );
    let failLists = false;
    let failedPublic = 0;
    let failedViewer = 0;
    const publicRead = api + workEndpoint;
    const viewerRead =
      api + workEndpoint.replace("/community", "/community/me");
    const failAfterDeletion = async (route) => {
      if (!failLists || route.request().method() !== "GET")
        return route.continue();
      if (route.request().url().includes("/community/me/")) failedViewer++;
      else failedPublic++;
      await route.abort("failed");
    };
    await author.tab.route(publicRead + "*", failAfterDeletion);
    await author.tab.route(viewerRead + "*", failAfterDeletion);
    const deleteEndpoint = `${api}/community/comments/${deletedRow.id}/deletion`;
    let deleteWrites = 0;
    const confirmDelete = async (route) => {
      ++deleteWrites;
      const response = await route.fetch();
      check(response.ok(), "The deletion did not commit");
      failLists = true;
      await route.fulfill({ response });
    };
    await author.tab.route(deleteEndpoint, confirmDelete);
    await card(deletionArea, removed)
      .getByRole("button", { name: "حذف", exact: true })
      .press("Enter");
    await deletionArea.getByText("حُذف تعليقك.").waitFor();
    const listRetry = deletionArea.getByRole("button", {
      name: "إعادة المحاولة",
    });
    await listRetry.waitFor();
    await deletionArea.getByText(edited, { exact: true }).waitFor();
    check(
      failedPublic > 0 &&
        failedViewer > 0 &&
        deleteWrites === 1 &&
        (await card(deletionArea, removed).count()) === 0,
      "Failed reads restored the removed row",
    );
    failLists = false;
    await listRetry.click();
    await listRetry.waitFor({ state: "hidden" });
    check(
      (await guest.call("GET", workEndpoint)).items.every(
        ({ id }) => id !== deletedRow.id,
      ),
      "The deleted body returned from PostgreSQL",
    );
    await author.tab.unroute(publicRead + "*", failAfterDeletion);
    await author.tab.unroute(viewerRead + "*", failAfterDeletion);
    await author.tab.unroute(deleteEndpoint, confirmDelete);
    results.push(
      "Committed owner deletion survives failed public and viewer refreshes while sibling comments remain visible",
    );

    stage = "closure rollback and matching read";
    let rollbackClosureKey;
    let originalSends = 0;
    let closeSends = 0;
    const blockOriginal = async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      ++originalSends;
      rollbackClosureKey = route.request().postDataJSON().commandId;
      await route.abort("failed");
    };
    await author.tab.route(publicRead, blockOriginal);
    await composer(deletionArea).fill(
      "p08-phase10 draft preserved during closure rollback",
    );
    await submitComment(deletionArea).press("Enter");
    const rollbackGroup = deletionArea.getByRole("group", {
      name: "إرسال تعليق",
      exact: true,
    });
    await rollbackGroup.getByText(/لم نتأكد من حفظ الإجراء/).waitFor();
    const rollbackClosureUrl = `${api}/community/me/commands/${rollbackClosureKey}/closure`;
    const rollBackClosure = async (route) => {
      ++closeSends;
      if (closeSends !== 1) return route.continue();
      await route.fulfill({
        status: 409,
        json: {
          success: false,
          statusCode: 409,
          code: "COMMUNITY_WRITE_ROLLED_BACK",
          message: "Injected closure rollback",
          requestId: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          path: new URL(rollbackClosureUrl).pathname,
        },
      });
    };
    await author.tab.route(rollbackClosureUrl, rollBackClosure);
    const closeRollback = receiptButton(rollbackGroup, true);
    await closeRollback.press("Enter");
    await rollbackGroup.getByText(/تعذّر حفظ إغلاق المحاولة/).waitFor();
    check(
      await closeRollback.isDisabled(),
      "Closure was available before a matching read",
    );
    await closeRollback.press("Enter");
    const checkedRead = write(
      author.tab,
      "GET",
      `/community/me/commands/${rollbackClosureKey}`,
    );
    await receiptButton(rollbackGroup).press("Enter");
    check(
      (await read(await checkedRead)).state === "unconfirmed",
      "The original key was not reconciled",
    );
    const deliberateClose = write(
      author.tab,
      "POST",
      `/community/me/commands/${rollbackClosureKey}/closure`,
    );
    await closeRollback.click();
    check(
      (await read(await deliberateClose)).state === "closed",
      "The original key did not close",
    );
    await deletionArea.getByText(closedMessage).waitFor();
    check(
      originalSends === 1 &&
        closeSends === 2 &&
        (await composer(deletionArea).inputValue()).includes("draft preserved"),
      "The closure recovery replayed the original or lost the draft",
    );
    await author.tab.unroute(publicRead, blockOriginal);
    await author.tab.unroute(rollbackClosureUrl, rollBackClosure);
    results.push(
      "Injected closure rollback requires matching receipt read before one real same-key closure and preserves the original draft",
    );

    stage = "off-page committed like after reload";
    const liker = otherAdmin;
    const olderComments = await liker.call(
      "GET",
      `${pagedDiscussionPath}?page=2`,
    );
    const oldLikeTarget = olderComments.items.find(
      ({ likeCount }) => likeCount === 0,
    );
    check(
      oldLikeTarget !== undefined,
      "Expected an unliked comment on page two",
    );
    await go(liker.tab, pagingRoute[1]);
    const pagedLikeDiscussion = discussion(liker.tab, true);
    const nextLikePage = pagedLikeDiscussion.getByRole("button", {
      name: "الصفحة التالية",
    });
    await nextLikePage.click();
    const offPageLike = card(pagedLikeDiscussion, oldLikeTarget.body);
    const likeUrl = `${api}/community/comments/${oldLikeTarget.id}/like`;
    let likeKey;
    let likeWrites = 0;
    const loseLikeReply = async (route) => {
      ++likeWrites;
      likeKey = route.request().postDataJSON().commandId;
      check((await route.fetch()).ok(), "The like did not persist");
      await route.abort("connectionreset");
    };
    await liker.tab.route(likeUrl, loseLikeReply);
    await offPageLike.getByRole("button", { name: /^إعجاب/ }).press("Enter");
    await offPageLike.getByText(/لم نتأكد من حفظ الإجراء/).waitFor();
    await liker.tab.reload();
    await nextLikePage.waitFor();
    const likeGroup = pagedLikeDiscussion.getByRole("group", {
      name: new RegExp(oldLikeTarget.id),
    });
    const matchLike = write(
      liker.tab,
      "GET",
      `/community/me/commands/${likeKey}`,
    );
    await receiptButton(likeGroup).press("Enter");
    check(
      (await read(await matchLike)).state === "committed",
      "Readback did not find the committed like",
    );
    const likeOutcome = pagedLikeDiscussion.getByText(
      "حُفظ تغيير الإعجاب على التعليق.",
    );
    await waitForFocus(liker.tab, likeOutcome);
    check(
      (await pagedLikeDiscussion
        .getByText(oldLikeTarget.body, { exact: true })
        .count()) === 0 && likeWrites === 1,
      "Off-page recovery failed to announce success on the active page",
    );
    await nextLikePage.click();
    const persistedLike = offPageLike.getByRole("button", {
      name: /إلغاء الإعجاب \(1\)/,
    });
    await persistedLike.waitFor();
    check(
      (await persistedLike.getAttribute("aria-pressed")) === "true",
      "Like projection did not restore the pressed state",
    );
    await liker.tab.unroute(likeUrl, loseLikeReply);
    results.push(
      "Off-page committed like announces success after reload and displays the authoritative pressed state and total on return",
    );

    stage = "initial session outage on a public Work";
    for (const [session, participating] of [
      [guest, false],
      [firstReporter, true],
    ]) {
      const failSession = (route) => route.abort("failed");
      await session.tab.route(`${api}/auth/refresh`, failSession);
      await go(session.tab, workPath);
      const publicDiscussion = discussion(session.tab);
      await publicDiscussion.getByText(edited, { exact: true }).waitFor();
      await publicDiscussion
        .getByText(/تعذّر التحقق من تسجيل الدخول/)
        .waitFor();
      check(
        (await publicDiscussion.getByRole("textbox").count()) === 0,
        "Unknown session exposed private controls",
      );
      await session.tab.unroute(`${api}/auth/refresh`, failSession);
      await publicDiscussion
        .getByRole("button", { name: "إعادة المحاولة" })
        .click();
      if (participating) await submitComment(publicDiscussion).waitFor();
      else
        await publicDiscussion
          .getByRole("link", { name: "سجّل الدخول للمتابعة." })
          .waitFor();
    }
    results.push(
      "Public comments remain readable during initial session failure and retry recovers a verified reader or confirmed guest",
    );

    stage = "Work parent outage preserves the in-memory report and composer";
    await go(firstReporter.tab, workPath);
    const workDraftArea = discussion(firstReporter.tab);
    const draftRow = card(workDraftArea, edited);
    await draftRow.getByRole("button", { name: "إبلاغ", exact: true }).click();
    await draftRow.getByLabel("سبب البلاغ").selectOption("spam");
    await draftRow
      .getByLabel("وصف البلاغ")
      .fill("p08-phase10 preserved report description");
    await composer(workDraftArea).fill("p08-phase10 preserved Work composer");
    const oldWorkShell = await workDraftArea.evaluateHandle((region) =>
      region.closest('div[dir="rtl"]'),
    );
    const detailUrl = `${api}/content/catalog/works/p08-proof-manga`;
    const failWork = (route) => route.abort("failed");
    await firstReporter.tab.route(detailUrl, failWork);
    const refocus = async (tab) => {
      await tab.bringToFront();
      const tabTime = await tab.evaluate(() => Date.now());
      await tab.clock.setFixedTime(tabTime + 61_000);
      await tab.evaluate(() =>
        window.dispatchEvent(new Event("visibilitychange")),
      );
    };
    await refocus(firstReporter.tab);
    await firstReporter.tab
      .getByRole("heading", { name: "تعذّر تحميل المحتوى" })
      .waitFor();
    await workDraftArea.waitFor({ state: "hidden" });
    await firstReporter.tab.unroute(detailUrl, failWork);
    await firstReporter.tab
      .getByRole("button", { name: "إعادة المحاولة" })
      .click();
    await firstReporter.tab.waitForFunction(
      (shell) => shell !== null && !shell.isConnected,
      oldWorkShell,
    );
    await oldWorkShell.dispose();
    await draftRow.getByLabel("وصف البلاغ").waitFor();
    check(
      (await draftRow.getByLabel("سبب البلاغ").inputValue()) === "spam" &&
        (await draftRow.getByLabel("وصف البلاغ").inputValue()) ===
          "p08-phase10 preserved report description" &&
        (await composer(workDraftArea).inputValue()) ===
          "p08-phase10 preserved Work composer",
      "The Work remount discarded part of the draft",
    );
    const relatedWork = firstReporter.tab
      .locator(`a[href="${routeList[1][1]}"]`)
      .first();
    await relatedWork.click();
    await firstReporter.tab.waitForURL(web + routeList[1][1]);
    await firstReporter.tab.goBack();
    await firstReporter.tab.waitForURL(web + workPath);
    await submitComment(workDraftArea).waitFor();
    check(
      (await composer(workDraftArea).inputValue()) === "" &&
        (await draftRow.getByLabel("وصف البلاغ").count()) === 0,
      "Draft survived actual route navigation",
    );
    results.push(
      "Transient Work parent failure preserves the unsent composer, report description and reason until actual navigation",
    );

    stage = "material Chapter revision preserves the discussion draft";
    const textTab = firstReporter.tab;
    await go(textTab, chapterPath);
    const chapterDraftArea = discussion(textTab, true);
    await submitComment(chapterDraftArea).waitFor();
    await composer(chapterDraftArea).fill(
      "p08-phase10 draft across Chapter content revision",
    );
    const oldChapter = await firstReporter.call(
      "GET",
      "/reader/works/p08-proof-novel/chapters/2",
    );
    const storedChapter = await admin.call("GET", chapterAdminPath);
    const revisedText = "محتوى الفصل بعد تحديث الاختبار";
    await admin.call("PATCH", chapterAdminPath, {
      expectedVersion: storedChapter.chapter.version,
      textContent: {
        version: 1,
        blocks: [{ type: "paragraph", content: [{ text: revisedText }] }],
      },
    });
    await refocus(textTab);
    await textTab.getByText(revisedText, { exact: true }).waitFor();
    await submitComment(chapterDraftArea).waitFor();
    const newChapter = await firstReporter.call(
      "GET",
      "/reader/works/p08-proof-novel/chapters/2",
    );
    check(
      newChapter.chapterId === oldChapter.chapterId &&
        newChapter.contentToken !== oldChapter.contentToken &&
        (await composer(chapterDraftArea).inputValue()) ===
          "p08-phase10 draft across Chapter content revision",
      "A real Chapter content revision discarded a same-target draft",
    );
    results.push(
      "A real persisted Chapter content revision preserves a same-target unsent discussion draft across reader remount",
    );

    stage = "quick-hide closure and comments queue commit focus";
    const focusBody = "p08-phase10 keyboard moderation comment";
    await post(lateReporter, routeList[0], focusBody);
    const focusTarget = (
      await lateReporter.call("GET", workEndpoint)
    ).items.find(({ body }) => body === focusBody);
    const focusVisibilityPath = visibilityPath(focusTarget.id);
    let focusVisibilityKey;
    let applyHide = false;
    let hideAttempts = 0;
    const interruptedHide = async (route) => {
      ++hideAttempts;
      focusVisibilityKey = route.request().postDataJSON().commandId;
      if (applyHide)
        check(
          (await route.fetch()).ok(),
          "The queue's visibility decision did not persist",
        );
      await route.abort("connectionreset");
    };
    await admin.tab.route(api + focusVisibilityPath, interruptedHide);
    await go(admin.tab, "/admin/comments");
    const searchComments = admin.tab.getByRole("textbox", {
      name: "بحث في التعليقات",
    });
    await searchComments.fill(focusBody);
    const openQuickHide = admin.tab.getByTitle("إخفاء التعليق عن القراء");
    const quickHideDialog = admin.tab.getByRole("dialog", {
      name: "تأكيد إخفاء التعليق",
    });
    await openQuickHide.press("Enter");
    await quickHideDialog
      .getByRole("textbox")
      .fill("p08-phase10 preserved hide reason");
    const confirmHide = quickHideDialog.getByRole("button", {
      name: "إخفاء التعليق",
    });
    await confirmHide.click();
    await quickHideDialog.getByText(/تعذّر تأكيد الإجراء/).waitFor();
    const editFocusBody = "p08-phase10 keyboard moderation comment revised";
    await lateReporter.call("PATCH", `/community/comments/${focusTarget.id}`, {
      commandId: crypto.randomUUID(),
      text: editFocusBody,
      expectedVersion: focusTarget.version ?? 1,
    });
    await refocus(admin.tab);
    await quickHideDialog.getByText(/تغيّر التعليق أو البلاغ/).waitFor();
    const hideClosure = write(
      admin.tab,
      "POST",
      `/community/me/commands/${focusVisibilityKey}/closure`,
    );
    await receiptButton(quickHideDialog, true).press("Enter");
    check(
      (await read(await hideClosure)).state === "closed",
      "The quick-hide closure did not settle the original key",
    );
    const closedHide = quickHideDialog.getByText(
      /أُغلقت المحاولة دون تنفيذ.*راجع أحدث نسخة/,
    );
    await waitForFocus(admin.tab, closedHide);
    check(
      (await confirmHide.isDisabled()) &&
        (await quickHideDialog.getByRole("textbox").inputValue()) ===
          "p08-phase10 preserved hide reason",
      "Quick-hide closure lost focus, review or its draft",
    );
    await checkNextTab(admin.tab, quickHideDialog);
    await quickHideDialog.getByRole("button", { name: "إلغاء" }).press("Enter");
    await quickHideDialog.waitFor({ state: "hidden" });
    applyHide = true;
    await openQuickHide.press("Enter");
    await confirmHide.click();
    await quickHideDialog.getByText(/تعذّر تأكيد الإجراء/).waitFor();
    await quickHideDialog.getByRole("button", { name: "إلغاء" }).press("Enter");
    await quickHideDialog.waitFor({ state: "hidden" });
    const commentQueueReceipt = admin.tab.getByRole("group", {
      name: new RegExp(focusTarget.id),
    });
    const queuedHideRead = write(
      admin.tab,
      "GET",
      `/community/me/commands/${focusVisibilityKey}`,
    );
    await receiptButton(commentQueueReceipt).press("Enter");
    check(
      (await read(await queuedHideRead)).state === "committed" &&
        hideAttempts === 2,
      "Comments queue replayed or failed to settle its original key",
    );
    const commentsOutcome = admin.tab.getByText("حُفظ قرار المراجعة.", {
      exact: true,
    });
    await waitForFocus(admin.tab, commentsOutcome);
    await admin.tab.keyboard.press("Shift+Tab");
    check(
      await admin.tab.evaluate(() => document.activeElement !== document.body),
      "Comments queue lost its next keyboard stop",
    );
    await admin.tab.unroute(api + focusVisibilityPath, interruptedHide);
    results.push(
      "Quick-hide closure preserves the newer review and reason, and comments queue committed readback returns keyboard focus",
    );

    stage = "primary report closure and reports queue focus";
    const focusReportBody = "p08-phase10 primary report focus";
    await post(otherAdmin, routeList[1], focusReportBody);
    const reportTarget = (
      await otherAdmin.call("GET", lifecycleTargets[1])
    ).items.find(({ body }) => body === focusReportBody);
    const focusReport = await fileReport(
      lateReporter,
      routeList[1][1],
      focusReportBody,
      reportTarget.id,
      "p08-phase10 report for keyboard verification",
    );
    const reportDismissalPath = `/community/admin/reports/${focusReport}/dismissal`;
    let dismissalKey;
    let dismissalAttempts = 0;
    let applyDismissal = false;
    const interruptedDismissal = async (route) => {
      ++dismissalAttempts;
      dismissalKey = route.request().postDataJSON().commandId;
      if (applyDismissal)
        check(
          (await route.fetch()).ok(),
          "The primary dismissal did not persist",
        );
      await route.abort("connectionreset");
    };
    await admin.tab.route(api + reportDismissalPath, interruptedDismissal);
    const { dialog: focusReportDialog } = await findReport(admin, focusReport);
    const focusNote = focusReportDialog.getByLabel(
      "ملاحظات المشرف (سجل داخلي):",
    );
    await focusNote.fill("p08-phase10 unsent moderator note");
    const dismiss = focusReportDialog.getByRole("button", {
      name: "رفض البلاغ",
    });
    await dismiss.press("Enter");
    await focusReportDialog.getByText(/تعذّر تأكيد الإجراء/).waitFor();
    await otherAdmin.call("PATCH", `/community/comments/${reportTarget.id}`, {
      commandId: crypto.randomUUID(),
      text: focusReportBody + " revised",
      expectedVersion: reportTarget.version ?? 1,
    });
    await refocus(admin.tab);
    await focusReportDialog.getByText(/تغيّر التعليق أو البلاغ/).waitFor();
    const reportClosure = write(
      admin.tab,
      "POST",
      `/community/me/commands/${dismissalKey}/closure`,
    );
    await receiptButton(focusReportDialog, true).press("Enter");
    check(
      (await read(await reportClosure)).state === "closed",
      "Primary report closure did not settle the original key",
    );
    const closedReport = focusReportDialog.getByText(
      /أُغلقت المحاولة دون تنفيذ.*راجع أحدث نسخة/,
    );
    await waitForFocus(admin.tab, closedReport);
    check(
      (await dismiss.isDisabled()) &&
        (await focusNote.inputValue()) === "p08-phase10 unsent moderator note",
      "Primary closure discarded its status, focus or note",
    );
    await checkNextTab(admin.tab, focusReportDialog);
    await focusReportDialog
      .getByRole("button", { name: "راجعت أحدث نسخة" })
      .click();
    await dismiss.press("Enter");
    await focusReportDialog.getByText(/تعذّر تأكيد الإجراء/).waitFor();
    await focusReportDialog
      .getByRole("button", { name: "إغلاق النافذة" })
      .press("Enter");
    await focusReportDialog.waitFor({ state: "hidden" });
    const reportQueueReceipt = admin.tab.getByRole("group", {
      name: new RegExp(focusReport),
    });
    const reportQueueClosure = write(
      admin.tab,
      "POST",
      `/community/me/commands/${dismissalKey}/closure`,
    );
    await receiptButton(reportQueueReceipt, true).press("Enter");
    check(
      (await read(await reportQueueClosure)).state === "closed" &&
        dismissalAttempts === 2,
      "Reports queue replayed or lost its original key",
    );
    const reportQueueOutcome = admin.tab.getByText(closedMessage);
    await waitForFocus(admin.tab, reportQueueOutcome);
    await admin.tab.keyboard.press("Shift+Tab");
    check(
      await admin.tab.evaluate(() => document.activeElement !== document.body),
      "Reports queue lost its next keyboard stop",
    );
    results.push(
      "Primary-report closure preserves the note and concurrent review step, and reports queue closure returns keyboard focus",
    );

    stage = "delayed primary receipt honors intentional keyboard movement";
    applyDismissal = true;
    const { dialog: delayedReport } = await findReport(admin, focusReport);
    await delayedReport
      .getByRole("button", { name: "رفض البلاغ" })
      .press("Enter");
    await delayedReport.getByText(/تعذّر تأكيد الإجراء/).waitFor();
    let releasePrimary;
    const heldPrimary = new Promise((resolve) => {
      releasePrimary = resolve;
    });
    const primaryReceiptPath = `/community/me/commands/${dismissalKey}`;
    const holdPrimary = async (route) => {
      await heldPrimary;
      await route.continue();
    };
    await admin.tab.route(api + primaryReceiptPath, holdPrimary);
    const primaryStarted = admin.tab.waitForRequest(api + primaryReceiptPath);
    const primaryReadback = write(admin.tab, "GET", primaryReceiptPath);
    await receiptButton(delayedReport).press("Enter");
    await primaryStarted;
    const closeDelayed = delayedReport.getByRole("button", {
      name: "إغلاق النافذة",
    });
    await closeDelayed.focus();
    releasePrimary();
    check(
      (await read(await primaryReadback)).state === "committed",
      "The primary receipt was not committed",
    );
    await delayedReport
      .getByText("حُفظ قرار المراجعة.", { exact: true })
      .waitFor();
    await delayedReport
      .getByText("مرفوض / تم التجاهل", { exact: true })
      .waitFor();
    check(
      (await focusIs(closeDelayed)) && dismissalAttempts === 3,
      "Delayed primary readback stole focus or replayed the dismissal",
    );
    await checkNextTab(admin.tab, delayedReport);
    await admin.tab.unroute(api + primaryReceiptPath, holdPrimary);
    await admin.tab.unroute(api + reportDismissalPath, interruptedDismissal);
    results.push(
      "Delayed committed primary-report receipt respects keyboard focus moved to an existing control",
    );

    {
      stage = "cached hidden comment and filtered last page";
      const batchReader = await newSession("reader-e");
      const batchReporter = await newSession("reader-f");
      const queuePrefix = "p08-phase11 page boundary";
      const ordinary = [];
      for (let index = 0; index < 9; index += 1) {
        ordinary.push(
          await batchReader.call(
            "POST",
            workEndpoint,
            {
              commandId: crypto.randomUUID(),
              text: `${queuePrefix} ${index}`,
            },
            201,
          ),
        );
      }
      const oldestBody = `${queuePrefix} 0`;
      const oldestId = ordinary[0].commentId;
      await go(otherAdmin.tab, workPath);
      const cacheArea = discussion(otherAdmin.tab);
      await cacheArea.getByText(oldestBody, { exact: true }).waitFor();
      await card(cacheArea, oldestBody)
        .getByRole("button", { name: /إعجاب/ })
        .waitFor();
      const softNavigate = async (tab, path) => {
        await tab.evaluate((path) => window.next.router.push(path), path);
        await tab.waitForURL(web + path);
      };
      await softNavigate(otherAdmin.tab, "/admin/comments");
      await otherAdmin.tab
        .getByRole("textbox", { name: "بحث في التعليقات" })
        .fill(queuePrefix);
      await otherAdmin.tab
        .getByRole("combobox", { name: "تصفية حسب الحالة" })
        .selectOption("visible");
      await otherAdmin.tab
        .getByRole("button", { name: "الصفحة التالية" })
        .click();
      await otherAdmin.tab.getByText(oldestBody, { exact: true }).waitFor();
      const failList = (route) => route.abort("connectionreset");
      const workLists =
        /\/community\/(?:me\/)?works\/p08-proof-manga\/comments\?page=/;
      await otherAdmin.tab.route(workLists, failList);
      await otherAdmin.tab
        .getByTitle("إخفاء التعليق عن القراء", { exact: true })
        .click();
      const queueDialog = otherAdmin.tab.getByRole("dialog", {
        name: "تأكيد إخفاء التعليق",
      });
      const hideFromLastPage = write(
        otherAdmin.tab,
        "PUT",
        visibilityPath(oldestId),
      );
      await queueDialog.getByRole("button", { name: "إخفاء التعليق" }).click();
      await read(await hideFromLastPage);
      await otherAdmin.tab
        .getByText(`${queuePrefix} 1`, { exact: true })
        .waitFor();
      check(
        (await otherAdmin.tab
          .getByText("لا توجد تعليقات مطابقة", { exact: true })
          .count()) === 0,
        "The admin page reported an empty queue with eight matches",
      );
      await softNavigate(otherAdmin.tab, workPath);
      await cacheArea.getByRole("button", { name: "إعادة المحاولة" }).waitFor();
      check(
        (await cacheArea.getByText(oldestBody, { exact: true }).count()) ===
          0 &&
          (await cacheArea
            .getByText(`${queuePrefix} 1`, { exact: true })
            .count()) === 1,
        "A known hidden comment survived the failed refresh or removed its sibling",
      );
      await otherAdmin.tab.unroute(workLists, failList);
      const hiddenDetail = await otherAdmin.call(
        "GET",
        `/community/admin/comments/${oldestId}`,
      );
      check(
        hiddenDetail.comment.visibility === "hidden",
        "The hide was not persisted",
      );
      await otherAdmin.call("PUT", visibilityPath(oldestId), {
        commandId: crypto.randomUUID(),
        visibility: "visible",
        expectedVersion: hiddenDetail.comment.version,
      });
      await cacheArea.getByRole("button", { name: "إعادة المحاولة" }).click();
      await cacheArea.getByText(oldestBody, { exact: true }).waitFor();
      results.push(
        "A persisted moderation hide fixes filtered paging and removes its stale reader row until a fresh restore read",
      );

      stage = "committed create during a same-Work parent retry";
      await go(batchReader.tab, workPath);
      const submittedArea = discussion(batchReader.tab);
      const submittedText = "p08-phase11 exactly one delayed create";
      const dispatched = Promise.withResolvers();
      const releaseCreate = Promise.withResolvers();
      let createWrites = 0;
      const pauseCreate = async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        createWrites++;
        const committed = await route.fetch();
        check(committed.status() === 201, "Delayed create did not commit");
        dispatched.resolve(route.request().postDataJSON().commandId);
        await releaseCreate.promise;
        await route.fulfill({ response: committed });
      };
      await batchReader.tab.route(api + workEndpoint, pauseCreate);
      await composer(submittedArea).fill(submittedText);
      await submitComment(submittedArea).click();
      const detachedKey = await dispatched.promise;
      await batchReader.tab.route(detailUrl, failWork);
      await refocus(batchReader.tab);
      await submittedArea.waitFor({ state: "hidden" });
      await batchReader.tab.unroute(detailUrl, failWork);
      await batchReader.tab
        .getByRole("button", { name: "إعادة المحاولة" })
        .click();
      await submittedArea.waitFor();
      releaseCreate.resolve();
      check(
        (await submitComment(submittedArea).isDisabled()) &&
          (await composer(submittedArea).inputValue()) === submittedText,
        "Original submitted draft lost its guard",
      );
      const resumedReceipt = write(
        batchReader.tab,
        "GET",
        `/community/me/commands/${detachedKey}`,
      );
      await receiptButton(submittedArea).click();
      check(
        (await read(await resumedReceipt)).state === "committed",
        "Replacement composer read the wrong receipt",
      );
      await submittedArea.getByText("نُشر تعليقك.", { exact: true }).waitFor();
      check(
        (await composer(submittedArea).inputValue()) === "" &&
          createWrites === 1,
        "Confirmed detached creation kept the draft or replayed the write",
      );
      await batchReader.tab.unroute(api + workEndpoint, pauseCreate);
      await go(batchReporter.tab, workPath);
      const observedArea = discussion(batchReporter.tab);
      await observedArea.getByText(submittedText, { exact: true }).waitFor();
      check(
        (await observedArea
          .getByText(submittedText, { exact: true })
          .count()) === 1,
        "Independent viewer saw duplicate text",
      );
      results.push(
        "A committed create remains guarded through the real Work remount and reconciles once by its original receipt",
      );

      stage = "confirmed on-card like with failed viewer projection";
      const likedRow = card(observedArea, submittedText);
      const failViewer =
        /\/community\/me\/works\/p08-proof-manga\/comments\?page=/;
      const visibleRow = (
        await batchReporter.call("GET", workEndpoint)
      ).items.find(({ body }) => body === submittedText);
      const likePath = `/community/comments/${visibleRow.id}/like`;
      const likeCommit = async (route) => {
        const committed = await route.fetch();
        await batchReporter.tab.route(failViewer, failList);
        await route.fulfill({ response: committed });
      };
      await batchReporter.tab.route(api + likePath, likeCommit);
      const likeApplied = write(batchReporter.tab, "PUT", likePath);
      await likedRow.getByRole("button", { name: /إعجاب/ }).click();
      await read(await likeApplied);
      await likedRow
        .getByText("حُفظ تغيير الإعجاب على التعليق.", { exact: true })
        .waitFor();
      await observedArea
        .getByRole("button", { name: "إعادة المحاولة" })
        .waitFor();
      const unrefreshedLike = likedRow.getByRole("button", { name: /^إعجاب/ });
      check(
        (await unrefreshedLike.isDisabled()) &&
          (await unrefreshedLike.getAttribute("aria-pressed")) === null,
        "Failed viewer refresh displayed an obsolete like flag",
      );
      await batchReporter.tab.unroute(failViewer, failList);
      await batchReporter.tab.unroute(api + likePath, likeCommit);
      await observedArea
        .getByRole("button", { name: "إعادة المحاولة" })
        .click();
      const authoritativeLike = likedRow.getByRole("button", {
        name: /إلغاء الإعجاب/,
      });
      await authoritativeLike.waitFor();
      check(
        (await authoritativeLike.getAttribute("aria-pressed")) === "true" &&
          /\(1\)/.test(await authoritativeLike.textContent()),
        "Recovering the viewer projection did not show the committed like",
      );
      results.push(
        "An on-card committed like remains perceivable during a viewer outage and recovers its authoritative state",
      );

      stage = "same-key moderator retry focus and stale reviewed selection";
      const reportTargetPath = `/community/comments/${visibleRow.id}/reports`;
      const retryFirst = await batchReporter.call(
        "POST",
        reportTargetPath,
        {
          commandId: crypto.randomUUID(),
          reason: "spam",
          expectedVersion: 1,
        },
        201,
      );
      const retrySecond = await lateReporter.call(
        "POST",
        reportTargetPath,
        {
          commandId: crypto.randomUUID(),
          reason: "spam",
          expectedVersion: 1,
        },
        201,
      );
      const primaryRetry = (await findReport(otherAdmin, retryFirst.reportId))
        .dialog;
      await primaryRetry
        .getByRole("checkbox", { name: "معالجة بلاغات راجعتها" })
        .check();
      await selectReport(primaryRetry, "reader-f", retryFirst.reportId);
      await selectReport(primaryRetry, "reader-d", retrySecond.reportId);
      const retryNote = primaryRetry.getByLabel("ملاحظات المشرف (سجل داخلي):");
      await retryNote.fill("p08-phase11 note to retain");
      const decisionPath = `/community/admin/comments/${visibleRow.id}/resolutions`;
      const decisionKeys = [];
      const retryDelivery = async (route) => {
        decisionKeys.push(route.request().postDataJSON().commandId);
        if (decisionKeys.length === 1) return route.abort("connectionreset");
        if (decisionKeys.length === 2)
          return route.fulfill({
            status: 409,
            json: {
              success: false,
              statusCode: 409,
              code: "COMMUNITY_WRITE_ROLLED_BACK",
              message: "Injected rollback",
              timestamp: new Date().toISOString(),
              requestId: "p08-rollback",
              path: decisionPath,
            },
          });
        return route.continue();
      };
      await otherAdmin.tab.route(api + decisionPath, retryDelivery);
      await primaryRetry
        .getByRole("button", { name: /تأكيد معالجة/ })
        .press("Enter");
      await primaryRetry.getByText(/تعذّر تأكيد الإجراء/).waitFor();
      await receiptButton(primaryRetry).press("Enter");
      const retryControl = primaryRetry.getByRole("button", {
        name: "أعد محاولة الإجراء",
      });
      await retryControl.press("Enter");
      await primaryRetry
        .getByText("تعذّر تأكيد الإجراء. تحقّق من حالته قبل المحاولة مجددًا.", {
          exact: true,
        })
        .waitFor();
      await waitForFocus(otherAdmin.tab, receiptButton(primaryRetry));
      await checkNextTab(otherAdmin.tab, primaryRetry);
      await admin.call(
        "POST",
        `/community/admin/reports/${retrySecond.reportId}/dismissal`,
        {
          commandId: crypto.randomUUID(),
          expectedVersion: 1,
        },
      );
      await receiptButton(primaryRetry).press("Enter");
      const staleDecision = write(otherAdmin.tab, "POST", decisionPath);
      await retryControl.press("Enter");
      await read(await staleDecision, 409);
      await primaryRetry
        .getByRole("button", { name: "إزالة من القرار", exact: true })
        .first()
        .waitFor({ state: "hidden" });
      check(
        decisionKeys.length === 3 &&
          new Set(decisionKeys).size === 1 &&
          (await retryNote.inputValue()) === "p08-phase11 note to retain",
        "Stale replay changed its key or discarded the note",
      );
      const untouchedPrimary = await admin.call(
        "GET",
        `/community/admin/reports/${retryFirst.reportId}`,
      );
      check(
        untouchedPrimary.report.status === "open" &&
          untouchedPrimary.comment.visibility === "visible",
        "Rejected grouped resolution wrote a partial moderation effect",
      );
      const staleClosure = write(
        otherAdmin.tab,
        "POST",
        `/community/me/commands/${decisionKeys[0]}/closure`,
      );
      await receiptButton(primaryRetry, true).click();
      check(
        (await read(await staleClosure)).state === "closed",
        "Stale original decision remained open",
      );
      await selectReport(primaryRetry, "reader-f", retryFirst.reportId);
      const newDecision = write(otherAdmin.tab, "POST", decisionPath);
      await primaryRetry.getByRole("button", { name: /تأكيد معالجة/ }).click();
      await read(await newDecision);
      check(
        decisionKeys.length === 4 && decisionKeys[3] !== decisionKeys[0],
        "Reinspected decision did not receive a new key",
      );
      await otherAdmin.tab.unroute(api + decisionPath, retryDelivery);
      results.push(
        "A failed moderator retry preserves keyboard recovery, and a real stale retry requires a new reviewed selection",
      );
    }

    stage = "withdrawn Chapter create with failing discussion reads";
    await go(author.tab, chapterPath);
    const currentChapterPage = await author.call("GET", chapterDiscussionPath);
    const visibleChapterComment = currentChapterPage.items[0]?.body;
    check(
      visibleChapterComment !== undefined,
      "Expected a visible Chapter comment",
    );
    const deniedArea = discussion(author.tab, true);
    await deniedArea
      .getByText(visibleChapterComment, { exact: true })
      .waitFor();
    await composer(deniedArea).fill("p08-phase12 write on withdrawn Chapter");
    const beforeDenial = await admin.call("GET", chapterAdminPath);
    await admin.call("PUT", `${chapterAdminPath}/publication`, {
      expectedVersion: beforeDenial.chapter.version,
      targetState: "draft",
    });
    const deniedChapterLists = new RegExp(
      chapterDiscussionPath.replace("/community/", "/community/(?:me/)?") +
        "\\?page=",
    );
    const unavailableList = (route) => route.abort("connectionreset");
    await author.tab.route(deniedChapterLists, unavailableList);
    try {
      const blockedWrite = write(author.tab, "POST", chapterDiscussionPath);
      await submitComment(deniedArea).click();
      await read(await blockedWrite, 404);
      await deniedArea
        .getByRole("status")
        .filter({ hasText: "لم يعد العنصر متاحًا. حدّث القائمة." })
        .waitFor();
      check(
        (await deniedArea
          .getByText(visibleChapterComment, { exact: true })
          .count()) === 0,
        "A rejected create left the withdrawn discussion visible",
      );
    } finally {
      await author.tab.unroute(deniedChapterLists, unavailableList);
      const withdrawn = await admin.call("GET", chapterAdminPath);
      await admin.call("PUT", `${chapterAdminPath}/publication`, {
        expectedVersion: withdrawn.chapter.version,
        targetState: "published",
      });
    }
    await deniedArea.getByRole("button", { name: "إعادة المحاولة" }).click();
    await deniedArea
      .getByText(visibleChapterComment, { exact: true })
      .waitFor();
    check(
      (await deniedArea
        .getByText("p08-phase12 write on withdrawn Chapter", { exact: true })
        .count()) === 0,
      "The rejected create produced a comment",
    );
    results.push(
      "A rejected create retires the withdrawn Chapter discussion through a read outage and read retry recovers it after republication",
    );

    stage = "committed inline report across a same-Work remount";
    const { phaseAuthor, phaseReporter, detachedBody, detachedFilingPath } =
      await runInlineReport(admin);

    stage = "same-titled Chapters are distinguishable in moderation";
    const secondChapter = await author.call(
      "GET",
      "/reader/works/p08-proof-novel/chapters/4",
    );
    const chapter4Body = "p08-phase12 other same-titled Chapter";
    await phaseAuthor.call(
      "POST",
      `/community/works/p08-proof-novel/chapters/${secondChapter.chapterId}/comments`,
      {
        commandId: crypto.randomUUID(),
        text: chapter4Body,
      },
      201,
    );
    await go(admin.tab, "/admin/comments");
    const workFilter = admin.tab.getByRole("combobox", {
      name: "تصفية حسب العمل",
    });
    await workFilter.selectOption({
      label: "p08-proof-novel — p08-proof-novel",
    });
    const chapterFilter = admin.tab.getByRole("combobox", {
      name: "تصفية حسب الفصل",
    });
    await chapterFilter.selectOption({ label: "الفصل 4 — عنوان فصل متطابق" });
    await admin.tab.getByText(chapter4Body, { exact: true }).waitFor();
    await chapterFilter.selectOption({ label: "الفصل 2 — عنوان فصل متطابق" });
    await admin.tab
      .getByText(chapter4Body, { exact: true })
      .waitFor({ state: "hidden" });
    results.push(
      "The existing Chapter filter exposes distinct labels for same-titled Chapters and switches between their exact persisted rows",
    );

    stage = "moderator returns to a fresh reports queue and badge";
    const adminTab = otherAdmin.tab;
    await go(adminTab, "/admin/reports");
    const initialQueue = await otherAdmin.call(
      "POST",
      "/community/admin/reports/search",
      { page: 1 },
    );
    const activeReports = (queue) =>
      queue.totals.open + queue.totals.underReview;
    const reportBadge = adminTab.locator('a[href="/admin/reports"]').first();
    await reportBadge
      .getByText(activeReports(initialQueue).toLocaleString("ar-EG"), {
        exact: true,
      })
      .waitFor();
    const navigateInApp = async (path) => {
      await adminTab.evaluate(
        (destination) => window.next.router.push(destination),
        path,
      );
      await adminTab.waitForURL(web + path);
    };
    await navigateInApp(workPath);
    const adminReaderCard = card(discussion(adminTab), detachedBody);
    await adminReaderCard
      .getByRole("button", { name: "إبلاغ", exact: true })
      .click();
    await adminReaderCard.getByLabel("سبب البلاغ").selectOption("spam");
    await adminReaderCard
      .getByLabel("وصف البلاغ")
      .fill("p08-phase12 moderator filing");
    const staffFiling = write(adminTab, "POST", detachedFilingPath);
    await adminReaderCard.getByRole("button", { name: "إرسال البلاغ" }).click();
    const staffReceipt = await read(await staffFiling, 201);
    await adminReaderCard
      .getByText("أُرسل البلاغ للمراجعة.", { exact: true })
      .waitFor();
    await navigateInApp("/admin/reports");
    await reportBadge
      .getByText((activeReports(initialQueue) + 1).toLocaleString("ar-EG"), {
        exact: true,
      })
      .waitFor();
    const updatedQueue = await otherAdmin.call(
      "POST",
      "/community/admin/reports/search",
      { page: 1 },
    );
    check(
      activeReports(updatedQueue) === activeReports(initialQueue) + 1 &&
        updatedQueue.items[0]?.id === staffReceipt.reportId,
      "The return badge or queue disagrees with persisted reports",
    );
    await adminTab
      .getByRole("textbox", { name: "بحث في البلاغات" })
      .fill(staffReceipt.reportId);
    await adminTab.getByText(detachedBody, { exact: true }).waitFor();
    results.push(
      "Same-tab navigation returns an administrator to the updated queue and active-report badge after a real reader filing",
    );

    stage = "queue metrics and badge reject an inconsistent snapshot";
    const reportsEndpoint = `${api}/community/admin/reports/search`;
    const replaceBrowserResponse = (route, response, json, override = {}) => {
      const headers = response.headers();
      delete headers["content-length"];
      delete headers["content-encoding"];
      return route.fulfill({
        json,
        status: override.status ?? response.status(),
        headers: { ...headers, ...override.headers },
      });
    };
    const inconsistentTotals = async (route) => {
      const response = await route.fetch();
      const envelope = await response.json();
      if (response.ok()) {
        check(
          envelope.data.items.length > 0,
          "Expected a persisted report page",
        );
        const totals = envelope.data.totals;
        totals.open =
          totals.underReview =
          totals.resolved =
          totals.dismissed =
            0;
      }
      await replaceBrowserResponse(route, response, envelope);
    };
    await admin.tab.route(reportsEndpoint, inconsistentTotals);
    await go(admin.tab, "/admin/reports");
    await admin.tab.getByText("تعذّر تحميل البلاغات. أعد المحاولة.").waitFor();
    await admin.tab.getByLabel("عدد البلاغات غير متاح").waitFor();
    await admin.tab.unroute(reportsEndpoint, inconsistentTotals);
    await admin.tab
      .getByRole("button", { name: "إعادة المحاولة", exact: true })
      .click();
    await admin.tab.getByTitle("فحص المحتوى وتفاصيل البلاغ").first().waitFor();
    await admin.tab
      .getByLabel("عدد البلاغات غير متاح")
      .waitFor({ state: "hidden" });
    results.push(
      "Inconsistent totals suppress both the persisted reports queue and its badge until a valid retry",
    );

    stage = "report outcome remains locked to the original retry";
    const phaseModerator = await newSession("p08-phase13-admin");
    const resolutionBody = "P08 authenticated resolution retry";
    const resolutionComment = await phaseAuthor.call(
      "POST",
      workEndpoint,
      {
        text: resolutionBody,
        commandId: crypto.randomUUID(),
      },
      201,
    );
    const filedResolution = await phaseReporter.call(
      "POST",
      `/community/comments/${resolutionComment.commentId}/reports`,
      {
        commandId: crypto.randomUUID(),
        expectedVersion: resolutionComment.version,
        reason: "spam",
      },
      201,
    );
    const { dialog: resolutionDialog } = await findReport(
      phaseModerator,
      filedResolution.reportId,
    );
    const resolutionPath = `/community/admin/comments/${resolutionComment.commentId}/resolutions`;
    const resolutionRequests = [];
    const firstResolution = Promise.withResolvers();
    const releaseResolution = Promise.withResolvers();
    const holdResolution = async (route) => {
      resolutionRequests.push(route.request().postDataJSON());
      if (resolutionRequests.length !== 1) return route.continue();
      firstResolution.resolve();
      await releaseResolution.promise;
      await route.abort("connectionreset");
    };
    await phaseModerator.tab.route(api + resolutionPath, holdResolution);
    await resolutionDialog
      .getByRole("button", { name: "تنفيذ المعالجة" })
      .click();
    await firstResolution.promise;
    const outcome = resolutionDialog.getByLabel("نوع الإجراء:");
    check(
      (await outcome.isDisabled()) &&
        (await outcome.inputValue()) === "comment_hidden",
      "Pending resolution can be changed",
    );
    releaseResolution.resolve();
    await resolutionDialog.getByText(/تعذّر تأكيد الإجراء/).waitFor();
    await receiptButton(resolutionDialog).click();
    const retried = write(phaseModerator.tab, "POST", resolutionPath);
    await resolutionDialog
      .getByRole("button", { name: "أعد محاولة الإجراء" })
      .click();
    await read(await retried);
    await resolutionDialog.getByText("حُفظ قرار المراجعة.").waitFor();
    await phaseModerator.tab.unroute(api + resolutionPath, holdResolution);
    const resolved = await phaseModerator.call(
      "GET",
      `/community/admin/reports/${filedResolution.reportId}`,
    );
    check(
      JSON.stringify(resolutionRequests[0]) ===
        JSON.stringify(resolutionRequests[1]) &&
        resolved.report.outcome === "comment_hidden" &&
        resolved.comment.visibility === "hidden",
      "The persisted outcome diverged from the original review",
    );
    results.push(
      "A locked hide outcome matches the original UUID, reviewed report and persisted hidden disposition after an identical retry",
    );

    stage = "closed moderator attempt survives reopening the same report";
    const closureComment = await phaseAuthor.call(
      "POST",
      workEndpoint,
      {
        text: "P08 reopened report closure",
        commandId: crypto.randomUUID(),
      },
      201,
    );
    const closureFiling = await phaseReporter.call(
      "POST",
      `/community/comments/${closureComment.commentId}/reports`,
      {
        commandId: crypto.randomUUID(),
        expectedVersion: closureComment.version,
        reason: "spam",
      },
      201,
    );
    const { dialog: closureDialog, opener: reopenReport } = await findReport(
      phaseModerator,
      closureFiling.reportId,
    );
    const closureResolutionPath = `/community/admin/comments/${closureComment.commentId}/resolutions`;
    let detachedKey;
    let detachedWriteCount = 0;
    const blockResolution = async (route) => {
      detachedWriteCount += 1;
      detachedKey = route.request().postDataJSON().commandId;
      await route.abort("connectionreset");
    };
    await phaseModerator.tab.route(
      api + closureResolutionPath,
      blockResolution,
    );
    await closureDialog.getByLabel("نوع الإجراء:").selectOption("duplicate");
    await closureDialog.getByRole("button", { name: "تنفيذ المعالجة" }).click();
    await closureDialog.getByText(/تعذّر تأكيد الإجراء/).waitFor();
    await phaseModerator.tab.unroute(
      api + closureResolutionPath,
      blockResolution,
    );
    const detachedPath = `/community/me/commands/${detachedKey}`;
    const closureCommitted = Promise.withResolvers();
    const releaseClosure = Promise.withResolvers();
    const holdClosure = async (route) => {
      const response = await route.fetch();
      closureCommitted.resolve(response.status());
      await releaseClosure.promise;
      await route.fulfill({ response });
    };
    await phaseModerator.tab.route(
      api + detachedPath + "/closure",
      holdClosure,
    );
    await receiptButton(closureDialog, true).click();
    check(
      (await closureCommitted.promise) === 200,
      "Original closure failed to persist",
    );
    await closureDialog.getByRole("button", { name: "إغلاق النافذة" }).click();
    await reopenReport.click();
    await closureDialog.getByText(/نص التعليق وقت البلاغ/).waitFor();
    check(
      (await closureDialog.getByLabel("نوع الإجراء:").count()) === 0,
      "Reopened detail guessed the outcome of the prior decision",
    );
    releaseClosure.resolve();
    await phaseModerator.tab.reload();
    const { dialog: reloadedClosureDialog } = await findReport(
      phaseModerator,
      closureFiling.reportId,
    );
    check(
      (await reloadedClosureDialog.getByLabel("نوع الإجراء:").count()) === 0,
      "Reloaded detail guessed the outcome of the prior decision",
    );
    const closureReadback = write(phaseModerator.tab, "GET", detachedPath);
    await receiptButton(closureDialog).click();
    check(
      (await read(await closureReadback)).state === "closed",
      "Reopened report did not check the original closure",
    );
    await closureDialog.getByText(/أُغلقت المحاولة دون تنفيذ/).waitFor();
    check(
      detachedWriteCount === 1,
      "Reopening or readback resent the resolution",
    );
    await closureDialog.getByLabel("نوع الإجراء:").selectOption("no_violation");
    const freshResolution = write(
      phaseModerator.tab,
      "POST",
      closureResolutionPath,
    );
    await closureDialog.getByRole("button", { name: "تنفيذ المعالجة" }).click();
    check(
      (await read(await freshResolution)).commandId !== detachedKey,
      "New decision reused the closed key",
    );
    const freshDisposition = await phaseModerator.call(
      "GET",
      `/community/admin/reports/${closureFiling.reportId}`,
    );
    check(
      freshDisposition.report.outcome === "no_violation" &&
        freshDisposition.comment.visibility === "visible",
      "Fresh decision changed the original visibility",
    );
    results.push(
      "A pending non-hide decision survives reopening and reload without a guessed outcome, and a fresh decision uses a distinct key",
    );

    stage = "Work labels and Chapter choice retry";
    const workSlugs = Array.from(
      { length: 9 },
      (_, index) => `p08-filter-${index}`,
    );
    const filterRows = [];
    for (const slug of workSlugs) {
      const descriptor = await phaseAuthor.call(
        "GET",
        `/reader/works/${slug}/chapters/1`,
      );
      const text = `Persisted Chapter comment for ${slug}`;
      const ack = await phaseAuthor.call(
        "POST",
        `/community/works/${slug}/chapters/${descriptor.chapterId}/comments`,
        { text, commandId: crypto.randomUUID() },
        201,
      );
      filterRows.push({ text, id: ack.commentId });
    }
    const commentTab = phaseModerator.tab;
    await go(commentTab, "/admin/comments");
    const works = commentTab.getByLabel("تصفية حسب العمل");
    const firstWorkLabel = "A same-titled Work — p08-filter-0";
    const secondWorkLabel = "A same-titled Work — p08-filter-1";
    const choicesEndpoint = `${api}/community/admin/choices/search`;
    let chapterFailures = 0;
    const limitChapterChoice = async (route) => {
      if (
        route.request().postDataJSON().kind !== "chapter" ||
        chapterFailures > 0
      )
        return route.continue();
      chapterFailures += 1;
      const response = await route.fetch();
      const envelope = await response.json();
      await replaceBrowserResponse(
        route,
        response,
        {
          success: false,
          statusCode: 429,
          code: "RATE_LIMIT_EXCEEDED",
          message: "Rate limited",
          path: envelope.path,
          timestamp: envelope.timestamp,
          requestId: envelope.requestId,
        },
        {
          status: 429,
        },
      );
    };
    await commentTab.route(choicesEndpoint, limitChapterChoice);
    await works.selectOption({ label: firstWorkLabel });
    await commentTab.getByText(filterRows[0].text, { exact: true }).waitFor();
    await commentTab
      .getByRole("status")
      .filter({
        hasText: "تمهّل قليلًا ثم أعد المحاولة.",
      })
      .waitFor();
    await commentTab
      .getByRole("button", { name: "إعادة المحاولة", exact: true })
      .click();
    const chapters = commentTab.getByLabel("تصفية حسب الفصل");
    await chapters.selectOption({ label: "الفصل 1 — عنوان فصل متطابق" });
    await commentTab.getByText(filterRows[0].text, { exact: true }).waitFor();
    await commentTab
      .getByRole("button", { name: "خيارات الأعمال التالية" })
      .click();
    await works
      .getByRole("option", { name: /p08-filter-8/ })
      .waitFor({ state: "attached" });
    check(
      (await works.locator("option:checked").textContent()) === firstWorkLabel,
      "Paging hid the selected Work label",
    );
    await commentTab
      .getByRole("button", { name: "خيارات الأعمال السابقة" })
      .click();
    await works.selectOption({ label: secondWorkLabel });
    await chapters.selectOption({ label: "الفصل 1 — عنوان فصل متطابق" });
    await commentTab.getByText(filterRows[1].text, { exact: true }).waitFor();
    check(
      !(await commentTab
        .getByText(filterRows[0].text, { exact: true })
        .isVisible()),
      "The wrong Work's comment survived",
    );
    await commentTab.unroute(choicesEndpoint, limitChapterChoice);
    results.push(
      "A Chapter-choice 429 without a delay uses the Arabic fallback and retries without changing the selected Work",
    );
    results.push(
      "Same-titled Works stay distinguishable across choice pages and select only their persisted Chapter comments",
    );

    stage = "keyboard navigation through a direct comment hide";
    const detailOpener = commentTab.getByTitle("عرض التفاصيل", { exact: true });
    await detailOpener.press("Enter");
    const keyboardHideDialog = commentTab.getByRole("dialog", {
      name: "تفاصيل التعليق",
    });
    const hideComment = keyboardHideDialog.getByRole("button", {
      name: "إخفاء التعليق",
      exact: true,
    });
    await hideComment.press("Enter");
    const hideReason = keyboardHideDialog.getByRole("textbox", {
      name: "سبب الإخفاء",
    });
    await waitForFocus(commentTab, hideReason);
    await keyboardHideDialog
      .getByRole("button", { name: "إلغاء" })
      .press("Enter");
    await waitForFocus(commentTab, hideComment);
    await hideComment.press("Enter");
    await hideReason.fill("P08 persisted keyboard hide");
    await keyboardHideDialog
      .getByRole("button", { name: "تأكيد الإخفاء" })
      .press("Enter");
    stage = "keyboard focus after a confirmed direct hide";
    await waitForFocus(
      commentTab,
      keyboardHideDialog.getByText("حُفظ قرار المراجعة."),
    );
    const hiddenDetail = await phaseModerator.call(
      "GET",
      `/community/admin/comments/${filterRows[1].id}`,
    );
    check(
      hiddenDetail.comment.visibility === "hidden" &&
        hiddenDetail.hiddenReason === "P08 persisted keyboard hide",
      "The keyboard hide did not persist",
    );
    stage = "keyboard focus after escaping the comment detail";
    await commentTab.keyboard.press("Escape");
    await waitForFocus(commentTab, detailOpener);
    results.push(
      "Keyboard focus follows the existing comment dialog through open, cancel, confirmed hide and Escape",
    );

    stage = "keyboard focus for restore and cancellation during a pending hide";
    await detailOpener.press("Enter");
    const keyboardVisibilityPath = `/community/admin/comments/${filterRows[1].id}/visibility`;
    const dialogHasFocus = () =>
      keyboardHideDialog.evaluate((node) =>
        node.contains(document.activeElement),
      );
    for (const visibility of ["visible", "hidden"]) {
      const persisted = Promise.withResolvers();
      const release = Promise.withResolvers();
      let requests = 0;
      const holdVisibility = async (route) => {
        requests += 1;
        const response = await route.fetch();
        persisted.resolve(response.status());
        await release.promise;
        await route.fulfill({ response });
      };
      await commentTab.route(api + keyboardVisibilityPath, holdVisibility);
      if (visibility === "visible") {
        await keyboardHideDialog
          .getByRole("button", { name: "استعادة التعليق" })
          .press("Enter");
      } else {
        await hideComment.press("Enter");
        await hideReason.fill("P08 keyboard cancel while saving");
        await keyboardHideDialog
          .getByRole("button", { name: "تأكيد الإخفاء" })
          .press("Enter");
      }
      check(
        (await persisted.promise) === 200,
        "Visibility command did not commit",
      );
      if (visibility === "hidden") {
        await keyboardHideDialog
          .getByRole("button", { name: "إلغاء" })
          .press("Enter");
      }
      check(
        await dialogHasFocus(),
        "Focus escaped the dialog while visibility was pending",
      );
      release.resolve();
      await waitForFocus(
        commentTab,
        keyboardHideDialog.getByText("حُفظ قرار المراجعة.", { exact: true }),
      );
      const detail = await phaseModerator.call(
        "GET",
        `/community/admin/comments/${filterRows[1].id}`,
      );
      check(
        detail.comment.visibility === visibility && requests === 1,
        "Keyboard action did not settle exactly one visibility change",
      );
      await commentTab.unroute(api + keyboardVisibilityPath, holdVisibility);
    }
    await commentTab.screenshot({
      path: `${phaseExitOutput}/${phaseName}-visibility-focus-wide.png`,
      animations: "disabled",
    });
    await commentTab.keyboard.press("Escape");
    await waitForFocus(commentTab, detailOpener);
    results.push(
      "The keyboard retains dialog focus for delayed persisted restore and pending hide cancellation, then Escape returns to the queue",
    );

    stage = "late original after a genuine cross-origin rate-limited retry";
    const rateReader = await newSession("p08-phase14-reader");
    const lateDraftText = "P08 original delayed across the retry rate limit";
    const lateWork = "/story/p08-filter-0";
    const lateWorkEndpoint = "/community/works/p08-filter-0/comments";
    const lateArea = discussion(rateReader.tab);
    await go(rateReader.tab, lateWork);
    await composer(lateArea).fill(lateDraftText);
    const lateWrites = [];
    const delayOriginal = async (route) => {
      lateWrites.push(route.request().postDataJSON());
      if (lateWrites.length === 1) return route.abort("connectionreset");
      return route.continue();
    };
    await rateReader.tab.route(api + lateWorkEndpoint, delayOriginal);
    await submitComment(lateArea).click();
    await lateArea.getByText(/تعذّر تأكيد الإجراء/).waitFor();
    const readerWriteLimit = "__FURY_COMMUNITY_WRITE_LIMIT__";
    check(
      Number.isSafeInteger(readerWriteLimit),
      "Missing active reader write limit",
    );
    for (let count = 0; count < readerWriteLimit; count += 1) {
      await rateReader.call(
        "PUT",
        `/community/comments/${filterRows[0].id}/like`,
        {
          commandId: crypto.randomUUID(),
          expectedLikeVersion: 0,
          liked: false,
        },
      );
    }
    const lateReceiptPath = `/community/me/commands/${lateWrites[0].commandId}`;
    const firstReceipt = write(rateReader.tab, "GET", lateReceiptPath);
    await receiptButton(lateArea).click();
    check(
      (await read(await firstReceipt)).state === "unconfirmed",
      "The held original already settled",
    );
    const limited = write(rateReader.tab, "POST", lateWorkEndpoint);
    await lateArea.getByRole("button", { name: "أعد محاولة الإجراء" }).click();
    const limitedResponse = await limited;
    await read(limitedResponse, 429);
    const seconds = Number(await limitedResponse.headerValue("retry-after"));
    check(
      Number.isInteger(seconds) && seconds > 0,
      "The real 429 omitted its retry delay",
    );
    const displayedDelay = await rateReader.tab.evaluate(
      (delay) => delay.toLocaleString("ar"),
      seconds,
    );
    await lateArea
      .getByText(`تمهّل ${displayedDelay} ثانية ثم أعد المحاولة.`, {
        exact: true,
      })
      .waitFor();
    check(
      (await submitComment(lateArea).isDisabled()) &&
        (await composer(lateArea).inputValue()) === lateDraftText &&
        lateWrites.length === 2 &&
        lateWrites[1].commandId === lateWrites[0].commandId,
      "The rate-limited retry unlocked a new send, discarded the draft, or changed the key",
    );
    await rateReader.tab.screenshot({
      path: `${phaseExitOutput}/${phaseName}-cross-origin-retry-wide.png`,
      animations: "disabled",
    });
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
    // Deliver the first captured request after its browser connection was lost.
    const original = await rateReader.call(
      "POST",
      lateWorkEndpoint,
      lateWrites[0],
      201,
    );
    const lateReceipt = write(rateReader.tab, "GET", lateReceiptPath);
    await receiptButton(lateArea).click();
    check(
      (await read(await lateReceipt)).ack.commentId === original.commentId,
      "Receipt refers to a different command",
    );
    await lateArea.getByText("نُشر تعليقك.", { exact: true }).waitFor();
    const latePage = await rateReader.call("GET", lateWorkEndpoint);
    check(
      latePage.items.filter((item) => item.body === lateDraftText).length ===
        1 &&
        lateWrites.length === 2 &&
        (await composer(lateArea).inputValue()) === "",
      "Late commit lost the original result or produced a duplicate",
    );
    await rateReader.tab.unroute(api + lateWorkEndpoint, delayOriginal);
    results.push(
      "A genuine cross-origin 429 exposes its delay to the browser, keeps the original key and draft, and readback confirms one late persisted comment",
    );

    {
      const currentAccountUrl = `${api}/users/me`;
      const sessionFailure = (status) => (route) =>
        route.fulfill({
          status,
          headers: {
            "access-control-allow-origin": web,
            "access-control-allow-credentials": "true",
          },
          json: {
            success: false,
            statusCode: status,
            code: status === 403 ? "FORBIDDEN" : "SERVICE_UNAVAILABLE",
            message: "Controlled session response",
            requestId: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            path: new URL(route.request().url()).pathname,
          },
        });
      const recoverSession = async (tab, retry, handler) => {
        await tab.unroute(currentAccountUrl, handler);
        const fresh = tab.waitForResponse(
          (response) => response.url() === currentAccountUrl && response.ok(),
        );
        await retry.press("Enter");
        await fresh;
      };
      const assertInput = async (tab, locator, expected) => {
        await locator.waitFor();
        await tab.waitForFunction(
          ({ selector, value }) =>
            Array.from(document.querySelectorAll(selector)).some(
              (field) => field.value === value,
            ),
          { selector: "textarea", value: expected },
        );
        check(
          (await locator.inputValue()) === expected,
          "Recovery changed the draft",
        );
      };

      stage = "guest pagination after an independent deletion";
      const pageAuthor = await newSession("p08-phase15-author");
      const phaseAdmin = await newSession("p08-phase15-moderator-admin");
      const guestWork = "/story/p08-filter-8";
      const guestEndpoint = "/community/works/p08-filter-8/comments";
      const oldestBody = "P08 guest pagination oldest comment";
      const oldest = await pageAuthor.call(
        "POST",
        guestEndpoint,
        { commandId: crypto.randomUUID(), text: oldestBody },
        201,
      );
      for (let index = 1; index <= 25; index++) {
        await pageAuthor.call(
          "POST",
          guestEndpoint,
          {
            commandId: crypto.randomUUID(),
            text: `P08 guest pagination row ${index}`,
          },
          201,
        );
      }
      let guestPrivateReads = 0;
      const countGuestReads = (request) => {
        if (request.url().includes("/community/me/")) guestPrivateReads++;
      };
      guest.tab.on("request", countGuestReads);
      const deniedVisitor = await guest.context.newPage();
      deniedVisitor.setDefaultTimeout(10000);
      const denyVisitor = sessionFailure(403);
      deniedVisitor.on("request", countGuestReads);
      await deniedVisitor.route(`${api}/auth/refresh`, denyVisitor);
      await go(deniedVisitor, guestWork);
      const deniedArea = discussion(deniedVisitor);
      await deniedArea.getByText(/تعذّر تنفيذ الإجراء بهذا الحساب/).waitFor();
      await deniedArea.getByRole("button", { name: "الصفحة التالية" }).click();
      await deniedArea.getByText(oldestBody, { exact: true }).waitFor();
      await go(guest.tab, guestWork);
      const pagedGuest = discussion(guest.tab);
      await pagedGuest.getByRole("button", { name: "الصفحة التالية" }).click();
      await pagedGuest.getByText(oldestBody, { exact: true }).waitFor();
      await pageAuthor.call(
        "POST",
        `/community/comments/${oldest.commentId}/deletion`,
        { commandId: crypto.randomUUID(), expectedVersion: oldest.version },
      );
      await refocus(guest.tab);
      await pagedGuest
        .getByText("P08 guest pagination row 25", { exact: true })
        .waitFor();
      check(
        (await pagedGuest.getByText("الصفحة 2", { exact: true }).count()) ===
          0 &&
          guestPrivateReads === 0 &&
          (await guest.call("GET", guestEndpoint)).pagination.total === 25,
        "Guest pagination did not reconcile to the settled public page",
      );
      guest.tab.off("request", countGuestReads);
      await refocus(deniedVisitor);
      await deniedArea
        .getByText("P08 guest pagination row 25", { exact: true })
        .waitFor();
      check(
        (await deniedArea.getByText("الصفحة 2", { exact: true }).count()) ===
          0 &&
          (await deniedArea
            .getByText(/تعذّر تنفيذ الإجراء بهذا الحساب/)
            .isVisible()) &&
          guestPrivateReads === 0,
        "Session denial prevented public pagination or paging entered the private projection",
      );
      await deniedVisitor.screenshot({
        path: `${phaseExitOutput}/${phaseName}-public-page-after-denial-wide.png`,
        animations: "disabled",
      });
      await deniedVisitor.close();
      results.push(
        "Public paging after session denial reconciles an independent deletion with no private reads",
      );
      await guest.tab.screenshot({
        path: `${phaseExitOutput}/${phaseName}-guest-pagination-wide.png`,
        animations: "disabled",
      });
      results.push(
        "A guest on page two follows the authoritative public pagination after an independent writer deletes its sole comment",
      );

      stage =
        "cross-tab session check fails and is retried on the mounted discussion";
      await go(pageAuthor.tab, guestWork);
      const mountedArea = discussion(pageAuthor.tab);
      await composer(mountedArea).fill(
        "P08 draft belonging to the removed generation",
      );
      const otherTab = await pageAuthor.context.newPage();
      await go(otherTab, "/robots.txt");
      const generationKey = "fury.auth-generation.v1";
      const originalGeneration = await otherTab.evaluate(
        (key) => localStorage.getItem(key),
        generationKey,
      );
      let releaseSession;
      const waitingForSession = new Promise((resolve) => {
        releaseSession = resolve;
      });
      const failSession = async (route) => {
        await waitingForSession;
        await route.fulfill({
          status: 503,
          headers: {
            "access-control-allow-origin": web,
            "access-control-allow-credentials": "true",
          },
          json: {
            success: false,
            statusCode: 503,
            code: "SERVICE_UNAVAILABLE",
            message: "Injected session outage",
            requestId: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            path: new URL(currentAccountUrl).pathname,
          },
        });
      };
      const signIn = mountedArea.getByRole("link", {
        name: "سجّل الدخول للمتابعة.",
      });
      const visibleComment = mountedArea.getByText(
        "P08 guest pagination row 25",
        { exact: true },
      );
      let communityWrites = 0;
      const countCommunityWrites = (request) => {
        if (
          request.url().startsWith(api + "/community/") &&
          !["GET", "OPTIONS"].includes(request.method())
        )
          communityWrites++;
      };
      pageAuthor.tab.on("request", countCommunityWrites);
      await pageAuthor.tab.route(currentAccountUrl, failSession);
      const revalidating = pageAuthor.tab.waitForRequest(currentAccountUrl);
      await otherTab.evaluate(
        (key) => localStorage.removeItem(key),
        generationKey,
      );
      await revalidating;
      await composer(mountedArea).waitFor({ state: "hidden" });
      await visibleComment.waitFor();
      check(
        (await signIn.count()) === 0,
        "An unresolved session appeared anonymous",
      );
      await pageAuthor.tab.setViewportSize({ width: 390, height: 844 });
      releaseSession();
      const failure = mountedArea.getByRole("status").filter({
        hasText:
          "تعذّر التحقق من تسجيل الدخول. أعد المحاولة للمشاركة في التعليقات.",
      });
      const retrySession = failure.getByRole("button", {
        name: "إعادة المحاولة",
      });
      await retrySession.waitFor();
      check(
        (await signIn.count()) === 0 &&
          (await composer(mountedArea).count()) === 0 &&
          (await visibleComment.isVisible()),
        "Failed revalidation misrepresented the session or affected the public discussion",
      );
      await failure.scrollIntoViewIfNeeded();
      await pageAuthor.tab.screenshot({
        path: `${phaseExitOutput}/${phaseName}-session-retry-narrow.png`,
        animations: "disabled",
      });
      await pageAuthor.tab.unroute(currentAccountUrl, failSession);
      const retriedSession = pageAuthor.tab.waitForResponse(
        (response) => response.url() === currentAccountUrl && response.ok(),
      );
      await retrySession.press("Enter");
      await retriedSession;
      await composer(mountedArea).waitFor();
      check(
        (await composer(mountedArea).inputValue()) === "" &&
          (await visibleComment.isVisible()) &&
          (await failure.count()) === 0 &&
          communityWrites === 0 &&
          (await otherTab.evaluate(
            (key) => localStorage.getItem(key),
            generationKey,
          )) !== originalGeneration,
        "The session retry did not restore the Work with a fresh composer and zero community writes",
      );
      pageAuthor.tab.off("request", countCommunityWrites);
      await pageAuthor.tab.setViewportSize({ width: 1366, height: 900 });
      await otherTab.close();
      results.push(
        "A mounted Work keeps public comments during failed cross-tab revalidation and restores an empty composer after a deliberate session retry, with zero community writes",
      );

      stage = "a transient session failure with a cached Work reader";
      const cachedDraft = "P08 cached reader draft during a session outage";
      await composer(mountedArea).fill(cachedDraft);
      const interruptSession = sessionFailure(503);
      pageAuthor.tab.on("request", countCommunityWrites);
      await pageAuthor.tab.route(currentAccountUrl, interruptSession);
      await refocus(pageAuthor.tab);
      const workOutage = mountedArea.getByRole("status").filter({
        hasText:
          "تعذّر التحقق من تسجيل الدخول. أعد المحاولة للمشاركة في التعليقات.",
      });
      await workOutage.waitFor();
      check(
        (await composer(mountedArea).inputValue()) === cachedDraft &&
          (await visibleComment.isVisible()),
        "The session outage changed the Work draft or its public rows",
      );
      await pageAuthor.tab.setViewportSize({ width: 390, height: 844 });
      await workOutage.scrollIntoViewIfNeeded();
      await pageAuthor.tab.screenshot({
        path: `${phaseExitOutput}/${phaseName}-cached-session-retry-narrow.png`,
        animations: "disabled",
      });
      await recoverSession(
        pageAuthor.tab,
        workOutage.getByRole("button", { name: "إعادة المحاولة" }),
        interruptSession,
      );
      await workOutage.waitFor({ state: "hidden" });
      check(
        (await composer(mountedArea).inputValue()) === cachedDraft &&
          communityWrites === 0,
        "A deliberate Work session retry changed the draft or dispatched a write",
      );
      pageAuthor.tab.off("request", countCommunityWrites);
      results.push(
        "A cached Work reader retries a session-only 503 and keeps the same draft, with public rows and zero writes",
      );

      stage = "session denial retires cached participation on a mounted Work";
      await pageAuthor.tab.setViewportSize({ width: 390, height: 844 });
      await composer(mountedArea).fill(
        "P08 cached draft before session denial",
      );
      await composer(mountedArea).scrollIntoViewIfNeeded();
      await pageAuthor.tab.screenshot({
        path: `${phaseExitOutput}/${phaseName}-before-session-denial-narrow.png`,
        animations: "disabled",
      });
      let sessionChecks = 0;
      const denyThenFailSession = async (route) => {
        ++sessionChecks;
        const forbidden = sessionChecks === 1;
        const status = forbidden ? 403 : 503;
        await route.fulfill({
          status,
          headers: {
            "access-control-allow-origin": web,
            "access-control-allow-credentials": "true",
          },
          json: {
            success: false,
            statusCode: status,
            code: forbidden ? "FORBIDDEN" : "SERVICE_UNAVAILABLE",
            message: "Controlled session response",
            requestId: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            path: new URL(currentAccountUrl).pathname,
          },
        });
      };
      pageAuthor.tab.on("request", countCommunityWrites);
      await pageAuthor.tab.route(currentAccountUrl, denyThenFailSession);
      await refocus(pageAuthor.tab);
      const denied = mountedArea.getByRole("status").filter({
        hasText:
          "تعذّر تنفيذ الإجراء بهذا الحساب. حدّث الصفحة وتحقق من تسجيل الدخول.",
      });
      const deniedRetry = denied.getByRole("button", {
        name: "إعادة المحاولة",
      });
      await deniedRetry.waitFor();
      check(
        sessionChecks === 1 &&
          (await composer(mountedArea).count()) === 0 &&
          (await signIn.count()) === 0 &&
          (await visibleComment.isVisible()),
        "Session denial did not retire the cached participation while preserving public rows",
      );
      await denied.scrollIntoViewIfNeeded();
      await pageAuthor.tab.screenshot({
        path: `${phaseExitOutput}/${phaseName}-session-denied-narrow.png`,
        animations: "disabled",
      });
      const unavailableSession = pageAuthor.tab.waitForResponse(
        (response) =>
          response.url() === currentAccountUrl && response.status() === 503,
      );
      await deniedRetry.press("Enter");
      await unavailableSession;
      await deniedRetry
        .and(pageAuthor.tab.locator('[aria-disabled="false"]'))
        .waitFor();
      check(
        sessionChecks === 2 &&
          (await composer(mountedArea).count()) === 0 &&
          (await visibleComment.isVisible()),
        "A later outage reopened denied participation",
      );
      await pageAuthor.tab.unroute(currentAccountUrl, denyThenFailSession);
      const activeSession = pageAuthor.tab.waitForResponse(
        (response) => response.url() === currentAccountUrl && response.ok(),
      );
      await deniedRetry.press("Enter");
      await activeSession;
      await composer(mountedArea).waitFor();
      check(
        (await composer(mountedArea).inputValue()) === "" &&
          (await denied.count()) === 0 &&
          (await visibleComment.isVisible()) &&
          communityWrites === 0 &&
          (await guest.call("GET", guestEndpoint)).pagination.total === 25,
        "The session retry failed to recover an empty draft with persisted public rows intact",
      );
      pageAuthor.tab.off("request", countCommunityWrites);
      await pageAuthor.tab.setViewportSize({ width: 1366, height: 900 });
      results.push(
        "A mounted Work retires cached participation on session denial, keeps the denial through an outage, and recovers an empty composer after a real session read",
      );

      stage = "protected Chapter draft recovery through a session outage";
      for (const [, path] of routeList.slice(2, 4)) {
        await go(pageAuthor.tab, path);
        const chapterArea = discussion(pageAuthor.tab, true);
        const input = composer(chapterArea);
        const draft = `Unsent Chapter draft on ${path}`;
        await input.fill(draft);
        pageAuthor.tab.on("request", countCommunityWrites);
        await pageAuthor.tab.route(currentAccountUrl, interruptSession);
        await refocus(pageAuthor.tab);
        await pageAuthor.tab
          .locator(".route-state")
          .getByRole("alert")
          .waitFor();
        await chapterArea.waitFor({ state: "hidden" });
        await recoverSession(
          pageAuthor.tab,
          pageAuthor.tab.getByRole("button", { name: "إعادة المحاولة" }),
          interruptSession,
        );
        await assertInput(pageAuthor.tab, input, draft);
        check(
          communityWrites === 0,
          "Chapter recovery dispatched an unsent draft",
        );
        const family = path.includes("novel") ? "text" : "illustrated";
        await input.scrollIntoViewIfNeeded();
        await pageAuthor.tab.screenshot({
          path: `${phaseExitOutput}/${phaseName}-chapter-${family}-draft-wide.png`,
          animations: "disabled",
        });
        pageAuthor.tab.off("request", countCommunityWrites);
        results.push(
          `The protected ${family} Chapter hides its discussion during a session outage and recovers the same reader draft with zero writes`,
        );
      }

      stage = "Chapter withdrawal during session recovery";
      await go(pageAuthor.tab, chapterPath);
      const withdrawnArea = discussion(pageAuthor.tab, true);
      await composer(withdrawnArea).fill(
        "P08 draft before withdrawal during recovery",
      );
      const withdrawalReport = card(withdrawnArea, visibleChapterComment);
      await withdrawalReport
        .getByRole("button", { name: "إبلاغ", exact: true })
        .click();
      await withdrawalReport.getByLabel("سبب البلاغ").selectOption("spam");
      await withdrawalReport
        .getByLabel("وصف البلاغ")
        .fill("P08 unsent report before withdrawal");
      pageAuthor.tab.on("request", countCommunityWrites);
      await pageAuthor.tab.route(currentAccountUrl, interruptSession);
      await refocus(pageAuthor.tab);
      await pageAuthor.tab.locator(".route-state").getByRole("alert").waitFor();
      try {
        const before = await admin.call("GET", chapterAdminPath);
        await admin.call("PUT", `${chapterAdminPath}/publication`, {
          expectedVersion: before.chapter.version,
          targetState: "draft",
        });
        await recoverSession(
          pageAuthor.tab,
          pageAuthor.tab.getByRole("button", { name: "إعادة المحاولة" }),
          interruptSession,
        );
        await pageAuthor.tab
          .getByRole("heading", { name: "الفصل غير موجود" })
          .waitFor();
        await withdrawnArea.waitFor({ state: "hidden" });
        await pageAuthor.tab.screenshot({
          path: `${phaseExitOutput}/${phaseName}-withdrawn-chapter-wide.png`,
          animations: "disabled",
        });
      } finally {
        const state = await admin.call("GET", chapterAdminPath);
        if (state.chapter.publicationStatus === "draft")
          await admin.call("PUT", `${chapterAdminPath}/publication`, {
            expectedVersion: state.chapter.version,
            targetState: "published",
          });
      }
      await refocus(pageAuthor.tab);
      await assertInput(pageAuthor.tab, composer(withdrawnArea), "");
      await withdrawalReport
        .getByText(visibleChapterComment, { exact: true })
        .waitFor();
      check(
        (await withdrawalReport.getByLabel("وصف البلاغ").count()) === 0 &&
          communityWrites === 0,
        "Chapter withdrawal recovery restored or dispatched an unsent report",
      );
      pageAuthor.tab.off("request", countCommunityWrites);
      results.push(
        "Persisted Chapter withdrawal during session recovery discards the interrupted draft before republication",
      );

      stage = "keyboard focus for direct quick hide and report review";
      const moderationBody = "P08 direct moderation keyboard target";
      const moderationTarget = await pageAuthor.call(
        "POST",
        guestEndpoint,
        { commandId: crypto.randomUUID(), text: moderationBody },
        201,
      );
      const moderationReport = await phaseAdmin.call(
        "POST",
        `/community/comments/${moderationTarget.commentId}/reports`,
        {
          commandId: crypto.randomUUID(),
          expectedVersion: moderationTarget.version,
          reason: "spam",
        },
        201,
      );
      const moderationTab = phaseAdmin.tab;
      stage = "moderation draft recovery through a session outage";
      const { dialog: interruptedReport } = await findReport(
        phaseAdmin,
        moderationReport.reportId,
      );
      await interruptedReport
        .getByRole("checkbox", { name: "معالجة بلاغات راجعتها" })
        .check();
      await interruptedReport
        .getByRole("button", {
          name: new RegExp(`فحص بلاغ.*${moderationReport.reportId}`),
        })
        .click();
      await interruptedReport
        .getByRole("button", { name: "إضافة البلاغ إلى القرار" })
        .click();
      const note = interruptedReport.getByRole("textbox", {
        name: /ملاحظات المشرف/,
      });
      const noteText = "P08 unsent moderation note";
      await note.fill(noteText);
      let moderationWrites = 0;
      const trackModerationWrites = (request) => {
        if (
          request.url().startsWith(api + "/community/") &&
          !request.url().endsWith("/search") &&
          !["GET", "OPTIONS"].includes(request.method())
        )
          moderationWrites++;
      };
      moderationTab.on("request", trackModerationWrites);
      await moderationTab.route(currentAccountUrl, interruptSession);
      await refocus(moderationTab);
      await moderationTab.locator(".route-state").getByRole("alert").waitFor();
      await interruptedReport.waitFor({ state: "hidden" });
      await recoverSession(
        moderationTab,
        moderationTab.getByRole("button", { name: "إعادة المحاولة" }),
        interruptSession,
      );
      await assertInput(moderationTab, note, noteText);
      check(
        (await interruptedReport
          .getByRole("checkbox", { name: "معالجة بلاغات راجعتها" })
          .isChecked()) &&
          (
            await interruptedReport
              .getByRole("group", { name: /البلاغات المحددة للمراجعة/ })
              .innerText()
          ).includes(moderationReport.reportId) &&
          moderationWrites === 0 &&
          (
            await phaseAdmin.call(
              "GET",
              `/community/admin/reports/${moderationReport.reportId}`,
            )
          ).report.status === "open",
        "Moderator recovery changed the reviewed set or committed an unsent decision",
      );
      moderationTab.off("request", trackModerationWrites);
      await moderationTab.screenshot({
        path: `${phaseExitOutput}/${phaseName}-moderation-draft-wide.png`,
        animations: "disabled",
      });
      results.push(
        "The protected moderator dialog resumes the same reviewed set and note after a successful session read, with zero writes",
      );

      stage = "navigation without the Navigation API during session recovery";
      await moderationTab.evaluate(() => {
        Object.defineProperty(window, "navigation", {
          configurable: true,
          value: undefined,
        });
      });
      moderationTab.on("request", trackModerationWrites);
      await moderationTab.route(currentAccountUrl, interruptSession);
      await refocus(moderationTab);
      await moderationTab.locator(".route-state").getByRole("alert").waitFor();
      await interruptedReport.waitFor({ state: "hidden" });
      await moderationTab.evaluate((commentId) => {
        const before = window.location.href;
        history.pushState(null, "", `?commentId=${commentId}`);
        if (!window.location.search.includes(commentId))
          throw new Error("History did not open a different record context");
        history.replaceState(null, "", before);
      }, moderationTarget.commentId);
      await recoverSession(
        moderationTab,
        moderationTab.getByRole("button", { name: "إعادة المحاولة" }),
        interruptSession,
      );
      const reportSearch = moderationTab.getByRole("textbox", {
        name: "بحث في البلاغات",
      });
      await reportSearch.waitFor();
      check(
        (await interruptedReport.count()) === 0 &&
          (await reportSearch.inputValue()) === "" &&
          moderationWrites === 0,
        "Returning to the old URL restored the departed moderation decision",
      );
      await moderationTab.screenshot({
        path: `${phaseExitOutput}/${phaseName}-departed-moderation-draft-wide.png`,
        animations: "disabled",
      });
      results.push(
        "Client-side history retires a moderation draft after departure even without the Navigation API",
      );

      stage = "filtered report queue recovery on page two";
      const queuePhrase = "phase nineteen queue marker";
      for (let i = 1; i <= 9; i++) {
        const filedOn = await firstReporter.call(
          "POST",
          guestEndpoint,
          {
            commandId: crypto.randomUUID(),
            text: `P08 filter recovery row ${i}`,
          },
          201,
        );
        await phaseAdmin.call(
          "POST",
          `/community/comments/${filedOn.commentId}/reports`,
          {
            commandId: crypto.randomUUID(),
            expectedVersion: filedOn.version,
            reason: "spam",
            description: queuePhrase,
          },
          201,
        );
      }
      await reportSearch.fill(queuePhrase);
      const statusSelect = moderationTab.getByLabel("تصفية حسب الحالة");
      const reasonSelect = moderationTab.getByLabel("تصفية حسب السبب");
      await statusSelect.selectOption("open");
      await reasonSelect.selectOption("spam");
      const expectSecondPage = () =>
        moderationTab.waitForResponse((res) => {
          if (
            !res.url().endsWith("/community/admin/reports/search") ||
            res.request().method() !== "POST" ||
            !res.ok()
          )
            return false;
          const filter = res.request().postDataJSON();
          return (
            filter.q === queuePhrase &&
            filter.page === 2 &&
            filter.status === "open" &&
            filter.reason === "spam"
          );
        });
      const filteredPage = expectSecondPage();
      await moderationTab
        .getByRole("button", { name: "الصفحة التالية" })
        .click();
      const beforeRetry = await read(await filteredPage);
      check(
        beforeRetry.items.length === 1 && beforeRetry.pagination.total === 9,
        "Expected one persisted row on the second filtered page",
      );
      await moderationTab.route(currentAccountUrl, interruptSession);
      await refocus(moderationTab);
      await moderationTab.locator(".route-state").getByRole("alert").waitFor();
      const renewedPage = expectSecondPage();
      await recoverSession(
        moderationTab,
        moderationTab.getByRole("button", { name: "إعادة المحاولة" }),
        interruptSession,
      );
      const afterRetry = await read(await renewedPage);
      check(
        (await reportSearch.inputValue()) === queuePhrase &&
          (await statusSelect.inputValue()) === "open" &&
          (await reasonSelect.inputValue()) === "spam" &&
          afterRetry.items[0]?.id === beforeRetry.items[0]?.id &&
          moderationWrites === 0,
        "Same-session recovery did not restore the filtered page",
      );
      await moderationTab
        .getByRole("button", { name: "الصفحة 2", exact: true })
        .and(moderationTab.locator('[aria-current="page"]'))
        .waitFor();
      await moderationTab.screenshot({
        path: `${phaseExitOutput}/${phaseName}-filtered-queue-wide.png`,
        animations: "disabled",
      });
      moderationTab.off("request", trackModerationWrites);
      results.push(
        "Same-session moderator recovery reloads the persisted second page with the original private search and filters",
      );

      stage = "keyboard focus for direct quick hide and report review";
      const quickKeyboardPath = `/community/admin/comments/${moderationTarget.commentId}/visibility`;
      let releaseQuickHide;
      const waitingForHide = new Promise((resolve) => {
        releaseQuickHide = resolve;
      });
      let directHides = 0;
      const holdQuickHide = async (route) => {
        directHides++;
        const response = await route.fetch();
        await waitingForHide;
        await route.fulfill({ response });
      };
      await moderationTab.route(api + quickKeyboardPath, holdQuickHide);
      await go(moderationTab, "/admin/comments");
      const moderationSearch = moderationTab.getByRole("textbox", {
        name: "بحث في التعليقات",
      });
      await moderationSearch.fill(moderationBody);
      await moderationTab.getByText(moderationBody, { exact: true }).waitFor();
      await moderationTab
        .getByTitle("إخفاء التعليق عن القراء", { exact: true })
        .press("Enter");
      const quickKeyboardDialog = moderationTab.getByRole("dialog", {
        name: "تأكيد إخفاء التعليق",
      });
      const quickKeyboardSubmit = quickKeyboardDialog.getByRole("button", {
        name: "إخفاء التعليق",
        exact: true,
      });
      await quickKeyboardSubmit
        .and(quickKeyboardDialog.locator("button:enabled"))
        .press("Enter");
      await quickKeyboardSubmit
        .and(quickKeyboardDialog.locator("button:disabled"))
        .waitFor();
      await waitForFocus(
        moderationTab,
        quickKeyboardDialog.getByRole("button", { name: "إلغاء" }),
      );
      await moderationTab.keyboard.press("Escape");
      await quickKeyboardDialog.waitFor({ state: "hidden" });
      await waitForFocus(moderationTab, moderationSearch);
      const hideResponse = write(moderationTab, "PUT", quickKeyboardPath);
      releaseQuickHide();
      await read(await hideResponse);
      await moderationTab.unroute(api + quickKeyboardPath, holdQuickHide);
      check(
        directHides === 1 &&
          (
            await phaseAdmin.call(
              "GET",
              `/community/admin/comments/${moderationTarget.commentId}`,
            )
          ).comment.visibility === "hidden",
        "Closing the pending quick-hide dialog changed the number or effect of commands",
      );

      stage = "keyboard focus for a pending direct report review";
      const { dialog: directReport } = await findReport(
        phaseAdmin,
        moderationReport.reportId,
      );
      const reviewPath = `/community/admin/reports/${moderationReport.reportId}/review`;
      let releaseReview;
      const waitingForReview = new Promise((resolve) => {
        releaseReview = resolve;
      });
      let directReviews = 0;
      const holdReview = async (route) => {
        directReviews++;
        const response = await route.fetch();
        await waitingForReview;
        await route.fulfill({ response });
      };
      await moderationTab.route(api + reviewPath, holdReview);
      await directReport
        .getByRole("button", { name: "نقل إلى قيد المراجعة" })
        .press("Enter");
      await waitForFocus(
        moderationTab,
        directReport.getByRole("button", { name: "إغلاق النافذة" }),
      );
      releaseReview();
      await waitForFocus(
        moderationTab,
        directReport.getByText("حُفظ قرار المراجعة.", { exact: true }),
      );
      check(
        directReviews === 1 &&
          (
            await phaseAdmin.call(
              "GET",
              `/community/admin/reports/${moderationReport.reportId}`,
            )
          ).report.status === "under_review",
        "Direct keyboard review did not persist exactly one transition",
      );
      await moderationTab.unroute(api + reviewPath, holdReview);
      await moderationTab.screenshot({
        path: `${phaseExitOutput}/${phaseName}-direct-review-focus-wide.png`,
        animations: "disabled",
      });
      results.push(
        "Quick hide retains Escape and queue focus while pending, and a delayed direct review transfers focus to its persisted outcome",
      );
    }

    stage = "RTL captures";
    await capture(admin.tab, phaseName);
    return {
      mode: "integrated",
      results,
      screenshots: 33,
      browser: browser.version(),
      roles: contexts.length,
    };
  } catch (error) {
    throw new Error(
      `${stage} after ${results.length} completed scenarios: ${error.message}`,
      { cause: error },
    );
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
};
