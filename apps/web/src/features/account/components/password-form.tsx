"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  changePasswordBodySchema,
  PASSWORD_MIN_LENGTH,
  type ChangePasswordBody,
} from "@fury/contracts";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/Button/Button";
import { TextInput } from "@/components/ui/FormInput/FormInput";
import { useChangePassword } from "@/features/auth/hooks/auth.hooks";
import { localizeAuthMessage } from "@/features/auth/utils/auth-messages";
import { applyApiFormError } from "@/shared/forms/form";

type PasswordInput = z.input<typeof changePasswordBodySchema>;

export function PasswordForm() {
  const changePassword = useChangePassword();
  const [message, setMessage] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    getValues,
    register,
    setError,
  } = useForm<PasswordInput, unknown, ChangePasswordBody>({
    resolver: zodResolver(changePasswordBodySchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      passwordConfirmation: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    try {
      await changePassword.mutateAsync(values);
    } catch (error) {
      setMessage(applyApiFormError(error, { getValues, setError }));
    }
  });

  const currentPasswordError = localizeAuthMessage(
    errors.currentPassword?.message,
  );
  const newPasswordError = localizeAuthMessage(errors.newPassword?.message);
  const confirmPasswordError = localizeAuthMessage(
    errors.passwordConfirmation?.message,
  );

  return (
    <form
      className="settings-form"
      onSubmit={(event) => {
        void onSubmit(event);
      }}
      noValidate
    >
      <div className="settings-form__heading">
        <div>
          <p className="eyebrow">كلمة المرور</p>
          <h3>تغيير كلمة المرور</h3>
        </div>
        <p>يؤدي التغيير الناجح إلى إنهاء كل الجلسات النشطة.</p>
      </div>
      <div className="settings-form__fields">
        <TextInput
          id="currentPassword"
          label="كلمة المرور الحالية"
          type="password"
          autoComplete="current-password"
          aria-invalid={currentPasswordError !== undefined ? true : undefined}
          {...(currentPasswordError !== undefined
            ? { error: currentPasswordError }
            : {})}
          {...register("currentPassword")}
        />
        <TextInput
          id="newPassword"
          label="كلمة المرور الجديدة"
          type="password"
          autoComplete="new-password"
          hint={`يجب ألا تقل عن ${String(PASSWORD_MIN_LENGTH)} أحرف.`}
          aria-invalid={newPasswordError !== undefined ? true : undefined}
          {...(newPasswordError !== undefined
            ? { error: newPasswordError }
            : {})}
          {...register("newPassword")}
        />
        <TextInput
          id="passwordConfirmation"
          label="تأكيد كلمة المرور الجديدة"
          type="password"
          autoComplete="new-password"
          aria-invalid={confirmPasswordError !== undefined ? true : undefined}
          {...(confirmPasswordError !== undefined
            ? { error: confirmPasswordError }
            : {})}
          {...register("passwordConfirmation")}
        />
      </div>
      {message === null ? null : (
        <p className="form-notice form-notice--error" role="alert">
          {localizeAuthMessage(message)}
        </p>
      )}
      <Button
        variant="primary"
        size="md"
        fullWidth
        type="submit"
        disabled={isSubmitting}
      >
        {isSubmitting ? "جارٍ تغيير كلمة المرور…" : "تغيير كلمة المرور"}
      </Button>
    </form>
  );
}
