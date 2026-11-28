"use client";

import { useState, type SyntheticEvent } from "react";
import type { z } from "zod";

import { contactSubmissionInputSchema } from "@fury/contracts";
import { supportApi } from "../../api/support.api";
import { useSupportSubmission } from "../../hooks/use-support-submission";
import { useAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import { FeatureState } from "@/components/ui/FeatureState/FeatureState";
import { useSession } from "@/features/auth/hooks/auth.hooks";
import {
  SupportField,
  SupportSuccess,
  supportFormStyles as styles,
} from "@/features/support/components/SupportForm/SupportForm";

type ContactValues = Readonly<{
  name: string;
  email: string;
  subject: string;
  message: string;
}>;

type ContactField = keyof ContactValues;
type ContactErrors = Partial<Record<ContactField, string | undefined>>;

const EMPTY_VALUES: ContactValues = {
  name: "",
  email: "",
  subject: "",
  message: "",
};

const submissionFields = contactSubmissionInputSchema.omit({ attemptId: true });

const validateContact = (values: ContactValues): ContactErrors => {
  const errors: ContactErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const subject = values.subject.trim();
  const message = values.message.trim();

  if (name.length < 2) errors.name = "اكتب اسمًا من حرفين على الأقل.";
  else if (name.length > 100) errors.name = "يجب ألا يتجاوز الاسم 100 حرف.";

  if (
    !submissionFields.shape.email.safeParse(email).success &&
    email.length <= 320
  )
    errors.email = "أدخل بريدًا إلكترونيًا صالحًا.";
  else if (email.length > 320)
    errors.email = "يجب ألا يتجاوز البريد الإلكتروني 320 حرفًا.";

  if (subject.length < 3)
    errors.subject = "اكتب موضوعًا واضحًا من 3 أحرف على الأقل.";
  else if (subject.length > 160)
    errors.subject = "يجب ألا يتجاوز الموضوع 160 حرفًا.";

  if (message.length < 20)
    errors.message = "اكتب رسالة من 20 حرفًا على الأقل لتوضيح طلبك.";
  else if (message.length > 3000)
    errors.message = "يجب ألا تتجاوز الرسالة 3000 حرف.";

  return errors;
};

const describedBy = (id: string, error: string | undefined): string =>
  error === undefined ? `${id}-hint` : `${id}-hint ${id}-error`;

export function ContactForm(
  props: Readonly<{ viewState?: "loading" | "ready" | "error" }>,
) {
  const generation = useAuthGeneration();
  return <ContactFormView key={generation.id} {...props} />;
}

function ContactFormView({
  viewState = "ready",
}: Readonly<{ viewState?: "loading" | "ready" | "error" }>) {
  const user = useSession().data?.user ?? null;
  const [values, setValues] = useState<ContactValues>(() => ({
    ...EMPTY_VALUES,
    name: user?.fullName ?? "",
    email: user?.email ?? "",
  }));
  const [errors, setErrors] = useState<ContactErrors>({});
  const [state, setState] = useState(viewState);
  const submission = useSupportSubmission<z.output<typeof submissionFields>>(
    (input) => supportApi.contact(input),
  );
  const locked = submission.pending || submission.uncertain;

  const updateContactField = (
    field: ContactField,
    fieldValue: string,
  ): void => {
    setValues((current) => ({ ...current, [field]: fieldValue }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validateField = (field: ContactField): void => {
    const nextError = validateContact(values)[field];
    setErrors((current) => ({ ...current, [field]: nextError }));
  };

  const submit = (
    event: SyntheticEvent<HTMLFormElement, SubmitEvent>,
  ): void => {
    event.preventDefault();
    const nextErrors = validateContact(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const parsed = submissionFields.safeParse(values);
    if (!parsed.success) {
      const fieldErrors: Partial<Record<keyof ContactValues, string>> = {};
      for (const { path } of parsed.error.issues) {
        const field = path[0];
        if (
          typeof field === "string" &&
          Object.hasOwn(submissionFields.shape, field)
        )
          fieldErrors[field as keyof ContactValues] =
            "راجع قيمة هذا الحقل قبل الإرسال.";
      }
      setErrors(fieldErrors);
      return;
    }
    void submission.submit(parsed.data);
  };

  if (state === "loading") {
    return (
      <FeatureState
        kind="loading"
        title="جارٍ تجهيز نموذج التواصل"
        message="نجهز نموذج التواصل."
      />
    );
  }

  if (state === "error") {
    return (
      <FeatureState
        kind="error"
        title="تعذّر تجهيز النموذج"
        message="أعد المحاولة لعرض نموذج التواصل."
        actionLabel="إعادة المحاولة"
        onRetry={() => {
          setState("ready");
        }}
      />
    );
  }

  if (submission.accepted) {
    return (
      <SupportSuccess
        title="تم استلام رسالتك"
        message="وصلت رسالتك إلى صندوق رسائل التواصل."
        actionLabel="كتابة رسالة أخرى"
        onReset={() => {
          setValues(EMPTY_VALUES);
          setErrors({});
          submission.reset();
        }}
      />
    );
  }

  return (
    <form className={styles["form"]} noValidate onSubmit={submit}>
      <div className={styles["formGrid"]}>
        <SupportField
          id="contact-name"
          label="الاسم"
          hint="الاسم الذي تفضّل أن نخاطبك به."
          error={errors.name}
        >
          <input
            id="contact-name"
            name="name"
            autoComplete="name"
            maxLength={100}
            disabled={locked}
            value={values.name}
            aria-invalid={errors.name === undefined ? undefined : true}
            aria-describedby={describedBy("contact-name", errors.name)}
            onChange={(event) => {
              updateContactField("name", event.target.value);
            }}
            onBlur={() => {
              validateField("name");
            }}
          />
        </SupportField>
        <SupportField
          id="contact-email"
          label="البريد الإلكتروني"
          hint="اكتب البريد الذي تفضّل استخدامه للمتابعة."
          error={errors.email}
        >
          <input
            id="contact-email"
            name="email"
            type="email"
            dir="ltr"
            autoComplete="email"
            maxLength={320}
            disabled={locked}
            value={values.email}
            aria-invalid={errors.email === undefined ? undefined : true}
            aria-describedby={describedBy("contact-email", errors.email)}
            onChange={(event) => {
              updateContactField("email", event.target.value);
            }}
            onBlur={() => {
              validateField("email");
            }}
          />
        </SupportField>
        <div className={styles["fieldWide"]}>
          <SupportField
            id="contact-subject"
            label="الموضوع"
            hint="اكتب عنوانًا مختصرًا يصف سبب التواصل."
            error={errors.subject}
          >
            <input
              id="contact-subject"
              name="subject"
              maxLength={160}
              disabled={locked}
              value={values.subject}
              aria-invalid={errors.subject === undefined ? undefined : true}
              aria-describedby={describedBy("contact-subject", errors.subject)}
              onChange={(event) => {
                updateContactField("subject", event.target.value);
              }}
              onBlur={() => {
                validateField("subject");
              }}
            />
          </SupportField>
        </div>
        <div className={styles["fieldWide"]}>
          <SupportField
            id="contact-message"
            label="الرسالة"
            hint="من 20 إلى 3000 حرف."
            error={errors.message}
            count={`${values.message.length.toLocaleString("ar-EG")} / ٣٬٠٠٠`}
          >
            <textarea
              id="contact-message"
              name="message"
              maxLength={3000}
              disabled={locked}
              value={values.message}
              aria-invalid={errors.message === undefined ? undefined : true}
              aria-describedby={describedBy("contact-message", errors.message)}
              onChange={(event) => {
                updateContactField("message", event.target.value);
              }}
              onBlur={() => {
                validateField("message");
              }}
            />
          </SupportField>
        </div>
      </div>
      <div className={styles["formActions"]}>
        {submission.uncertain ? (
          <p role="alert">
            لم يصل تأكيد الاستلام. أعد الإرسال للتحقق من المحاولة نفسها.
          </p>
        ) : submission.failure ? (
          <p role="alert">
            تعذر إرسال الطلب. راجع الحقول والاتصال ثم أعد المحاولة.
          </p>
        ) : null}
        <button className="button" type="submit" disabled={submission.pending}>
          إرسال الطلب
        </button>
      </div>
    </form>
  );
}
