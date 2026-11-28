import { Button } from "@/components/ui/Button/Button";
import { TextAreaInput } from "@/components/ui/FormInput/FormInput";
import type { useAccountNoteAction } from "../../hooks/use-admin-user-actions";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";
import styles from "./AdminUserDetail.module.css";

export function AdminUserNoteForm({
  note,
  onSaved,
}: {
  note: ReturnType<typeof useAccountNoteAction>;
  onSaved: () => void;
}) {
  async function save() {
    if (await note.save()) onSaved();
  }

  return (
    <form
      className={styles["noteForm"]}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      aria-busy={note.pending}
    >
      <TextAreaInput
        label="ملاحظة إدارية خاصة"
        required
        rows={3}
        maxLength={1000}
        value={note.content}
        readOnly={note.pending}
        onChange={(event) => {
          note.edit(event.currentTarget.value);
        }}
      />
      <Button
        type="submit"
        variant="primary"
        size="sm"
        disabled={!note.canSave}
      >
        {note.pending ? "جارٍ الحفظ…" : "حفظ الملاحظة"}
      </Button>
      {note.feedback === "saved" ? (
        <AdminNoticeBanner
          title="تم حفظ الملاحظة"
          description="الملاحظة متاحة لمسؤولي الإدارة في سجل الحساب."
          variant="success"
        />
      ) : note.feedback === "failed" ? (
        <AdminNoticeBanner
          title="تعذر تأكيد حفظ الملاحظة"
          description="النص ما زال في الحقل. أعد محاولة الحفظ."
        />
      ) : null}
    </form>
  );
}
