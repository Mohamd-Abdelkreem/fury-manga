import { useState } from "react";
import { useFormContext } from "react-hook-form";

import type { AdminCategory } from "@fury/contracts";

import { Button } from "@/components/ui/Button/Button";
import { TextAreaInput, TextInput } from "@/components/ui/FormInput/FormInput";
import { SearchBar } from "@/components/ui/SearchBar/SearchBar";
import { SelectMenu } from "@/components/ui/SelectMenu/SelectMenu";
import { useAdminCategoryPicker } from "../../hooks/admin-content.hooks";
import { adminContentErrorMessage } from "../../model/admin-content.errors";
import type { FormValues } from "../../model/admin-work-form";
import styles from "./AdminWorkForm.module.css";

type Props = Readonly<{
  isEdit: boolean;
  retainedCategories: readonly AdminCategory[];
}>;

export function AdminWorkBasicFields({ isEdit, retainedCategories }: Props) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<FormValues>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [chosenCategories, setChosenCategories] = useState<
    ReadonlyMap<string, AdminCategory>
  >(() => new Map());
  const picker = useAdminCategoryPicker(page, search);
  const values = watch();
  const selected = new Set(values.categoryIds);
  const categoriesById = new Map<string, AdminCategory>();
  for (const category of chosenCategories.values()) {
    if (selected.has(category.id)) categoriesById.set(category.id, category);
  }
  for (const category of retainedCategories) {
    if (selected.has(category.id)) categoriesById.set(category.id, category);
  }
  for (const category of picker.data?.items ?? []) {
    categoriesById.set(category.id, category);
  }
  const pickerCategories = [...categoriesById.values()].toSorted(
    (left, right) => left.displayPosition - right.displayPosition,
  );
  const toggleCategory = (categoryId: string, checked: boolean) => {
    const next = new Set(values.categoryIds);
    if (checked) next.add(categoryId);
    else next.delete(categoryId);
    setChosenCategories((current) => {
      const updated = new Map(current);
      if (checked) {
        const category = categoriesById.get(categoryId);
        if (category !== undefined) updated.set(categoryId, category);
      } else updated.delete(categoryId);
      return updated;
    });
    setValue("categoryIds", [...next], {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  };

  return (
    <section className={styles["formCard"]}>
      <div className={styles["sectionHeader"]}>
        <h2 className={styles["sectionTitle"]}>بيانات المسودة</h2>
      </div>

      <div className={styles["fieldsGrid2"]}>
        <TextInput
          id="work-title"
          label="عنوان العمل"
          requiredMark
          autoComplete="off"
          {...register("title")}
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? "work-title-error" : undefined}
          errorId="work-title-error"
          {...(errors.title?.message !== undefined
            ? { error: errors.title.message }
            : {})}
        />

        <TextInput
          id="work-alt-title"
          label="العنوان البديل"
          {...register("alternativeTitle")}
          aria-invalid={errors.alternativeTitle ? true : undefined}
          aria-describedby={
            errors.alternativeTitle ? "work-alt-title-error" : undefined
          }
          errorId="work-alt-title-error"
          {...(errors.alternativeTitle?.message !== undefined
            ? { error: errors.alternativeTitle.message }
            : {})}
        />
      </div>

      {isEdit ? <input type="hidden" {...register("slug")} /> : null}
      {isEdit ? <input type="hidden" {...register("type")} /> : null}

      <div className={styles["fieldsGrid3"]}>
        <TextInput
          id="work-slug"
          label="الرابط المختصر"
          autoComplete="off"
          dir="ltr"
          disabled={isEdit}
          {...(isEdit ? {} : register("slug"))}
          value={isEdit ? values.slug : undefined}
          aria-invalid={errors.slug ? true : undefined}
          aria-describedby={errors.slug ? "work-slug-error" : undefined}
          errorId="work-slug-error"
          {...(errors.slug?.message !== undefined
            ? { error: errors.slug.message }
            : {})}
        />

        <SelectMenu
          id="work-type"
          label="نوع العمل"
          disabled={isEdit}
          {...(isEdit ? {} : register("type"))}
          value={values.type}
        >
          <option value="manga">مانغا</option>
          <option value="manhwa">مانهوا</option>
          <option value="manhua">مانهوا صينية</option>
          <option value="comics">كوميكس</option>
          <option value="novel">رواية</option>
          <option value="text-story">قصة نصية</option>
        </SelectMenu>

        <SelectMenu
          id="work-story-status"
          label="حالة القصة"
          {...register("storyStatus")}
        >
          <option value="ongoing">مستمرة</option>
          <option value="completed">مكتملة</option>
          <option value="hiatus">متوقفة مؤقتًا</option>
          <option value="cancelled">ملغاة</option>
        </SelectMenu>
      </div>

      <div className={styles["fieldsGrid2"]}>
        <TextInput
          id="work-author"
          label="المؤلف"
          {...register("author")}
          aria-invalid={errors.author ? true : undefined}
          {...(errors.author?.message !== undefined
            ? { error: errors.author.message }
            : {})}
        />
        <TextInput
          id="work-artist"
          label="الرسام"
          {...register("artist")}
          aria-invalid={errors.artist ? true : undefined}
          {...(errors.artist?.message !== undefined
            ? { error: errors.artist.message }
            : {})}
        />
      </div>

      <TextAreaInput
        id="work-synopsis"
        label="نبذة العمل"
        {...register("synopsis")}
        aria-invalid={errors.synopsis ? true : undefined}
        aria-describedby={errors.synopsis ? "work-synopsis-error" : undefined}
        errorId="work-synopsis-error"
        {...(errors.synopsis?.message !== undefined
          ? { error: errors.synopsis.message }
          : {})}
        hint="يمكن حفظ المسودة دون نبذة مكتملة."
      />

      <fieldset className={styles["fieldsetSection"]}>
        <legend className={styles["fieldsetLegend"]}>التصنيفات المحفوظة</legend>
        <div className={styles["fieldsetBody"]}>
          <SearchBar
            id="work-category-search"
            type="text"
            label="ابحث عن تصنيف مفعّل"
            value={search}
            maxLength={100}
            onChange={(event) => {
              setSearch(event.currentTarget.value);
              setPage(1);
            }}
          />
          {picker.isPending ? (
            <p className={styles["categoryStatus"]} role="status">
              جارٍ تحميل التصنيفات المفعّلة…
            </p>
          ) : null}
          {picker.isError ? (
            <div className={styles["categoryAlert"]} role="alert">
              <p>{adminContentErrorMessage(picker.error)}</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void picker.refetch();
                }}
              >
                إعادة محاولة تحميل التصنيفات
              </Button>
            </div>
          ) : null}
          {picker.denied ? (
            <div className={styles["categoryAlert"]} role="alert">
              <p>انتهت صلاحية الوصول إلى التصنيفات. سجّل الدخول مجددًا.</p>
            </div>
          ) : null}
          {!picker.available ? (
            <p className={styles["categoryStatus"]} role="status">
              يلزم حساب مدير نشط وموثق لاختيار التصنيفات.
            </p>
          ) : null}
          {pickerCategories.length === 0 &&
          !picker.isPending &&
          !picker.isError ? (
            <p className={styles["hint"]}>لا توجد تصنيفات محفوظة للاختيار.</p>
          ) : null}
          <div className={styles["genresWrapper"]}>
            {pickerCategories.map((category) => {
              const checked = selected.has(category.id);
              const label = category.enabled
                ? category.displayName
                : `${category.displayName} (معطل)`;
              return (
                <label key={category.id} className={styles["genreChip"]}>
                  <input
                    type="checkbox"
                    aria-label={label}
                    checked={checked}
                    disabled={!checked && values.categoryIds.length >= 100}
                    onChange={(event) => {
                      toggleCategory(category.id, event.currentTarget.checked);
                    }}
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
          {picker.data !== undefined &&
          picker.data.pagination.totalPages > 1 ? (
            <div className={styles["actionButtonsGroup"]}>
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  setPage(page - 1);
                }}
              >
                التصنيفات السابقة
              </Button>
              <span className={styles["categoryPaginationMeta"]} role="status">
                صفحة {page} من {picker.data.pagination.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={!picker.data.pagination.hasNextPage}
                onClick={() => {
                  setPage(page + 1);
                }}
              >
                التصنيفات التالية
              </Button>
            </div>
          ) : null}
          {errors.categoryIds?.message ? (
            <p className={styles["errorMessage"]} role="alert">
              {errors.categoryIds.message}
            </p>
          ) : null}
          {pickerCategories.some(
            (category) => !category.enabled && selected.has(category.id),
          ) ? (
            <p className={styles["hint"]}>
              التصنيفات المعطلة المرتبطة مسبقًا محفوظة؛ يمكن إزالتها ولا يمكن
              إسنادها من جديد.
            </p>
          ) : null}
        </div>
      </fieldset>

      <TextInput
        id="work-tags"
        label="الوسوم (افصل بينها بفاصلة)"
        {...register("tagsText")}
        aria-invalid={errors.tagsText ? true : undefined}
        aria-describedby={errors.tagsText ? "work-tags-error" : undefined}
        errorId="work-tags-error"
        {...(errors.tagsText?.message !== undefined
          ? { error: errors.tagsText.message }
          : {})}
      />

      <fieldset className={styles["fieldsetSection"]}>
        <legend className={styles["fieldsetLegend"]}>تفضيل العرض المميز</legend>
        <div className={styles["fieldsetBody"]}>
          <label className={styles["featuredToggle"]}>
            <input
              type="checkbox"
              {...register("featuredHome")}
              checked={values.featuredHome}
              onChange={(event) => {
                setValue("featuredHome", event.currentTarget.checked, {
                  shouldDirty: true,
                  shouldTouch: true,
                });
              }}
            />
            <span>إضافة إلى العرض المميز في الرئيسية</span>
          </label>
          {values.featuredHome ? (
            <div className={styles["featuredOrderField"]}>
              <TextInput
                id="work-featured-order"
                label="موضع العرض المميز"
                placeholder="تلقائي عند اختيار عمل جديد"
                inputMode="numeric"
                {...register("featuredOrderText")}
                aria-invalid={errors.featuredOrderText ? true : undefined}
                {...(errors.featuredOrderText?.message !== undefined
                  ? { error: errors.featuredOrderText.message }
                  : {})}
              />
            </div>
          ) : errors.featuredOrderText?.message ? (
            <p className={styles["errorMessage"]} role="alert">
              {errors.featuredOrderText.message}
            </p>
          ) : null}
        </div>
      </fieldset>
    </section>
  );
}
