"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { AlertCircle, CheckCircle2, Eye, Save } from "lucide-react";
import { ZodError } from "zod";
import {
  positiveIntegerSchema,
  type AdminChapterListQuery,
  type PublicationStatus,
} from "@fury/contracts";
import { Button } from "@/components/ui/Button/Button";
import { TextInput } from "@/components/ui/FormInput/FormInput";

import { SafeAdminContentError } from "../../api/admin-content.api";
import {
  adminChapterErrorMessage,
  chapterFieldErrors,
} from "../../model/admin-content.errors";
import { useAdminWorkDetail } from "../../hooks/admin-content.hooks";
import {
  useAdminChapterDetail,
  useAdminChapterList,
  useSaveAdminChapter,
  usePublishAdminChapter,
} from "../../hooks/admin-chapter.hooks";
import { AdminConfirmDialog } from "../AdminConfirmDialog/AdminConfirmDialog";
import {
  createIllustratedChapterCommand,
  savedChapterPages,
  updateIllustratedChapterCommand,
  type EditableChapterPage,
} from "../../model/admin-chapter-editor";
import {
  createTextChapterCommand,
  savedTextBlocks as readSavedTextBlocks,
  updateTextChapterCommand,
  type EditableTextBlock,
} from "../../model/admin-chapter-text";
import { IllustratedChapterEditor } from "./IllustratedChapterEditor";
import { TextChapterEditor } from "./TextChapterEditor";
import { ChapterPreviewModal } from "./ChapterPreviewModal";
import styles from "./AdminChapterForm.module.css";

interface AdminChapterFormProps {
  workId: string;
  chapterId?: string | undefined;
}

const latestChapterQuery = {
  page: 1,
  limit: 1,
  sort: "number_desc",
} satisfies AdminChapterListQuery;

export function AdminChapterForm({ workId, chapterId }: AdminChapterFormProps) {
  const router = useRouter();
  const creating = chapterId === undefined;
  const work = useAdminWorkDetail(workId);
  const detail = useAdminChapterDetail(workId, chapterId);
  const latestChapter = useAdminChapterList(workId, latestChapterQuery, {
    enabled: creating,
    staleTime: 0,
  });
  const nextNumber = (latestChapter.data?.items[0]?.number ?? 0) + 1;
  const defaultNumber = creating
    ? (positiveIntegerSchema.safeParse(nextNumber).data ?? Number.NaN)
    : 1;
  const latestChapterUnavailable =
    creating &&
    (latestChapter.denied ||
      latestChapter.actorId !== work.actorId ||
      latestChapter.data === undefined);
  const save = useSaveAdminChapter();
  const publication = usePublishAdminChapter();
  const [publicationTarget, setPublicationTarget] =
    useState<PublicationStatus | null>(null);
  const [enteredNumber, setNumber] = useState<number>();
  const number = enteredNumber ?? defaultNumber;
  const [title, setTitle] = useState("");
  const [pages, setPages] = useState<EditableChapterPage[]>([]);
  const [savedPages, setSavedPages] = useState<EditableChapterPage[]>([]);
  const [textBlocks, setTextBlocks] = useState<EditableTextBlock[]>([]);
  const [savedTextBlocks, setSavedTextBlocks] = useState<EditableTextBlock[]>(
    [],
  );
  const [persistedNumber, setSavedNumber] = useState<number>();
  const savedNumber = persistedNumber ?? defaultNumber;
  const [savedTitle, setSavedTitle] = useState("");
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<"success" | "error">("error");
  const showStatus = (text: string, tone: "success" | "error") => {
    setMessageTone(tone);
    setMessage(text);
  };
  const [needsReconcile, setNeedsReconcile] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    number?: string;
    title?: string;
    textContent?: string;
    pages?: string;
  }>({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [activeBatchScope, setActiveBatchScope] = useState<string | null>(null);
  const editorScope = `${work.actorId ?? ""}:${workId}:${chapterId ?? "new"}`;
  const batchActive = activeBatchScope === editorScope;
  const changeBatchActivity = useCallback(
    (active: boolean) => {
      setActiveBatchScope((current) =>
        active ? editorScope : current === editorScope ? null : current,
      );
    },
    [editorScope],
  );
  const [loadedRevision, setLoadedRevision] = useState<{
    chapterId: string;
    version: number;
    actorId: string | null;
  } | null>(null);
  const editRevision = useRef(0);
  const activeActor = useRef(work.actorId);
  const hasUnsavedChanges =
    !Object.is(number, savedNumber) ||
    title !== savedTitle ||
    JSON.stringify(pages) !== JSON.stringify(savedPages) ||
    JSON.stringify(textBlocks) !== JSON.stringify(savedTextBlocks);
  const previousRevision = loadedRevision;
  const serverRevisionChanged =
    detail.data !== undefined &&
    detail.data.id === chapterId &&
    detail.data.workId === workId &&
    previousRevision?.chapterId === detail.data.id &&
    previousRevision.actorId === work.actorId &&
    detail.data.version > previousRevision.version &&
    (hasUnsavedChanges || save.isPending || batchActive);
  const requiresComparison = needsReconcile || serverRevisionChanged;
  const saveBlocked =
    save.isPending ||
    publication.isPending ||
    batchActive ||
    requiresComparison;
  const publicationBlocked = saveBlocked || hasUnsavedChanges;

  useEffect(() => {
    activeActor.current = work.actorId;
    return () => {
      activeActor.current = null;
    };
  }, [work.actorId]);

  const incoming = detail.data;
  if (
    incoming !== undefined &&
    incoming.id === chapterId &&
    incoming.workId === workId &&
    work.actorId !== null &&
    work.actorId === detail.actorId &&
    (loadedRevision?.chapterId !== incoming.id ||
      loadedRevision.actorId !== work.actorId ||
      (incoming.version > loadedRevision.version &&
        !hasUnsavedChanges &&
        !save.isPending &&
        !batchActive))
  ) {
    setLoadedRevision({
      chapterId: incoming.id,
      version: incoming.version,
      actorId: work.actorId,
    });
    setNumber(incoming.number);
    setTitle(incoming.title);
    setPages(savedChapterPages(incoming));
    setSavedPages(savedChapterPages(incoming));
    setTextBlocks(readSavedTextBlocks(incoming));
    setSavedTextBlocks(readSavedTextBlocks(incoming));
    setSavedNumber(incoming.number);
    setSavedTitle(incoming.title);
    setNeedsReconcile(false);
  }

  const changePages = (next: EditableChapterPage[]) => {
    editRevision.current += 1;
    setPages(next);
  };

  const changeTextBlocks = (next: EditableTextBlock[]) => {
    editRevision.current += 1;
    setTextBlocks(next);
  };

  const handleSave = async () => {
    if (
      saveBlocked ||
      work.data === undefined ||
      work.denied ||
      detail.denied ||
      work.isError ||
      detail.isError ||
      latestChapterUnavailable ||
      work.actorId === null ||
      activeActor.current !== work.actorId
    )
      return;
    setMessage("");
    setFieldErrors({});
    setNeedsReconcile(false);
    const editing = chapterId !== undefined;
    const chapter = detail.data;
    if (editing && chapter === undefined) return;
    const actorAtSubmit = work.actorId;
    const revisionAtSubmit = editRevision.current;
    try {
      const textWork =
        work.data.type === "novel" || work.data.type === "text-story";
      const saved =
        editing && chapter !== undefined
          ? await save.mutateAsync({
              operation: "update",
              workId,
              chapterId: chapter.id,
              body: textWork
                ? updateTextChapterCommand(chapter, number, title, textBlocks)
                : updateIllustratedChapterCommand(
                    chapter,
                    number,
                    title,
                    pages,
                  ),
            })
          : await save.mutateAsync({
              operation: "create",
              workId,
              body: textWork
                ? createTextChapterCommand(number, title, textBlocks)
                : createIllustratedChapterCommand(number, title, pages),
            });
      if (activeActor.current !== actorAtSubmit) return;
      setSavedPages(savedChapterPages(saved));
      setSavedTextBlocks(readSavedTextBlocks(saved));
      setSavedNumber(saved.number);
      setSavedTitle(saved.title);
      if (editRevision.current === revisionAtSubmit) {
        setNumber(saved.number);
        setTitle(saved.title);
        setPages(savedChapterPages(saved));
        setTextBlocks(readSavedTextBlocks(saved));
      }
      setLoadedRevision({
        chapterId: saved.id,
        version: saved.version,
        actorId: actorAtSubmit,
      });
      showStatus("حُفظت مسودة الفصل على الخادم.", "success");
      if (!editing) {
        router.replace(
          `/admin/works/${workId}/chapters/${saved.id}/edit` as Route,
        );
      }
    } catch (error: unknown) {
      if (activeActor.current !== actorAtSubmit) return;
      if (error instanceof ZodError) {
        const fields = new Set(error.issues.map(({ path }) => path[0]));
        setFieldErrors({
          ...(fields.has("number")
            ? { number: "أدخل رقم فصل صحيحاً أكبر من صفر." }
            : {}),
          ...(fields.has("title")
            ? { title: "أدخل عنواناً صالحاً للفصل." }
            : {}),
          ...(fields.has("textContent")
            ? {
                textContent: "راجع المقاطع والروابط؛ لا يمكن حفظ نص غير مكتمل.",
              }
            : {}),
        });
        showStatus("راجع بيانات الفصل قبل الحفظ.", "error");
        return;
      }
      if (error instanceof SafeAdminContentError) {
        setFieldErrors(chapterFieldErrors(error));
        setNeedsReconcile(
          error.code === "CONTENT_STALE_WRITE" ||
            error.code === "NETWORK_ERROR" ||
            error.code === "SERVICE_UNAVAILABLE" ||
            error.code === "INTERNAL_SERVER_ERROR" ||
            error.code === "HTTP_ERROR",
        );
        showStatus(adminChapterErrorMessage(error), "error");
        return;
      }
      showStatus("تعذر تأكيد حفظ الفصل. بقيت تعديلاتك في النموذج.", "error");
    }
  };

  const reconcileSavedChapter = async () => {
    const actorAtRead = work.actorId;
    let latest;
    try {
      latest = await detail.retryAccess();
    } catch {
      showStatus(
        "تعذر قراءة النسخة المحفوظة. احتفظ بتعديلاتك وأعد المحاولة لاحقًا.",
        "error",
      );
      return;
    }
    if (actorAtRead === null || activeActor.current !== actorAtRead) return;
    setLoadedRevision({
      chapterId: latest.id,
      version: latest.version,
      actorId: actorAtRead,
    });
    setSavedNumber(latest.number);
    setSavedTitle(latest.title);
    setSavedPages(savedChapterPages(latest));
    setSavedTextBlocks(readSavedTextBlocks(latest));
    setNeedsReconcile(false);
    showStatus(
      "حُمّلت النسخة المحفوظة للمقارنة. بقيت تعديلاتك الحالية كما هي.",
      "success",
    );
  };

  const confirmPublication = async () => {
    const chapter = detail.data;
    const targetState = publicationTarget;
    if (
      chapter === undefined ||
      targetState === null ||
      work.denied ||
      detail.denied ||
      work.isError ||
      detail.isError ||
      publicationBlocked
    )
      return;
    setMessage("");
    const actorAtSubmit = work.actorId;
    try {
      const confirmed = await publication.mutateAsync({
        workId,
        chapterId: chapter.id,
        body: { expectedVersion: chapter.version, targetState },
      });
      if (actorAtSubmit === null || activeActor.current !== actorAtSubmit)
        return;
      showStatus(
        confirmed.transition.transitioned
          ? "تم تأكيد تغيير حالة الفصل المحفوظة."
          : "حالة الفصل محفوظة بالفعل.",
        "success",
      );
    } catch (error: unknown) {
      if (actorAtSubmit === null || activeActor.current !== actorAtSubmit)
        return;
      setNeedsReconcile(true);
      showStatus(adminChapterErrorMessage(error), "error");
    } finally {
      if (actorAtSubmit !== null && activeActor.current === actorAtSubmit)
        setPublicationTarget(null);
    }
  };

  if (
    !work.sessionReady ||
    (work.available && work.isPending && !work.denied) ||
    (creating &&
      work.available &&
      !work.denied &&
      latestChapter.actorId !== null &&
      (latestChapter.isPending ||
        (latestChapter.isFetching && !latestChapter.isFetchedAfterMount)) &&
      !latestChapter.denied) ||
    (chapterId !== undefined &&
      detail.actorId !== null &&
      detail.isPending &&
      !detail.denied)
  ) {
    return <p role="status">جارٍ تحميل بيانات الفصل…</p>;
  }
  if (
    !work.available ||
    work.denied ||
    detail.denied ||
    work.isError ||
    detail.isError ||
    latestChapterUnavailable ||
    work.data === undefined ||
    (chapterId !== undefined &&
      (detail.data === undefined ||
        detail.data.id !== chapterId ||
        detail.data.workId !== workId ||
        detail.actorId !== work.actorId))
  ) {
    return (
      <section className={styles["card"]} role="alert">
        <p>تعذر تحميل العمل أو الفصل. تحقق من الصلاحية وأعد المحاولة.</p>
        <Button
          variant="secondary"
          size="md"
          onClick={() => {
            void work.retryAccess().catch((error: unknown) => {
              showStatus(adminChapterErrorMessage(error), "error");
            });
            if (chapterId !== undefined) {
              void detail.retryAccess().catch((error: unknown) => {
                showStatus(adminChapterErrorMessage(error), "error");
              });
            } else if (latestChapterUnavailable) {
              void latestChapter.retryAccess().catch((error: unknown) => {
                showStatus(adminChapterErrorMessage(error), "error");
              });
            }
          }}
        >
          إعادة المحاولة
        </Button>
        {message ? (
          <div
            className={[styles["feedbackBanner"], styles["feedbackBannerError"]]
              .filter(Boolean)
              .join(" ")}
          >
            <span className={styles["bannerContent"]}>
              <AlertCircle
                className={styles["bannerIcon"]}
                aria-hidden="true"
              />
              <p role="status" className={styles["bannerText"]}>
                {message}
              </p>
            </span>
          </div>
        ) : null}
      </section>
    );
  }

  const illustrated =
    work.data.type !== "novel" && work.data.type !== "text-story";
  const chapterState = detail.data?.publicationStatus;
  return (
    <main className={styles["container"]} dir="rtl">
      <div className={styles["header"]}>
        <nav className={styles["breadcrumbs"]} aria-label="مسار التنقل">
          <Link href="/admin/works" className={styles["breadcrumbLink"]}>
            الأعمال
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href={`/admin/works/${workId}/chapters` as Route}
            className={styles["breadcrumbLink"]}
          >
            {work.data.title}
          </Link>
        </nav>
        <div className={styles["headerMain"]}>
          <div className={styles["titleArea"]}>
            <h1 className={styles["title"]}>
              {chapterId === undefined
                ? illustrated
                  ? "إضافة فصل مصور"
                  : "إضافة فصل نصي"
                : illustrated
                  ? "تحرير فصل مصور"
                  : "تحرير فصل نصي"}
            </h1>
            <p className={styles["subtitle"]}>
              {illustrated
                ? "نوع الفصل مستمد من نوع العمل. تُحفظ الصفحات بالترتيب المعروض."
                : "نوع الفصل مستمد من نوع العمل. تُحفظ المقاطع النصية بالترتيب المعروض."}
            </p>
          </div>
          <div className={styles["actionsArea"]}>
            {chapterId !== undefined && chapterState !== undefined ? (
              <>
                {chapterState === "draft" ? (
                  <Button
                    variant="secondary"
                    size="md"
                    disabled={
                      publicationBlocked || !detail.data?.readyForPublication
                    }
                    onClick={() => {
                      setPublicationTarget("published");
                    }}
                  >
                    نشر الفصل
                  </Button>
                ) : chapterState === "published" ? (
                  <Button
                    variant="secondary"
                    size="md"
                    disabled={publicationBlocked}
                    onClick={() => {
                      setPublicationTarget("draft");
                    }}
                  >
                    إلغاء النشر
                  </Button>
                ) : (
                  <Button
                    variant="subtle"
                    size="md"
                    disabled={publicationBlocked}
                    onClick={() => {
                      setPublicationTarget("draft");
                    }}
                  >
                    استعادة الفصل
                  </Button>
                )}
                {chapterState !== "archived" ? (
                  <Button
                    variant="danger"
                    size="md"
                    disabled={publicationBlocked}
                    onClick={() => {
                      setPublicationTarget("archived");
                    }}
                  >
                    أرشفة الفصل
                  </Button>
                ) : null}
              </>
            ) : null}
            <Button
              variant="secondary"
              size="md"
              disabled={Number.isNaN(number)}
              onClick={() => {
                setPreviewOpen(true);
              }}
            >
              <Eye aria-hidden="true" /> معاينة خاصة
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={saveBlocked}
              onClick={() => {
                void handleSave();
              }}
            >
              <Save aria-hidden="true" />{" "}
              {save.isPending ? "جارٍ الحفظ…" : "حفظ المسودة"}
            </Button>
          </div>
        </div>
      </div>

      <div className={styles["layoutGrid"]}>
        <div className={styles["mainColumn"]}>
          <section className={styles["card"]}>
            <div className={styles["cardHeader"]}>
              <h2 className={styles["cardTitle"]}>بيانات الفصل</h2>
            </div>
            <div className={styles["fieldsGrid2"]}>
              <TextInput
                id="chapter-number"
                label="رقم الفصل"
                type="number"
                min={1}
                max={2147483647}
                step={1}
                aria-invalid={fieldErrors.number !== undefined}
                aria-describedby={
                  fieldErrors.number === undefined
                    ? undefined
                    : "chapter-number-error"
                }
                errorId="chapter-number-error"
                {...(fieldErrors.number ? { error: fieldErrors.number } : {})}
                value={Number.isNaN(number) ? "" : number}
                onChange={(event) => {
                  editRevision.current += 1;
                  setNumber(Number(event.target.value));
                }}
              />
              <TextInput
                id="chapter-title"
                label="عنوان الفصل"
                type="text"
                maxLength={200}
                aria-invalid={fieldErrors.title !== undefined}
                aria-describedby={
                  fieldErrors.title === undefined
                    ? undefined
                    : "chapter-title-error"
                }
                errorId="chapter-title-error"
                {...(fieldErrors.title ? { error: fieldErrors.title } : {})}
                value={title}
                onChange={(event) => {
                  editRevision.current += 1;
                  setTitle(event.target.value);
                }}
              />
            </div>
          </section>
          {illustrated ? (
            <IllustratedChapterEditor
              key={editorScope}
              pages={pages}
              batchActive={batchActive}
              onChange={changePages}
              selectionDisabled={
                save.isPending ||
                publication.isPending ||
                publicationTarget !== null
              }
              onBatchActiveChange={changeBatchActivity}
            />
          ) : (
            <TextChapterEditor
              blocks={textBlocks}
              onChange={changeTextBlocks}
            />
          )}
          {fieldErrors.pages ||
          fieldErrors.textContent ||
          serverRevisionChanged ||
          message !== "" ||
          (requiresComparison && chapterId !== undefined) ? (
            <div className={styles["feedbackStack"]}>
              {fieldErrors.pages ? (
                <div className={styles["errorBanner"]} role="alert">
                  <span className={styles["bannerContent"]}>
                    <AlertCircle
                      className={styles["bannerIcon"]}
                      aria-hidden="true"
                    />
                    <p className={styles["bannerText"]}>{fieldErrors.pages}</p>
                  </span>
                </div>
              ) : null}
              {fieldErrors.textContent ? (
                <div className={styles["errorBanner"]} role="alert">
                  <span className={styles["bannerContent"]}>
                    <AlertCircle
                      className={styles["bannerIcon"]}
                      aria-hidden="true"
                    />
                    <p className={styles["bannerText"]}>
                      {fieldErrors.textContent}
                    </p>
                  </span>
                </div>
              ) : null}
              {serverRevisionChanged ||
              message !== "" ||
              (requiresComparison && chapterId !== undefined) ? (
                <div
                  className={[
                    styles["feedbackBanner"],
                    serverRevisionChanged
                      ? styles["feedbackBannerWarning"]
                      : messageTone === "success"
                        ? styles["feedbackBannerSuccess"]
                        : styles["feedbackBannerError"],
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {serverRevisionChanged || message !== "" ? (
                    <span className={styles["bannerContent"]}>
                      {messageTone === "success" && !serverRevisionChanged ? (
                        <CheckCircle2
                          className={styles["bannerIcon"]}
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertCircle
                          className={styles["bannerIcon"]}
                          aria-hidden="true"
                        />
                      )}
                      <p
                        role="status"
                        aria-live="polite"
                        className={styles["bannerText"]}
                      >
                        {serverRevisionChanged
                          ? "تغيّرت النسخة المحفوظة على الخادم. بقيت تعديلاتك؛ حمّل النسخة للمقارنة قبل الحفظ."
                          : message}
                      </p>
                    </span>
                  ) : null}
                  {requiresComparison && chapterId !== undefined ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        void reconcileSavedChapter();
                      }}
                    >
                      تحميل النسخة المحفوظة للمقارنة
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
        <aside className={styles["sidebarColumn"]}>
          <div className={styles["card"]}>
            <h2 className={styles["cardTitle"]}>{work.data.title}</h2>
            <p className={styles["subtitle"]}>
              الحالة: {detail.data?.publicationStatus ?? "draft"}
            </p>
            <p className={styles["subtitle"]}>
              {illustrated
                ? `الصفحات المحفوظة: ${String(savedPages.length)}`
                : `المقاطع المحفوظة: ${String(savedTextBlocks.length)}`}
            </p>
          </div>
        </aside>
      </div>
      <ChapterPreviewModal
        scopeKey={`${workId}:${chapterId ?? "new"}`}
        isOpen={previewOpen}
        onClose={() => {
          setPreviewOpen(false);
        }}
        chapterNumber={number}
        chapterTitle={title}
        pages={pages}
        savedNumber={savedNumber}
        savedTitle={savedTitle}
        savedPages={savedPages}
        textBlocks={textBlocks}
        savedTextBlocks={savedTextBlocks}
        contentType={illustrated ? "illustrated" : "text"}
        hasSavedChapter={chapterId !== undefined}
      />
      <AdminConfirmDialog
        isOpen={publicationTarget !== null}
        busy={publication.isPending}
        title="تأكيد تغيير حالة الفصل"
        description={
          publicationTarget === "published"
            ? "هل تريد نشر النسخة المحفوظة من الفصل؟"
            : publicationTarget === "archived"
              ? "هل تريد أرشفة الفصل؟"
              : chapterState === "published"
                ? "هل أنت متأكد من إلغاء نشر الفصل؟ سيتحول إلى مسودة ولن يتمكن القراء من قراءته."
                : "هل تريد استعادة الفصل من الأرشيف؟"
        }
        confirmLabel="تأكيد"
        onConfirm={() => {
          void confirmPublication();
        }}
        onCancel={() => {
          setPublicationTarget(null);
        }}
      />
    </main>
  );
}
