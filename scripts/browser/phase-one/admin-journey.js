async (page) => {
  const fixtureDirectory = "__FURY_FIXTURE_DIRECTORY__";
  const lockOrigin = "__FURY_LOCK_ORIGIN__";
  const web = "http://localhost:31819";
  const api = "http://localhost:41819/api/v1";
  const browser = page.context().browser();
  const contexts = [];
  const results = [];
  const failures = [];
  let bulkRecovery;
  let bulkRowLockRecovery;
  let noteRefreshRecovery;
  let moderationHistoryBadges;
  const check = (value, reason) => {
    if (!value) throw new Error(reason);
  };
  const uuid = () => crypto.randomUUID();
  const response = (tab, method, path, matches = () => true) => {
    const waiting = tab
      .waitForResponse(
        (result) =>
          result.request().method() === method &&
          result.url().startsWith(api) &&
          new URL(result.url()).pathname === new URL(api + path).pathname &&
          matches(result.request()),
      )
      .catch((error) => {
        throw new Error(`${method} ${path}: ${error.message}`);
      });
    // A paired click or locator assertion can fail before the response is awaited.
    void waiting.catch(() => {});
    return waiting;
  };
  const roles = (scope, role, name) =>
    scope.getByRole(role, { name, exact: true });
  const button = (scope, name) => roles(scope, "button", name);
  const go = async (tab, path) =>
    check(
      (await tab.goto(web + path)).status() === 200,
      `Failed navigation to ${path}`,
    );
  async function read(result, expected = 200) {
    check(
      result.status() === expected,
      `${new URL(result.url()).pathname}: ${result.status()} instead of ${expected}`,
    );
    return (await result.json()).data;
  }
  async function login(tab, name) {
    await go(tab, "/auth/login");
    await tab.locator("input[type=email]").fill(`${name}@p08.example.test`);
    await tab.locator("input[type=password]").fill("Disposable-reader-123!");
    const ack = response(tab, "POST", "/auth/login");
    await tab.locator("button[type=submit]").click();
    const result = await read(await ack);
    await tab.waitForURL((url) => !url.pathname.startsWith("/auth/"));
    return result.tokens.accessToken;
  }
  async function session(name, viewport) {
    const context = await browser.newContext({ viewport });
    contexts.push(context);
    const tab = await context.newPage();
    tab.setDefaultTimeout(15000);
    let token = await login(tab, name);
    return {
      tab,
      signIn: async () => {
        token = await login(tab, name);
      },
      call: async (method, path, data, expected = 200) => {
        const csrf = (await context.cookies(api)).find(
          (cookie) => cookie.name === "csrfToken",
        )?.value;
        return read(
          await tab.request.fetch(api + path, {
            method,
            data,
            headers: {
              Origin: web,
              Authorization: `Bearer ${token}`,
              ...(csrf ? { "X-CSRF-Token": csrf } : {}),
            },
          }),
          expected,
        );
      },
    };
  }
  async function refetch(tab, path, expected = 200) {
    const reply = response(tab, "GET", path);
    await tab.bringToFront();
    await tab.clock.setFixedTime(await tab.evaluate(() => Date.now() + 61000));
    await tab.evaluate(() => {
      window.dispatchEvent(new Event("offline"));
      window.dispatchEvent(new Event("online"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await read(await reply, expected);
  }
  async function createSupport(admin, suffix) {
    const subject = `Disposable support ${suffix}`;
    await read(
      await admin.tab.request.post(api + "/support/contact", {
        data: {
          attemptId: uuid(),
          name: "Disposable visitor",
          email: "visitor@example.test",
          subject,
          message: "A disposable contact message for testing support state.",
        },
      }),
    );
    const list = await admin.call(
      "GET",
      `/admin/support?search=${encodeURIComponent(subject)}`,
    );
    check(list.items.length === 1, "Expected one support submission");
    return `/admin/support/${list.items[0].id}`;
  }
  const stage = async (name, run) => {
    try {
      await run();
      results.push(name);
    } catch (error) {
      failures.push({ scenario: name, message: error.message });
    }
  };
  try {
    const a = await session("admin", { width: 1440, height: 960 });
    const b = await session("admin-b", { width: 390, height: 844 });
    const reader = await session("review-recipient", {
      width: 390,
      height: 844,
    });
    const target = (await b.call("GET", "/admin/users?search=review-recipient"))
      .items[0];
    check(
      target?.name === "Review recipient on later page",
      "Missing later recipient fixture",
    );
    const catalog = await b.call("GET", "/admin/gifts/designs?limit=24");
    const firstGift = catalog.items[0];
    const giftEndpoint = `/admin/gifts/designs/${firstGift.id}`;
    await stage(
      "independent gift drafts reject a stale edit and merge only after review",
      async () => {
        await go(a.tab, "/admin/gifts");
        await button(a.tab, `تعديل ${firstGift.name}`).click();
        const draft = a.tab.getByLabel("وصف الهدية", { exact: true });
        await draft.fill("Admin A draft description");
        const changed = await b.call("PATCH", giftEndpoint, {
          name: "Admin B committed name",
          description: firstGift.description,
          type: firstGift.type,
          mediaAssetId: firstGift.mediaAssetId,
          tone: firstGift.tone,
          accentColor: firstGift.accentColor,
          expectedVersion: firstGift.version,
        });
        await refetch(a.tab, giftEndpoint);
        const stale = response(a.tab, "PATCH", giftEndpoint);
        await button(a.tab, "حفظ التعديلات").click();
        const rejected = await stale;
        await read(rejected, 409);
        check(
          rejected.request().postDataJSON().expectedVersion ===
            firstGift.version,
          "Background read moved the draft version",
        );
        check(
          (await draft.inputValue()) === "Admin A draft description",
          "Conflict discarded the draft",
        );
        check(
          (await b.call("GET", giftEndpoint)).name === changed.name,
          "Stale edit overwrote Admin B",
        );
        await button(a.tab, "مراجعة أحدث نسخة").click();
        const saved = response(a.tab, "PATCH", giftEndpoint);
        await button(a.tab, "حفظ التعديلات").click();
        await read(await saved);
        const latest = await b.call("GET", giftEndpoint);
        check(
          latest.name === changed.name &&
            latest.description === "Admin A draft description",
          "Review overwrote an unchanged field",
        );
      },
    );

    const submission = await createSupport(b, "draft and recovery");
    const detailUrl = (path) =>
      path.replace("/admin/support/", "/admin/contact/");
    await stage(
      "automatic mark-read retries the intended write and updates the other admin's badge",
      async () => {
        const before = await b.call("GET", "/admin/overview");
        const failOnce = async (route) =>
          route.request().method() === "PATCH"
            ? route.fulfill({
                status: 503,
                contentType: "application/json",
                body: JSON.stringify({
                  success: false,
                  code: "SERVICE_UNAVAILABLE",
                }),
              })
            : route.continue();
        await a.tab.route(api + submission + "/status", failOnce);
        await go(a.tab, detailUrl(submission));
        const retry = button(a.tab, "إعادة المحاولة");
        await retry.waitFor();
        check(
          (await b.call("GET", submission)).status === "unread",
          "Failed automatic write changed persistence",
        );
        await a.tab.unroute(api + submission + "/status", failOnce);
        await retry.press("Enter");
        await a.tab
          .getByRole("alert")
          .filter({ hasText: "تعذر تحديث الرسالة" })
          .waitFor({ state: "hidden" });
        const readback = await b.call("GET", submission);
        const after = await b.call("GET", "/admin/overview");
        check(
          readback.status === "open" &&
            after.metrics.unreadMessages === before.metrics.unreadMessages - 1,
          "Retry or overview count did not converge",
        );
      },
    );
    await stage(
      "support notes keep the original version and lock the acknowledged draft",
      async () => {
        const draft = a.tab.getByLabel("ملاحظات المشرف الداخلية", {
          exact: true,
        });
        await draft.fill("Admin A original note");
        const current = await b.call("GET", submission);
        await b.call("PATCH", submission + "/note", {
          internalNote: "Admin B saved note",
          expectedVersion: current.version,
        });
        await refetch(a.tab, submission);
        const stale = response(a.tab, "PATCH", submission + "/note");
        await button(a.tab, "حفظ الملاحظة").click();
        await read(await stale, 409);
        check(
          (await draft.inputValue()) === "Admin A original note",
          "Stale draft disappeared",
        );
        check(
          (await b.call("GET", submission)).internalNote ===
            "Admin B saved note",
          "Stale note overwrote Admin B",
        );
        await button(a.tab, "مراجعة أحدث نسخة").press("Enter");
        const held = Promise.withResolvers();
        const sent = Promise.withResolvers();
        const hold = async (route) => {
          const result = await route.fetch();
          sent.resolve();
          await held.promise;
          await route.fulfill({ response: result });
        };
        await a.tab.route(api + submission + "/note", hold);
        try {
          await button(a.tab, "حفظ الملاحظة").click();
          await sent.promise;
          check(
            await draft.isDisabled(),
            "Unsent newer text could enter during save",
          );
          check(
            (await button(a.tab, "تم حفظ الملاحظة").count()) === 0,
            "Success displayed before acknowledgement",
          );
          check(
            (await b.call("GET", submission)).internalNote ===
              "Admin A original note",
            "Sent note was not persisted",
          );
        } finally {
          held.resolve();
        }
        await button(a.tab, "تم حفظ الملاحظة").waitFor();
        await a.tab.unroute(api + submission + "/note", hold);
      },
    );
    await stage(
      "the archived inbox mark-unread control is disabled and explicit restore keeps the prior status",
      async () => {
        let current = await b.call("GET", submission);
        current = await b.call("PATCH", submission + "/status", {
          action: "resolve",
          expectedVersion: current.version,
        });
        current = await b.call("PATCH", submission + "/status", {
          action: "archive",
          expectedVersion: current.version,
        });
        await go(a.tab, "/admin/contact");
        await a.tab.getByLabel("تصفية حسب الحالة").selectOption("archived");
        const row = a.tab
          .getByRole("row")
          .filter({ hasText: "Disposable support draft and recovery" });
        await row.waitFor();
        check(
          await row.getByTitle("تعيين كغير مقروءة").isDisabled(),
          "Archived row still offers a misleading status command",
        );
        await go(a.tab, detailUrl(submission));
        const restored = response(a.tab, "PATCH", submission + "/status");
        await a.tab.getByLabel("تغيير حالة الرسالة").selectOption("resolved");
        check(
          (await read(await restored)).status === "resolved",
          "Restore did not retain the saved state",
        );
        check(
          (await b.call("GET", submission)).status === "resolved",
          "Other admin could not read the restored state",
        );
      },
    );

    await stage(
      "later gift and recipient options, exact active ownership, deep links and older grant revocation",
      async () => {
        await go(a.tab, "/admin/gifts/grants");
        const designs = a.tab.getByLabel(/اختر الهدية المراد منحها/);
        const users = a.tab.getByLabel(/المستخدم المستلم/);
        await designs.selectOption("next-page");
        await users.selectOption("next-page");
        await designs
          .getByRole("option", { name: /Disposable gift 113/ })
          .waitFor({ state: "attached" });
        await designs.selectOption({
          label: await designs
            .getByRole("option", { name: /Disposable gift 113/ })
            .textContent(),
        });
        await users.selectOption({
          label: await users
            .getByRole("option", { name: /Review recipient on later page/ })
            .textContent(),
        });
        const giftId = await designs.inputValue();
        check(
          (await users.inputValue()) === target.id,
          "Later recipient was not selected",
        );
        await a.tab.getByText(/يمتلك هدية/).waitFor();
        await go(a.tab, `/admin/gifts/grants?gift=${giftId}&user=${target.id}`);
        await a.tab.getByText(/يمتلك هدية/).waitFor();
        await go(a.tab, `/admin/users/${target.id}`);
        await button(a.tab, "الصفحة التالية").press("Enter");
        await button(a.tab, "سحب هدية Disposable gift 113").click();
        await button(a.tab.getByRole("dialog"), "تأكيد السحب").click();
        await a.tab.getByText("تم سحب الهدية", { exact: true }).waitFor();
        const history = await b.call(
          "GET",
          `/admin/gifts/grants?giftId=${giftId}&userId=${target.id}`,
        );
        check(
          history.items.length === 1 && history.items[0].revokedAt,
          "Old grant was not retained as revoked history",
        );
        await go(a.tab, `/admin/gifts/grants?gift=${giftId}&user=${target.id}`);
        await button(a.tab, "تأكيد ومنح الهدية").waitFor();
        await a.tab.waitForFunction(() =>
          Array.from(document.querySelectorAll("button")).some(
            (el) =>
              el.textContent.includes("تأكيد ومنح الهدية") && !el.disabled,
          ),
        );
      },
    );

    const grantPath = "/admin/gifts/grants";
    const giftsFor = (giftId, userId) =>
      b.call(
        "GET",
        `${grantPath}?giftId=${giftId}${userId ? `&userId=${userId}` : ""}`,
      );
    async function finishBulk(tab, progress) {
      const dialog = tab.getByRole("dialog");
      for (let batch = 0; batch < 15 && progress.state === "pending"; batch++) {
        const ack = response(
          tab,
          "POST",
          `${grantPath}/bulk/${progress.operationId}/resume`,
        );
        await button(dialog, "تأكيد المنح للجميع").click();
        progress = await read(await ack);
      }
      check(
        progress.state === "completed",
        "The persisted operation did not finish",
      );
      await roles(tab, "heading", "اكتمل المنح الجماعي").waitFor();
      await dialog.waitFor({ state: "hidden" });
      return progress;
    }
    for (const [index, loss] of [
      "committed",
      "revoked",
      "before-arrival",
    ].entries()) {
      await stage(`individual acknowledgement recovery ${loss}`, async () => {
        const gift = catalog.items[2 + index];
        await go(a.tab, `${grantPath}?gift=${gift.id}&user=${target.id}`);
        const recipient = a.tab.getByLabel(/المستخدم المستلم/);
        await recipient
          .locator(`option[value="${target.id}"]`)
          .waitFor({ state: "attached" });
        const other = await recipient
          .locator("option")
          .evaluateAll(
            (options, id) =>
              options.find(
                (item) =>
                  /^[a-f0-9-]{36}$/.test(item.value) && item.value !== id,
              )?.value,
            target.id,
          );
        check(other, "Missing a second recipient in the same form");
        const send = button(a.tab, "تأكيد ومنح الهدية");
        await a.tab.getByText(/يمتلك هدية/).waitFor();
        const old = (await giftsFor(gift.id, target.id)).items[0];
        await b.call("PATCH", `${grantPath}/${old.id}/revocation`, {
          reason: "Prepare a deliberate regrant",
        });
        await refetch(a.tab, grantPath);
        const issued = Promise.withResolvers();
        const release = Promise.withResolvers();
        const lose = async (route) => {
          if (route.request().method() !== "POST") return route.continue();
          const command = route.request().postDataJSON();
          const row =
            loss === "before-arrival" ? null : await read(await route.fetch());
          issued.resolve({ command, row });
          await release.promise;
          await route.abort("failed");
        };
        await a.tab.route(api + grantPath, lose);
        try {
          await send.click();
          const { command, row } = await issued.promise;
          check(
            command.grantId && command.userId === target.id,
            "Missing exact individual command identity",
          );
          if (loss === "revoked")
            await b.call("PATCH", `${grantPath}/${row.id}/revocation`, {
              reason: "Revoked before acknowledgement",
            });
          release.resolve();
          await roles(a.tab, "heading", "تعذر تأكيد المنح").waitFor();
          await a.tab.unroute(api + grantPath, lose);
          if (loss === "before-arrival") {
            check(
              !(await giftsFor(gift.id, target.id)).items.some(
                ({ id }) => id === command.grantId,
              ),
              "The dropped request wrote a row",
            );
            const externalId = uuid();
            await b.call("POST", grantPath, {
              giftId: gift.id,
              userId: target.id,
              grantId: externalId,
            });
            await refetch(a.tab, grantPath);
            await a.tab.getByText(/يمتلك هدية/).waitFor();
            const retry = response(a.tab, "POST", grantPath);
            await send.click();
            const reply = await retry;
            check(
              reply.request().postDataJSON().grantId === command.grantId,
              "The explicit retry changed command identity",
            );
            check(
              (await read(reply)).id === externalId,
              "Another admin's grant was replaced",
            );
            await roles(a.tab, "heading", "الهدية موجودة بالفعل").waitFor();
            check(
              (await giftsFor(gift.id, target.id)).items.filter(
                ({ revokedAt }) => revokedAt === null,
              ).length === 1,
              "The external grant was duplicated",
            );
          } else {
            await refetch(a.tab, grantPath);
            if (loss === "committed") {
              await a.tab.getByText(/يمتلك هدية/).waitFor();
              check(
                await send.isEnabled(),
                "The acknowledged history blocked an explicit command replay",
              );
            }
            const rows = (await giftsFor(gift.id, target.id)).items.filter(
              ({ id }) => id !== old.id,
            );
            check(
              rows.length === 1 &&
                rows[0].id === command.grantId &&
                rows[0].notificationTitle &&
                Boolean(rows[0].revokedAt) === (loss === "revoked"),
              "The exact grant, revocation or notice did not survive",
            );
          }
          await recipient.selectOption(other);
          const next = response(
            a.tab,
            "POST",
            grantPath,
            (request) => request.postDataJSON().userId === other,
          );
          await send.click();
          const nextGrant = await read(await next);
          check(
            nextGrant.userId === other && nextGrant.id !== command.grantId,
            "The second recipient did not get a new command",
          );
          check(
            (await giftsFor(gift.id, other)).items.length === 1,
            "Second session could not read a single grant",
          );
        } finally {
          release.resolve();
          await a.tab.unroute(api + grantPath, lose);
        }
      });
    }

    const unusedDesigns = (
      await b.call("GET", "/admin/gifts/designs?page=2&limit=24")
    ).items;
    await stage(
      "a competing grant remains revoked after its lost duplicate command is replayed",
      async () => {
        const gift = unusedDesigns[0];
        await go(a.tab, `${grantPath}?gift=${gift.id}&user=${target.id}`);
        const send = button(a.tab, "تأكيد ومنح الهدية");
        const dropped = Promise.withResolvers();
        const lose = async (route) => {
          if (route.request().method() !== "POST") return route.continue();
          try {
            const command = route.request().postDataJSON();
            const other = await b.call("POST", grantPath, {
              giftId: gift.id,
              userId: target.id,
              grantId: uuid(),
            });
            const duplicate = await read(await route.fetch());
            await b.call("PATCH", `${grantPath}/${other.id}/revocation`, {
              reason: "Revoke before the duplicate acknowledgement",
            });
            dropped.resolve({ command, other, duplicate });
          } catch (error) {
            dropped.resolve({ error });
          }
          await route.abort("failed");
        };
        await a.tab.route(api + grantPath, lose);
        try {
          await send.click();
          const { command, other, duplicate, error } = await dropped.promise;
          if (error) throw error;
          check(duplicate.id === other.id, "Competing grant did not win");
          await roles(a.tab, "heading", "تعذر تأكيد المنح").waitFor();
          await a.tab.unroute(api + grantPath, lose);
          const retried = response(a.tab, "POST", grantPath);
          await send.click();
          const replay = await retried;
          const receipt = await read(replay);
          check(
            replay.request().postDataJSON().grantId === command.grantId &&
              receipt.id === other.id &&
              receipt.grantedByUserId === other.grantedByUserId &&
              receipt.revokedAt,
            "Replay changed the resolved grant, its grantor or its revocation",
          );
          await roles(
            a.tab,
            "heading",
            "تم تأكيد نتيجة المنح السابق",
          ).waitFor();
          const previous = await giftsFor(gift.id, target.id);
          check(
            previous.items.length === 1 &&
              previous.items[0].revokedAt &&
              previous.items[0].notificationTitle,
            "Expected one revoked grant and its original notice",
          );
          const fresh = response(a.tab, "POST", grantPath);
          await send.click();
          const regrant = await read(await fresh);
          check(
            regrant.id !== command.grantId &&
              regrant.id !== other.id &&
              regrant.revokedAt === null,
            "Fresh command did not deliberately regrant",
          );
          const history = await giftsFor(gift.id, target.id);
          check(
            history.items.length === 2 &&
              history.items.filter(({ revokedAt }) => revokedAt === null)
                .length === 1 &&
              history.items.every(({ notificationTitle }) => notificationTitle),
            "Expected two grant periods and two notices",
          );
        } finally {
          await a.tab.unroute(api + grantPath, lose);
        }
      },
    );

    for (const [index, unavailable] of [
      "disabled design",
      "suspended recipient",
    ].entries()) {
      await stage(
        `individual recovery after a ${unavailable} disappears from the selector`,
        async () => {
          const [original, nextGift] = unusedDesigns.slice(
            1 + index * 2,
            3 + index * 2,
          );
          const originalUser =
            index === 0
              ? target
              : (await b.call("GET", "/admin/users?search=review-reader-0%40"))
                  .items[0];
          check(originalUser, "Missing designated recipient");
          await go(
            a.tab,
            `${grantPath}?gift=${original.id}&user=${originalUser.id}`,
          );
          const designs = a.tab.getByLabel(/اختر الهدية المراد منحها/);
          const users = a.tab.getByLabel(/المستخدم المستلم/);
          const send = button(a.tab, "تأكيد ومنح الهدية");
          const lost = Promise.withResolvers();
          const lose = async (route) => {
            if (route.request().method() !== "POST") return route.continue();
            lost.resolve(route.request().postDataJSON());
            await route.abort("failed");
          };
          await a.tab.route(api + grantPath, lose);
          await send.click();
          const command = await lost.promise;
          await roles(a.tab, "heading", "تعذر تأكيد المنح").waitFor();
          await a.tab.unroute(api + grantPath, lose);
          const designPath = `/admin/gifts/designs/${original.id}`;
          const userPath = `/admin/users/${originalUser.id}`;
          if (index === 0) {
            const current = await b.call("GET", designPath);
            await b.call("PATCH", `${designPath}/lifecycle`, {
              expectedVersion: current.version,
              targetStatus: "disabled",
            });
            await refetch(a.tab, designPath);
            await designs
              .locator(`option[value="${original.id}"]`)
              .waitFor({ state: "detached" });
            await designs.selectOption(nextGift.id);
          } else {
            const current = await b.call("GET", userPath);
            await b.call("PATCH", `${userPath}/status`, {
              status: "suspended",
              expectedVersion: current.statusVersion,
              reason: "Disposable suspended grant recipient",
            });
            await refetch(a.tab, userPath);
            await users
              .locator(`option[value="${originalUser.id}"]`)
              .waitFor({ state: "detached" });
            await users.selectOption("next-page");
            await users.selectOption(target.id);
          }
          const failRead = async (route) => {
            if (
              route.request().method() !== "POST" ||
              !route.request().postDataJSON().reconcileOnly
            )
              return route.continue();
            await route.fulfill({
              status: 503,
              json: { success: false, code: "SERVICE_UNAVAILABLE" },
            });
          };
          const resolvedGift = index === 0 ? nextGift : original;
          await a.tab.route(api + grantPath, failRead);
          try {
            const interrupted = response(a.tab, "POST", grantPath);
            await send.click();
            const failed = await interrupted;
            await read(failed, 503);
            check(
              failed.request().postDataJSON().grantId === command.grantId,
              "Missing original command during reconciliation",
            );
            await roles(a.tab, "heading", "تعذر تأكيد المنح").waitFor();
            check(
              (await giftsFor(resolvedGift.id, target.id)).items.length === 0,
              "New selection was granted during the failed reconciliation",
            );
          } finally {
            await a.tab.unroute(api + grantPath, failRead);
          }
          const recovered = response(
            a.tab,
            "POST",
            grantPath,
            (request) => request.postDataJSON().reconcileOnly === true,
          );
          const written = response(
            a.tab,
            "POST",
            grantPath,
            (request) =>
              request.postDataJSON().giftId === resolvedGift.id &&
              !request.postDataJSON().reconcileOnly,
          );
          await send.click();
          const rejection = await recovered;
          check(
            rejection.status() === 409 &&
              (await rejection.json()).code === "GIFT_INELIGIBLE",
            "Old command did not reach a terminal result",
          );
          const grant = await read(await written);
          check(
            grant.id !== command.grantId &&
              grant.giftId === resolvedGift.id &&
              grant.userId === target.id,
            "The same form failed to grant the explicitly selected pair",
          );
          const history = await giftsFor(resolvedGift.id, target.id);
          check(
            (await giftsFor(original.id, originalUser.id)).items.length === 0 &&
              history.items.length === 1 &&
              history.items[0].notificationTitle,
            "Expected zero original grants and one new grant and notice",
          );
          if (index === 1) {
            const suspended = await b.call("GET", userPath);
            await b.call("PATCH", `${userPath}/status`, {
              status: "active",
              expectedVersion: suspended.statusVersion,
            });
          }
        },
      );
    }

    for (const [index, committed] of [false, true].entries()) {
      await stage(
        `bulk acknowledgement recovery ${committed ? "after" : "before"} commit`,
        async () => {
          const gift = catalog.items[5 + index];
          const previewPath = `${grantPath}/bulk/preview`;
          const confirmPath = `${grantPath}/bulk/confirm`;
          const start = a.tab.getByRole("button", {
            name: /بدء المنح الجماعي/,
          });
          const dialog = a.tab.getByRole("dialog");
          await go(a.tab, `${grantPath}?gift=${gift.id}`);
          await a.tab
            .getByLabel(/اختر الهدية المراد منحها/)
            .locator(`option[value="${gift.id}"]`)
            .waitFor({ state: "attached" });
          const previewReply = response(a.tab, "POST", previewPath);
          await button(a.tab, "منح جماعي عام").click();
          const preview = await read(await previewReply);
          check(
            preview.eligibleCount > 0,
            "Bulk recovery needs an eligible cohort",
          );
          const progressPath = `${grantPath}/bulk/${preview.operationId}`;
          const complete = (progress) => finishBulk(a.tab, progress);
          const lost = Promise.withResolvers();
          const lose = async (route) => {
            if (committed) await read(await route.fetch());
            lost.resolve(route.request().postDataJSON());
            await route.abort("failed");
          };
          await a.tab.route(api + confirmPath, lose);
          try {
            await start.click();
            await button(dialog, "تأكيد المنح للجميع").click();
            const original = await lost.promise;
            await dialog.getByText(/تعذر تأكيد النتيجة/).waitFor();
            await a.tab.unroute(api + confirmPath, lose);
            if (committed) {
              const receipt = await a.call("GET", progressPath);
              check(
                receipt.operationId === preview.operationId &&
                  receipt.eligibleCount > 20 &&
                  receipt.grantedCount === 20 &&
                  receipt.state === "pending",
                "Expected only the first batch of the original cohort to be committed",
              );
              const unavailable = (route) =>
                route.fulfill({
                  status: 503,
                  json: { success: false, code: "SERVICE_UNAVAILABLE" },
                });
              const eligible = catalog.items[8];
              let secondPreview;
              await a.tab.route(api + progressPath, unavailable);
              try {
                await a.tab.reload();
                await roles(a.tab, "heading", "تعذر استرداد العملية").waitFor();
                const initialPreview = response(
                  a.tab,
                  "POST",
                  previewPath,
                  (request) => request.postDataJSON().giftId === gift.id,
                );
                await button(a.tab, "منح جماعي عام").click();
                const initial = await read(await initialPreview);
                await button(
                  a.tab,
                  `بدء المنح الجماعي (${initial.eligibleCount} مستخدم)`,
                ).waitFor();
                const previewing = response(
                  a.tab,
                  "POST",
                  previewPath,
                  (request) => request.postDataJSON().giftId === eligible.id,
                );
                await a.tab.getByLabel(/اختر الهدية/).selectOption(eligible.id);
                secondPreview = await read(await previewing);
                check(
                  await start.isDisabled(),
                  "A second operation could replace the unread stored receipt",
                );
                const ids = await a.tab.evaluate(() =>
                  Object.keys(sessionStorage)
                    .filter((key) => key.startsWith("fury.bulk-gift."))
                    .map((key) => sessionStorage.getItem(key)),
                );
                check(
                  ids.includes(preview.operationId) &&
                    !ids.includes(secondPreview.operationId),
                  "Reload or a new selection replaced the stored operation identity",
                );
                check(
                  (await a.call("GET", progressPath)).grantedCount === 20,
                  "Original batch advanced before recovery",
                );
                await a.call(
                  "GET",
                  `${grantPath}/bulk/${secondPreview.operationId}`,
                  undefined,
                  404,
                );
              } finally {
                await a.tab.unroute(api + progressPath, unavailable);
              }
              await button(a.tab, "إعادة المحاولة").click();
              await dialog.getByText(/حتى الآن لـ 20 مستخدم/).waitFor();
              const nextPreviewReply = response(
                a.tab,
                "POST",
                previewPath,
                (request) => request.postDataJSON().giftId === eligible.id,
              );
              const completed = await complete(receipt);
              const independent = await session("admin", {
                width: 390,
                height: 844,
              });
              const readBack = await independent.call("GET", progressPath);
              check(
                readBack.operationId === preview.operationId &&
                  readBack.grantedCount === receipt.eligibleCount &&
                  completed.grantedCount === readBack.grantedCount,
                "Receipt recovery did not finish the original snapshot",
              );
              const checkBulkHistory = async (giftId, count) => {
                const path = `${grantPath}?giftId=${giftId}&limit=100`;
                const first = await b.call("GET", path);
                const second = await b.call("GET", `${path}&page=2`);
                const rows = [...first.items, ...second.items];
                const notices = rows.filter(
                  ({ notificationTitle }) => notificationTitle,
                ).length;
                check(
                  first.pagination.total === count + 1 &&
                    rows.length === count + 1 &&
                    new Set(rows.map(({ userId }) => userId)).size ===
                      rows.length &&
                    notices === count,
                  "Separate admin read the wrong grant, recipient or notice counts",
                );
                return notices;
              };
              const originalNotices = await checkBulkHistory(
                gift.id,
                completed.grantedCount,
              );
              const nextPreview = await read(await nextPreviewReply);
              check(
                nextPreview.operationId !== receipt.operationId &&
                  nextPreview.operationId !== secondPreview.operationId,
                "Second operation did not receive a new identity after recovery",
              );
              await start.click();
              const confirmed = response(a.tab, "POST", confirmPath);
              await button(dialog, "تأكيد المنح للجميع").click();
              const nextReceipt = await read(await confirmed);
              check(
                nextReceipt.operationId === nextPreview.operationId,
                "Confirmation did not use the new operation identity",
              );
              const nextCompleted = await complete(nextReceipt);
              check(
                (
                  await independent.call(
                    "GET",
                    `${grantPath}/bulk/${nextCompleted.operationId}`,
                  )
                ).grantedCount === nextCompleted.grantedCount,
                "Separate session could not read the second operation outcome",
              );
              const nextNotices = await checkBulkHistory(
                eligible.id,
                nextCompleted.grantedCount,
              );
              bulkRecovery = {
                firstBatch: receipt.grantedCount,
                original: { ...readBack, notices: originalNotices },
                subsequent: { ...nextCompleted, notices: nextNotices },
              };
            } else {
              await a.call("GET", progressPath, undefined, 404);
              const current = await b.call(
                "GET",
                `/admin/gifts/designs/${gift.id}`,
              );
              await b.call(
                "PATCH",
                `/admin/gifts/designs/${gift.id}/lifecycle`,
                { targetStatus: "disabled", expectedVersion: current.version },
              );
              const unavailable = (route) =>
                route.fulfill({
                  status: 503,
                  json: { success: false, code: "SERVICE_UNAVAILABLE" },
                });
              await a.tab.route(api + progressPath, unavailable);
              try {
                const failedRead = response(a.tab, "GET", progressPath);
                await button(dialog, "تأكيد المنح للجميع").click();
                await read(await failedRead, 503);
                await dialog.getByText(/تعذر تأكيد النتيجة/).waitFor();
              } finally {
                await a.tab.unroute(api + progressPath, unavailable);
              }
              const rejected = response(a.tab, "POST", confirmPath);
              await button(dialog, "تأكيد المنح للجميع").click();
              const retry = await rejected;
              check(
                (await retry.json()).code === "GIFT_INELIGIBLE" &&
                  retry.status() === 409 &&
                  JSON.stringify(retry.request().postDataJSON()) ===
                    JSON.stringify(original),
                "Retry did not reject the same frozen snapshot",
              );
              await dialog.getByText(/لم يبدأ المنح/).waitFor();
              await button(dialog, "إلغاء").click();
              await dialog.waitFor({ state: "hidden" });
              await a.call("GET", progressPath, undefined, 404);
              check(
                (await giftsFor(gift.id)).pagination.total === 1,
                "Rejected operation changed the original grant history",
              );
              const eligible = catalog.items[7];
              const freshPreview = response(a.tab, "POST", previewPath);
              await a.tab.getByLabel(/اختر الهدية/).selectOption(eligible.id);
              const next = await read(await freshPreview);
              check(
                next.operationId !== preview.operationId,
                "A fresh preview inherited the rejected operation",
              );
              await start.click();
              const committedFresh = response(a.tab, "POST", confirmPath);
              await button(dialog, "تأكيد المنح للجميع").click();
              const fresh = await read(await committedFresh);
              check(
                fresh.operationId === next.operationId,
                "Fresh operation was blocked on the same form",
              );
              await complete(fresh);
            }
          } finally {
            await a.tab.unroute(api + confirmPath, lose);
          }
        },
      );
    }

    await stage(
      "reload releases a bulk confirmation that never reached the API",
      async () => {
        const { tab, call } = await session("admin", {
          width: 1440,
          height: 960,
        });
        const gift = catalog.items[9];
        const previewPath = `${grantPath}/bulk/preview`;
        const confirmPath = `${grantPath}/bulk/confirm`;
        const start = tab.getByRole("button", { name: /بدء المنح الجماعي/ });
        const dialog = tab.getByRole("dialog");
        await go(tab, `${grantPath}?gift=${gift.id}`);
        await tab
          .getByLabel(/اختر الهدية المراد منحها/)
          .locator(`option[value="${gift.id}"]`)
          .waitFor({ state: "attached" });
        const firstPreview = response(tab, "POST", previewPath);
        await button(tab, "منح جماعي عام").click();
        const original = await read(await firstPreview);
        const lost = Promise.withResolvers();
        const interrupted = (route) => {
          lost.resolve(route.request().postDataJSON());
          return route.abort("failed");
        };
        await tab.route(api + confirmPath, interrupted);
        let originalRequest;
        try {
          await start.click();
          await button(dialog, "تأكيد المنح للجميع").click();
          await dialog.getByText(/تعذر تأكيد النتيجة/).waitFor();
          originalRequest = await lost.promise;
        } finally {
          await tab.unroute(api + confirmPath, interrupted);
        }
        await tab.reload();
        await roles(tab, "heading", "تعذر استرداد العملية").waitFor();
        await call(
          "GET",
          `${grantPath}/bulk/${original.operationId}`,
          undefined,
          404,
        );
        check(
          (await roles(
            tab,
            "heading",
            "لم تبدأ عملية المنح السابقة",
          ).count()) === 0,
          "A point-in-time 404 was reported as a terminal outcome",
        );
        const freshPreview = response(tab, "POST", previewPath);
        await button(tab, "منح جماعي عام").click();
        check(
          (await read(await freshPreview)).operationId !== original.operationId,
          "The missing operation was reused instead of creating an explicit new preview",
        );
        check(
          await start.isDisabled(),
          "A missing receipt prematurely released the form",
        );
        const closurePath = `${grantPath}/bulk/${original.operationId}/closure`;
        const closing = response(tab, "POST", closurePath);
        await button(tab, "إعادة المحاولة").click();
        const closed = await read(await closing);
        check(
          closed.state === "not_started" &&
            closed.operationId === original.operationId,
          "The server did not close the missing operation",
        );
        await roles(tab, "heading", "لم تبدأ عملية المنح السابقة").waitFor();
        await call("POST", confirmPath, originalRequest, 409);
        await start.click();
        await button(dialog, "إلغاء").click();
        check(
          (await giftsFor(gift.id)).pagination.total === 1,
          "The missing operation or preview changed persisted grants",
        );
      },
    );

    await stage(
      "client history keeps a bulk confirmation waiting on the administrator row",
      async () => {
        const { tab } = await session("admin", { width: 1440, height: 960 });
        const independent = await session("admin", { width: 390, height: 844 });
        const { user: actor } = await independent.call("GET", "/users/me");
        const [originalGift, nextGift] = catalog.items.slice(10, 12);
        const bulkPath = `${grantPath}/bulk`;
        const previewPath = `${bulkPath}/preview`;
        const confirmPath = `${bulkPath}/confirm`;
        const menu = tab.getByLabel(/اختر الهدية/);
        const buttonStart = tab.getByRole("button", {
          name: /بدء المنح الجماعي/,
        });
        const dialog = tab.getByRole("dialog");
        const adminNav = tab.getByRole("navigation", {
          name: "تنقل لوحة الإدارة",
        });
        const selectAndPreview = async (gift) => {
          await menu.selectOption(gift.id);
          const reply = response(
            tab,
            "POST",
            previewPath,
            (request) => request.postDataJSON().giftId === gift.id,
          );
          await button(tab, "منح جماعي عام").click();
          return read(await reply);
        };
        const lockRequest = async (path, method = "GET") => {
          const result = await fetch(lockOrigin + path, {
            method,
            signal: AbortSignal.timeout(3000),
          });
          check(result.ok, `Disposable row-lock fixture failed at ${path}`);
          return result;
        };
        const waitForLock = async (state) => {
          const deadline = Date.now() + 4500;
          while (Date.now() < deadline) {
            const waiting = await (await lockRequest("/waiting")).json();
            if (waiting[state]) return;
            await new Promise((done) => setTimeout(done, 25));
          }
          throw new Error(`PostgreSQL did not observe the ${state} lock wait`);
        };
        await go(tab, "/admin");
        await roles(adminNav, "link", "منح وسجل الهدايا").click();
        await tab.waitForURL(`**${grantPath}`);
        await tab.evaluate(() => {
          window.bulkHistoryDocument = true;
        });
        const original = await selectAndPreview(originalGift);
        check(
          original.eligibleCount > 20,
          "The row-lock proof needs more than one batch",
        );
        const activeReadersPath =
          "/admin/users?role=user&status=active&limit=100";
        const firstReaders = await b.call("GET", activeReadersPath);
        const remainingReaders = await b.call(
          "GET",
          activeReadersPath + "&page=2",
        );
        const priorGrants = await b.call(
          "GET",
          `${grantPath}?giftId=${originalGift.id}&status=active&limit=100`,
        );
        const alreadyOwned = new Set(
          priorGrants.items.map(({ userId }) => userId),
        );
        const originalRecipients = [
          ...firstReaders.items,
          ...remainingReaders.items,
        ]
          .map(({ id }) => id)
          .filter((id) => !alreadyOwned.has(id));
        check(
          originalRecipients.length === original.eligibleCount &&
            !remainingReaders.pagination.hasNextPage,
          "The expected reader set did not cover the complete snapshot",
        );
        await tab
          .getByLabel("سبب المنح الجماعي")
          .fill("Original row-lock snapshot");
        await buttonStart.click();
        const confirmed = response(tab, "POST", confirmPath);
        const originalPath = `${bulkPath}/${original.operationId}`;
        let attempted;
        try {
          await lockRequest("/hold", "POST");
          await button(dialog, "تأكيد المنح للجميع").click();
          await waitForLock("confirmation");
          await tab.goBack();
          await tab.waitForURL((url) => !url.pathname.endsWith(grantPath));
          await tab.goForward();
          await tab.waitForURL(`**${grantPath}`);
          check(
            await tab.evaluate(() => window.bulkHistoryDocument === true),
            "The journey must use in-dashboard history",
          );
          const restored = response(tab, "GET", originalPath);
          await waitForLock("receipt");
          attempted = await selectAndPreview(nextGift);
          check(
            await buttonStart.isDisabled(),
            "A second operation was allowed while the original receipt was unresolved",
          );
          const stored = await tab.evaluate(() =>
            Object.keys(sessionStorage)
              .filter((key) => key.startsWith("fury.bulk-gift."))
              .map((key) => sessionStorage.getItem(key)),
          );
          check(
            stored.length === 1 && stored[0] === original.operationId,
            "The dashboard dropped the original operation reference",
          );
          await independent.call(
            "GET",
            `${bulkPath}/${attempted.operationId}`,
            undefined,
            404,
          );
          await lockRequest("/release", "POST");
          check(
            (await read(await restored)).operationId === original.operationId,
            "History restored the wrong receipt",
          );
        } finally {
          await lockRequest("/release", "POST");
        }
        const firstReply = await confirmed;
        const firstBatch = await read(firstReply);
        const submitted = firstReply.request().postDataJSON();
        check(
          firstBatch.operationId === original.operationId &&
            firstBatch.state === "pending" &&
            firstBatch.grantedCount === 20,
          "The original operation did not persist its first batch after releasing the lock",
        );
        check(
          (await independent.call("GET", originalPath)).grantedCount === 20,
          "Separate session cannot see the original pending batch",
        );
        const nextPreview = response(
          tab,
          "POST",
          previewPath,
          (request) => request.postDataJSON().giftId === nextGift.id,
        );
        const completed = await finishBulk(tab, firstBatch);
        const next = await read(await nextPreview);
        check(
          next.operationId !== original.operationId &&
            next.operationId !== attempted.operationId,
          "Starting B needs a fresh confirmation after A finishes",
        );
        await buttonStart.click();
        const nextReply = response(tab, "POST", confirmPath);
        await button(dialog, "تأكيد المنح للجميع").click();
        const second = await finishBulk(tab, await read(await nextReply));
        async function verifyCompleted(
          gift,
          operation,
          copy,
          expectedRecipients,
        ) {
          const verified = await independent.call(
            "GET",
            `${bulkPath}/${operation.operationId}`,
          );
          check(
            verified.state === "completed" &&
              verified.grantedCount === verified.eligibleCount &&
              verified.grantedCount === operation.grantedCount,
            "Independent receipt does not match the completed operation",
          );
          const history = `${grantPath}?giftId=${gift.id}&limit=100`;
          const first = await b.call("GET", history);
          const secondPage = await b.call("GET", `${history}&page=2`);
          const historyRows = [...first.items, ...secondPage.items];
          const notified = historyRows.filter(
            ({ notificationTitle }) => notificationTitle !== null,
          );
          check(
            historyRows.length === verified.grantedCount + 1 &&
              first.pagination.total === historyRows.length &&
              new Set(historyRows.map(({ userId }) => userId)).size ===
                historyRows.length &&
              notified.length === verified.grantedCount &&
              notified.every(
                (row) =>
                  row.grantedByUserId === actor.id &&
                  row.reason === copy.reason &&
                  row.notificationTitle === copy.notificationTitle &&
                  row.notificationBody === copy.notificationBody,
              ),
            "Independent history changed the actor, grant or notification copy",
          );
          if (expectedRecipients !== undefined) {
            const recipients = new Set(notified.map(({ userId }) => userId));
            check(
              expectedRecipients.every((id) => recipients.has(id)),
              "The resumed operation changed the confirmed recipient set",
            );
          }
          return { ...verified, notices: notified.length };
        }
        check(
          second.operationId === next.operationId,
          "B returned an unrelated operation",
        );
        await independent.call(
          "GET",
          `${bulkPath}/${attempted.operationId}`,
          undefined,
          404,
        );
        bulkRowLockRecovery = {
          firstBatch: firstBatch.grantedCount,
          original: await verifyCompleted(
            originalGift,
            completed,
            submitted,
            originalRecipients,
          ),
          subsequent: await verifyCompleted(
            nextGift,
            second,
            (await nextReply).request().postDataJSON(),
          ),
        };
      },
    );

    await stage(
      "one Chapter file selection recovers a failed middle item and matches the published reader",
      async () => {
        const catalog = await b.call(
          "GET",
          "/content/admin/works?search=p08-proof-manga",
        );
        const work = catalog.items.find(
          ({ slug }) => slug === "p08-proof-manga",
        );
        check(work?.id, "Missing illustrated Work in admin catalog");
        const chapters = `/content/admin/works/${work.id}/chapters`;
        const editor = `/admin/works/${work.id}/chapters`;
        await go(a.tab, editor + "/new");
        await a.tab.getByLabel("رقم الفصل").fill("8");
        await a.tab.getByLabel("عنوان الفصل").fill("Disposable batch Chapter");
        const input = a.tab.getByLabel("ارفع صورة صفحة أو اختر صورة مقبولة", {
          exact: true,
        });
        check(
          (await input.getAttribute("multiple")) !== null,
          "Chapter picker is single-file",
        );
        const assets = [];
        const recordPage = async (observed) => {
          if (
            observed.request().method() === "POST" &&
            observed.url() === api + "/media/assets" &&
            observed.status() === 201
          )
            assets.push((await observed.json()).data.id);
        };
        a.tab.on("response", recordPage);
        await input.setInputFiles([
          `${fixtureDirectory}/page-1.png`,
          `${fixtureDirectory}/rejected-page.png`,
          `${fixtureDirectory}/page-3.png`,
        ]);
        await a.tab
          .getByText(/ملف الصورة غير صالح|صيغة الصورة غير مدعومة/)
          .waitFor();
        check(
          (await button(a.tab, "إزالة الصفحة 1").count()) === 1 &&
            (await button(a.tab, "إزالة الصفحة 2").count()) === 0,
          "Failure changed the order or skipped the middle item",
        );
        await input.setInputFiles(`${fixtureDirectory}/page-2.png`);
        await button(a.tab, "إزالة الصفحة 3").waitFor();
        a.tab.off("response", recordPage);
        check(assets.length === 3, "Expected three distinct accepted attempts");
        await button(a.tab, "تحريك الصفحة 3 للأعلى").click();
        await button(a.tab, "إزالة الصفحة 3").click();
        const created = response(a.tab, "POST", chapters);
        await button(a.tab, "حفظ المسودة").click();
        const { chapter } = await read(await created, 201);
        check(
          JSON.stringify(
            chapter.pages.map(({ position, assetId }) => [position, assetId]),
          ) ===
            JSON.stringify([
              [1, assets[0]],
              [2, assets[2]],
            ]),
          "Saved positions or accepted asset IDs differ from the selected order",
        );
        await go(b.tab, `${editor}/${chapter.id}/edit`);
        await button(b.tab, "معاينة خاصة").click();
        const dialog = b.tab.getByRole("dialog");
        await button(dialog, "النسخة المحفوظة").click();
        const colors = async (scope) =>
          scope.getByRole("img").evaluateAll(async (images) =>
            Promise.all(
              images
                .filter((img) => img.alt.includes("صفحة"))
                .map(async (img) => {
                  await img.decode();
                  const canvas = document.createElement("canvas");
                  canvas.width = canvas.height = 1;
                  const context = canvas.getContext("2d");
                  context.drawImage(img, 0, 0, 1, 1);
                  return Array.from(context.getImageData(0, 0, 1, 1).data);
                }),
            ),
          );
        await dialog.getByRole("img", { name: /صفحة/ }).nth(1).waitFor();
        const preview = await colors(dialog);
        await b.tab.keyboard.press("Escape");
        const published = response(
          b.tab,
          "PUT",
          chapters + `/${chapter.id}/publication`,
        );
        await button(b.tab, "نشر الفصل").click();
        await button(b.tab.getByRole("dialog"), "تأكيد").click();
        await read(await published);
        await go(reader.tab, "/story/p08-proof-manga/chapter/8");
        await reader.tab.getByRole("img", { name: /صفحة/ }).nth(1).waitFor();
        check(
          JSON.stringify(await colors(reader.tab)) ===
            JSON.stringify(preview) && preview.length === 2,
          "Saved preview and reader pixels differ",
        );
      },
    );

    await stage(
      "creation and editing wait for illustrated batches, preserving accepted pages on cancellation",
      async () => {
        const { items } = await b.call(
          "GET",
          "/content/admin/works?search=p08-proof-manga",
        );
        const work = items.find(({ slug }) => slug === "p08-proof-manga");
        const chapters = `/content/admin/works/${work.id}/chapters`;
        const editor = `/admin/works/${work.id}/chapters`;
        await go(a.tab, editor + "/new");
        await a.tab.getByLabel("رقم الفصل").fill("9");
        await a.tab
          .getByLabel("عنوان الفصل")
          .fill("Complete illustrated upload");
        const input = a.tab.getByLabel("ارفع صورة صفحة أو اختر صورة مقبولة", {
          exact: true,
        });
        const save = button(a.tab, "حفظ المسودة");
        const assets = [];
        const deferred = Promise.withResolvers();
        const arrived = Promise.withResolvers();
        const uploadPath = api + "/media/assets";
        let uploadCount = 0;
        const recordUploaded = async (observed) => {
          if (
            observed.request().method() === "POST" &&
            observed.url() === uploadPath &&
            observed.status() === 201
          )
            assets.push((await observed.json()).data.id);
        };
        const holdSecond = async (route) => {
          if (route.request().method() !== "POST") return route.continue();
          if (++uploadCount === 2) {
            arrived.resolve();
            await deferred.promise;
          }
          await route.continue();
        };
        a.tab.on("response", recordUploaded);
        await a.tab.route(uploadPath, holdSecond);
        try {
          await input.setInputFiles(
            [1, 2, 3].map((n) => `${fixtureDirectory}/page-${n}.png`),
          );
          await button(a.tab, "إزالة الصفحة 1").waitFor();
          await arrived.promise;
          check(
            await save.isDisabled(),
            "Save could write a partial new Chapter",
          );
          check(
            (await b.call("GET", chapters)).items.every(
              ({ number }) => number !== 9,
            ),
            "Another admin sees a partial Chapter during upload",
          );
        } finally {
          deferred.resolve();
        }
        await button(a.tab, "إزالة الصفحة 3").waitFor();
        await a.tab.unroute(uploadPath, holdSecond);
        a.tab.off("response", recordUploaded);
        check(
          assets.length === 3,
          "Expected all three media requests to be accepted",
        );
        await button(a.tab, "تحريك الصفحة 3 للأعلى").click();
        const created = response(a.tab, "POST", chapters);
        await save.click();
        const { chapter } = await read(await created, 201);
        const record = `${chapters}/${chapter.id}`;
        await a.tab.waitForURL(`**${editor}/${chapter.id}/edit`);
        const { chapter: readback } = await b.call("GET", record);
        const ordered = [assets[0], assets[2], assets[1]];
        check(
          JSON.stringify(
            readback.pages.map(({ assetId, position }) => [assetId, position]),
          ) === JSON.stringify(ordered.map((id, index) => [id, index + 1])),
          "The second session did not read all three assets in the chosen order",
        );

        await input.setInputFiles([
          `${fixtureDirectory}/page-4.png`,
          `${fixtureDirectory}/rejected-page.png`,
          `${fixtureDirectory}/page-1.png`,
        ]);
        await a.tab
          .getByText(/ملف الصورة غير صالح|صيغة الصورة غير مدعومة/)
          .waitFor();
        check(
          (await save.isDisabled()) &&
            (await button(a.tab, "نشر الفصل").isDisabled()),
          "An unresolved edit can save or publish",
        );
        const { chapter: beforeCancel } = await b.call("GET", record);
        check(
          beforeCancel.pages.length === 3 &&
            beforeCancel.publicationStatus === "draft",
          "Unresolved editing changed the persisted Chapter",
        );
        await button(a.tab, "إلغاء بقية الدفعة").click();
        await a.tab
          .getByText(/يمكنك حفظ الصفحات الظاهرة في قائمة الفصل/)
          .waitFor();
        await button(a.tab, "إزالة الصفحة 4").waitFor();
        check(
          (await button(a.tab, "إزالة الصفحة 5").count()) === 0,
          "Cancellation did not discard the remaining queue",
        );
        const updated = response(a.tab, "PATCH", record);
        await save.click();
        await read(await updated);
        const { chapter: afterCancel } = await b.call("GET", record);
        check(
          afterCancel.pages.length === 4 &&
            afterCancel.pages
              .slice(0, 3)
              .every(({ assetId }, index) => assetId === ordered[index]),
          "Cancellation did not retain the accepted pages and their order",
        );
      },
    );

    await stage(
      "private note save survives a lost acknowledgement and a failed background account refresh",
      async () => {
        const userPath = `/admin/users/${target.id}`;
        const notePath = userPath + "/notes";
        const privateNote = "Disposable private account review";
        await go(a.tab, userPath);
        const field = a.tab.getByRole("textbox", {
          name: "ملاحظة إدارية خاصة",
        });
        const save = button(a.tab, "حفظ الملاحظة");
        await field.fill("   ");
        check(await save.isDisabled(), "The note accepted whitespace");
        await field.fill(privateNote);
        let committed;
        let firstAttempt;
        const loseReply = async (route) => {
          firstAttempt = route.request().postDataJSON();
          committed = await route.fetch();
          await route.abort("failed");
        };
        await a.tab.route(api + notePath, loseReply, { times: 1 });
        await save.evaluate((control) => {
          control.click();
          control.click();
        });
        await a.tab.getByText("تعذر تأكيد حفظ الملاحظة").waitFor();
        check(
          (await field.inputValue()) === privateNote,
          "The draft disappeared after a lost acknowledgement",
        );
        const original = await read(committed);
        const afterLoss = await b.call("GET", userPath);
        check(
          afterLoss.totals.moderationNotes === 1 &&
            afterLoss.moderationNotes[0].id === original.id,
          "Double submission wrote a second note",
        );
        let failedReads = 0;
        const failDetail = async (route) => {
          failedReads += 1;
          await route.fulfill({
            status: 503,
            json: { success: false, code: "SERVICE_UNAVAILABLE" },
            headers: {
              "access-control-allow-origin": web,
              "access-control-allow-credentials": "true",
            },
          });
        };
        await a.tab.route(api + userPath, failDetail);
        try {
          await refetch(a.tab, userPath, 503);
          await a.tab
            .getByText("تعذر تحميل المستخدم", { exact: true })
            .waitFor();
          check(
            (await field.count()) === 0,
            "The unavailable detail still exposes its note editor",
          );
        } finally {
          await a.tab.unroute(api + userPath, failDetail);
        }
        const recovered = response(a.tab, "GET", userPath);
        await button(a.tab, "إعادة المحاولة").press("Enter");
        await read(await recovered);
        await field.waitFor();
        check(
          a.tab.url() === web + userPath &&
            (await field.inputValue()) === privateNote,
          "Retry loaded the same account but lost its unsent note text",
        );

        const replay = response(a.tab, "POST", notePath);
        await save.press("Enter");
        const reply = await replay;
        const replayed = await read(reply);
        check(
          replayed.id === original.id &&
            reply.request().postDataJSON().attemptId === firstAttempt.attemptId,
          "The retry did not replay the original attempt",
        );
        await a.tab.getByText("تم حفظ الملاحظة", { exact: true }).waitFor();
        await a.tab.getByText(privateNote, { exact: true }).waitFor();
        check(
          (await field.inputValue()) === "",
          "The acknowledged draft was not cleared",
        );
        await go(b.tab, userPath);
        await b.tab.getByText(privateNote, { exact: true }).waitFor();
        await b.tab.reload();
        await b.tab.getByText(privateNote, { exact: true }).waitFor();
        const secondRead = await b.call("GET", userPath);
        check(
          (await b.tab.getByText(privateNote, { exact: true }).count()) === 1 &&
            secondRead.totals.moderationNotes === 1 &&
            secondRead.moderationNotes[0].id === original.id,
          "The second admin sees a duplicate note",
        );
        await reader.call("GET", userPath, undefined, 403);
        const own = await reader.call("GET", "/users/me");
        check(
          !JSON.stringify(own).includes(privateNote),
          "The reader account response exposes the note",
        );
        await a.tab.screenshot({
          path: "output/playwright/phase-one-repair/desktop-account-note.png",
          animations: "disabled",
        });
        noteRefreshRecovery = {
          failedReads,
          originalAttemptId: firstAttempt.attemptId,
          retriedAttemptId: reply.request().postDataJSON().attemptId,
          originalNoteId: original.id,
          replayedNoteId: replayed.id,
          secondAdminRows: secondRead.totals.moderationNotes,
        };
      },
    );

    await stage(
      "moderation history shows full totals for bounded notes and mixed event sources",
      async () => {
        const author = await session("review-reader-1", {
          width: 390,
          height: 844,
        });
        const { user } = await author.call("GET", "/users/me");
        const userPath = `/admin/users/${user.id}`;
        const prefix = "Disposable history note";
        for (let index = 1; index <= 23; index += 1) {
          await a.call("POST", userPath + "/notes", {
            attemptId: uuid(),
            content: `${prefix} ${index}`,
          });
        }
        const heading = a.tab.getByRole("heading", {
          name: "سجل الإشراف والملاحظات الإدارية",
        });
        const badge = heading.locator("..").getByText(/^\d+$/u);
        const notes = a.tab.getByText(/^Disposable history note \d+$/u);
        async function inspectHistory(expected, total) {
          const persisted = await b.call("GET", userPath);
          const { moderationNotes, statusHistory, discussionHistory } =
            persisted.totals;
          check(
            moderationNotes === 23 &&
              statusHistory === expected.status &&
              discussionHistory === expected.discussion &&
              persisted.moderationNotes.length === 20,
            `Unexpected history totals: ${moderationNotes} notes, ${statusHistory} status events, ${discussionHistory} discussion events, ${persisted.moderationNotes.length} returned notes`,
          );
          await a.tab.getByText(`${prefix} 23`, { exact: true }).waitFor();
          const displayed = Number(await badge.textContent());
          check(
            displayed === total,
            `Moderation history badge showed ${displayed}; expected ${total}`,
          );
          const visibleNotes = await notes.allTextContents();
          check(
            visibleNotes.length === 20 &&
              visibleNotes.every(
                (text, index) => text === `${prefix} ${23 - index}`,
              ),
            "Moderation history did not render the latest 20 notes in order",
          );
          return {
            moderationNotes,
            statusHistory,
            discussionHistory,
            badge: displayed,
            visibleNotes: visibleNotes.length,
          };
        }

        await go(a.tab, userPath);
        const notesOnly = await inspectHistory(
          { status: 0, discussion: 0 },
          23,
        );
        const comment = await author.call(
          "POST",
          "/community/works/p08-proof-manga/comments",
          {
            commandId: uuid(),
            text: "Disposable author for mixed account history",
          },
          201,
        );
        const hideReason = "Disposable moderation history event";
        await a.call(
          "PUT",
          `/community/admin/comments/${comment.commentId}/visibility`,
          {
            commandId: uuid(),
            expectedVersion: comment.version,
            visibility: "hidden",
            reason: hideReason,
          },
        );
        const statusReason = "Disposable account history suspension";
        const before = await a.call("GET", userPath);
        const suspended = await a.call("PATCH", userPath + "/status", {
          status: "suspended",
          expectedVersion: before.statusVersion,
          reason: statusReason,
        });
        await a.call("PATCH", userPath + "/status", {
          status: "active",
          expectedVersion: suspended.statusVersion,
        });
        await a.tab.reload();
        const mixed = await inspectHistory({ status: 2, discussion: 1 }, 26);
        await a.tab.getByText(hideReason, { exact: true }).waitFor();
        await a.tab.getByText(statusReason, { exact: true }).waitFor();
        await a.tab.getByText("استعادة نشاط الحساب", { exact: true }).waitFor();
        moderationHistoryBadges = { notesOnly, mixed };
      },
    );

    await stage(
      "both suspension controls record the reviewed reason, preserve stale drafts and restore reader access",
      async () => {
        const userPath = `/admin/users/${target.id}`;
        const statusPath = userPath + "/status";
        await go(a.tab, userPath);
        const initial = await b.call("GET", userPath);
        const writes = [];
        const watch = (request) => {
          if (
            request.url() === api + statusPath &&
            request.method() === "PATCH"
          )
            writes.push(request.postDataJSON());
        };
        for (const tab of [a.tab, b.tab]) tab.on("request", watch);
        try {
          const suspend = button(a.tab, "تعليق الحساب");
          await suspend.press("Enter");
          const detailDialog = a.tab.getByRole("dialog");
          const detailReason = detailDialog.getByRole("textbox", {
            name: "سبب التعليق",
          });
          const confirm = button(detailDialog, "تأكيد التعليق");
          check(
            await detailReason.evaluate(
              (field) => document.activeElement === field,
            ),
            "Initial focus missed the suspension reason",
          );
          await detailReason.fill("   ");
          check(await confirm.isDisabled(), "Whitespace enabled suspension");
          await detailReason.fill("Disposable reason preserved after conflict");
          await detailReason.press("Shift+Tab");
          check(
            await confirm.evaluate(
              (control) => document.activeElement === control,
            ),
            "Tab order leaked outside the dialog",
          );
          await a.tab.keyboard.press("Escape");
          await detailDialog.waitFor({ state: "hidden" });
          check(
            writes.length === 0 &&
              (await suspend.evaluate(
                (control) => document.activeElement === control,
              )),
            "Cancellation wrote or failed to return focus",
          );

          await suspend.press("Enter");
          const preserved = "Disposable reason preserved after conflict";
          await detailReason.fill(preserved);
          await go(b.tab, "/admin/users");
          await b.tab
            .getByRole("textbox", { name: "البحث عن مستخدم" })
            .fill("review-recipient");
          const listDialog = b.tab.getByRole("dialog");
          const suspendFromList = button(b.tab, `تعليق حساب ${target.name}`);
          await suspendFromList.press("Enter");
          const listReason = listDialog.getByRole("textbox", {
            name: "سبب التعليق",
          });
          const listConfirm = button(listDialog, "تأكيد التعليق");
          await listReason.fill("Disposable reason from the account list");
          await button(listDialog, "إلغاء").press("Enter");
          check(
            writes.length === 0,
            "Cancelling the list confirmation wrote to the server",
          );
          await suspendFromList.press("Enter");
          await listReason.fill("Disposable reason from the account list");
          await b.tab.screenshot({
            path: "output/playwright/phase-one-repair/mobile-account-suspension.png",
            animations: "disabled",
          });
          const first = response(b.tab, "PATCH", statusPath);
          await listConfirm.evaluate((control) => {
            control.click();
            control.click();
          });
          const suspended = await read(await first);
          check(
            writes.length === 1 &&
              writes[0].expectedVersion === initial.statusVersion &&
              writes[0].reason === "Disposable reason from the account list",
            "List suspension did not issue exactly the reviewed command",
          );
          await reader.call("GET", "/users/me", undefined, 401);
          await reader.call("GET", "/library/bookmarks", undefined, 401);

          const activateFromList = button(b.tab, `إلغاء تعليق ${target.name}`);
          await activateFromList.press("Enter");
          const restored = response(b.tab, "PATCH", statusPath);
          await button(listDialog, "تأكيد إعادة التنشيط").press("Enter");
          const active = await read(await restored);
          check(
            active.statusVersion === suspended.statusVersion + 1,
            "List reactivation did not advance the account version",
          );

          const stale = response(a.tab, "PATCH", statusPath);
          await confirm.press("Enter");
          await read(await stale, 409);
          await detailDialog.getByText(/أكّده من جديد/u).waitFor();
          check(
            writes.length === 3 &&
              writes[2].expectedVersion === initial.statusVersion &&
              (await detailReason.inputValue()) === preserved,
            "Conflict discarded the draft or wrote again without confirmation",
          );
          await a.tab.screenshot({
            path: "output/playwright/phase-one-repair/desktop-account-suspension-conflict.png",
            animations: "disabled",
          });
          const reviewed = response(a.tab, "PATCH", statusPath);
          await confirm.press("Enter");
          const current = await read(await reviewed);
          check(
            writes.length === 4 &&
              writes[3].expectedVersion === active.statusVersion &&
              writes[3].reason === preserved,
            "Detail suspension did not use the re-reviewed version and reason",
          );
          await go(b.tab, userPath);
          await b.tab.getByText(preserved, { exact: true }).waitFor();

          const reactivate = button(a.tab, "إلغاء تعليق الحساب");
          await reactivate.press("Enter");
          await a.tab.keyboard.press("Escape");
          await detailDialog.waitFor({ state: "hidden" });
          check(writes.length === 4, "Cancelling reactivation sent a write");
          await reactivate.press("Enter");
          const final = response(a.tab, "PATCH", statusPath);
          await button(detailDialog, "تأكيد إعادة التنشيط").press("Enter");
          const latest = await read(await final);
          check(
            writes.length === 5 &&
              writes[4].expectedVersion === current.statusVersion &&
              latest.status === "active",
            "Detail reactivation was not a single confirmed transition",
          );
          await reader.signIn();
          await reader.call("GET", "/users/me");
          await reader.call("GET", "/library/bookmarks");
        } finally {
          for (const tab of [a.tab, b.tab]) tab.off("request", watch);
        }
      },
    );

    await stage(
      "nine non-ad sections across desktop and mobile RTL, keyboard and second-session reload",
      async () => {
        const commentText = "Disposable comment for dashboard readiness";
        const reportText = "Disposable report for dashboard readiness";
        const reportReader = await session("p08-phase13-reporter", {
          width: 390,
          height: 844,
        });
        const comment = await reader.call(
          "POST",
          "/community/works/p08-proof-manga/comments",
          { commandId: uuid(), text: commentText },
          201,
        );
        await reportReader.call(
          "POST",
          `/community/comments/${comment.commentId}/reports`,
          {
            commandId: uuid(),
            expectedVersion: comment.version,
            reason: "spoiler",
            description: reportText,
          },
          201,
        );
        const { metrics } = await b.call("GET", "/admin/overview");
        const users = await b.call("GET", "/admin/users?limit=1");
        const history = await b.call("GET", grantPath);
        const exact = (scope, text) => scope.getByText(text, { exact: true });
        const stat = (scope, label, value) =>
          exact(
            scope.getByRole("article").filter({ hasText: label }),
            value.toLocaleString("ar-EG"),
          );
        const routes = {
          dashboard: (main) =>
            stat(main, "المستخدمون النشطون", metrics.activeUsers),
          gifts: (main) => roles(main, "heading", "Admin B committed name"),
          "gifts/grants": (main) =>
            exact(main, `إجمالي السجلات: ${history.pagination.total}`),
          users: (main) =>
            stat(main, "إجمالي المستخدمين", users.pagination.total),
          contact: (main) =>
            exact(main, "Disposable support draft and recovery"),
          works: (main) => exact(main, "p08-proof-manga"),
          categories: (main) => exact(main, "Disposable catalog"),
          comments: (main) => exact(main, commentText),
          reports: (main) =>
            main.getByRole("row").filter({ hasText: commentText }),
        };
        for (const [route, content] of Object.entries(routes)) {
          for (const [label, tab] of [
            ["desktop", a.tab],
            ["mobile", b.tab],
          ]) {
            await go(tab, `/admin/${route}`);
            const main = tab.locator("#main-admin-content");
            await content(main).waitFor();
            check(
              (await tab.locator("html").getAttribute("dir")) === "rtl",
              `Missing RTL on ${route}`,
            );
            if (label === "mobile") {
              const menu = button(tab, "فتح القائمة");
              await menu.press("Enter");
              check(
                (await button(tab, "إغلاق القائمة").getAttribute(
                  "aria-expanded",
                )) === "true",
                "Menu did not open with Enter",
              );
              await tab.keyboard.press("Escape");
              await menu.waitFor();
            } else {
              await tab.keyboard.press("Tab");
            }
            await tab.reload();
            await content(main).waitFor();
            await tab.screenshot({
              path: `output/playwright/phase-one-repair/${label}-${route.replace("/", "-")}.png`,
              animations: "disabled",
            });
          }
        }
      },
    );
    return {
      mode: "admin",
      results,
      failures,
      bulkRecovery,
      bulkRowLockRecovery,
      noteRefreshRecovery,
      moderationHistoryBadges,
    };
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
};
