"use client";

import { Button } from "@/components/ui/Button/Button";
import { TextAreaInput, TextInput } from "@/components/ui/FormInput/FormInput";
import type { EditableTextBlock } from "../../model/admin-chapter-text";
import styles from "./AdminChapterForm.module.css";

type TextInline = Extract<
  EditableTextBlock,
  { type: "paragraph" }
>["content"][number];

export function TextChapterEditor({
  blocks,
  onChange,
}: Readonly<{
  blocks: readonly EditableTextBlock[];
  onChange: (blocks: EditableTextBlock[]) => void;
}>) {
  const replaceBlock = (index: number, block: EditableTextBlock) => {
    onChange(
      blocks.map((current, position) => (position === index ? block : current)),
    );
  };
  const moveBlock = (index: number, direction: -1 | 1) => {
    const destination = index + direction;
    if (destination < 0 || destination >= blocks.length) return;
    const next = [...blocks];
    const source = next[index];
    const target = next[destination];
    if (source === undefined || target === undefined) return;
    next[index] = target;
    next[destination] = source;
    onChange(next);
  };
  const removeBlock = (index: number) => {
    onChange(blocks.filter((_, position) => position !== index));
  };
  const replaceInline = (
    block: Extract<EditableTextBlock, { type: "paragraph" }>,
    blockIndex: number,
    inlineIndex: number,
    inline: TextInline,
  ) => {
    replaceBlock(blockIndex, {
      ...block,
      content: block.content.map((current, position) =>
        position === inlineIndex ? inline : current,
      ),
    });
  };

  return (
    <section className={styles["card"]} aria-label="محرر النص المنظم">
      <div className={styles["cardHeader"]}>
        <h2 className={styles["cardTitle"]}>محتوى الفصل النصي</h2>
        <span className={styles["subtitle"]}>{blocks.length} / 500 مقطع</span>
      </div>
      <p className={styles["subtitle"]}>
        أضف المقاطع بالترتيب المطلوب. يمكن حفظ مسودة فارغة، وتتحقق الخدمة من
        النص والروابط عند الحفظ.
      </p>
      <div
        className={styles["actionsArea"]}
        role="group"
        aria-label="إضافة مقطع"
      >
        <Button
          variant="secondary"
          size="sm"
          disabled={blocks.length >= 500}
          onClick={() => {
            onChange([
              ...blocks,
              { type: "paragraph", content: [{ text: "" }] },
            ]);
          }}
        >
          فقرة
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={blocks.length >= 500}
          onClick={() => {
            onChange([...blocks, { type: "heading", level: 2, text: "" }]);
          }}
        >
          عنوان H2
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={blocks.length >= 500}
          onClick={() => {
            onChange([...blocks, { type: "heading", level: 3, text: "" }]);
          }}
        >
          عنوان H3
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={blocks.length >= 500}
          onClick={() => {
            onChange([
              ...blocks,
              { type: "list", ordered: false, items: [""] },
            ]);
          }}
        >
          قائمة نقطية
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={blocks.length >= 500}
          onClick={() => {
            onChange([...blocks, { type: "list", ordered: true, items: [""] }]);
          }}
        >
          قائمة مرقمة
        </Button>
      </div>
      {blocks.length === 0 ? (
        <p className={styles["emptyStateText"]}>لا يوجد نص في هذه المسودة.</p>
      ) : null}
      <ol className={styles["textBlockList"]} aria-label="مقاطع الفصل">
        {blocks.map((block, blockIndex) => (
          <li className={styles["textBlockItem"]} key={blockIndex}>
            <div className={styles["actionsArea"]}>
              <strong>المقطع {blockIndex + 1}</strong>
              <Button
                variant="secondary"
                size="iconSm"
                aria-label={`تحريك المقطع ${String(blockIndex + 1)} للأعلى`}
                disabled={blockIndex === 0}
                onClick={() => {
                  moveBlock(blockIndex, -1);
                }}
              >
                ↑
              </Button>
              <Button
                variant="secondary"
                size="iconSm"
                aria-label={`تحريك المقطع ${String(blockIndex + 1)} للأسفل`}
                disabled={blockIndex === blocks.length - 1}
                onClick={() => {
                  moveBlock(blockIndex, 1);
                }}
              >
                ↓
              </Button>
              <Button
                variant="danger"
                size="iconSm"
                aria-label={`حذف المقطع ${String(blockIndex + 1)}`}
                onClick={() => {
                  removeBlock(blockIndex);
                }}
              >
                ×
              </Button>
            </div>
            {block.type === "heading" ? (
              <TextInput
                id={`text-heading-${String(blockIndex)}`}
                label={`عنوان ${block.level === 2 ? "H2" : "H3"}`}
                value={block.text}
                maxLength={4000}
                onChange={(event) => {
                  replaceBlock(blockIndex, {
                    ...block,
                    text: event.target.value,
                  });
                }}
              />
            ) : null}
            {block.type === "paragraph" ? (
              <div className={styles["textBlockList"]}>
                {block.content.map((inline, inlineIndex) => (
                  <div className={styles["textInlineRow"]} key={inlineIndex}>
                    <TextAreaInput
                      id={`text-inline-${String(blockIndex)}-${String(inlineIndex)}`}
                      label={`نص الفقرة ${String(blockIndex + 1)}، جزء ${String(inlineIndex + 1)}`}
                      containerClassName={styles["textInlineGrow"]}
                      value={inline.text}
                      maxLength={4000}
                      onChange={(event) => {
                        replaceInline(block, blockIndex, inlineIndex, {
                          ...inline,
                          text: event.target.value,
                        });
                      }}
                    />
                    <label className={styles["label"]}>
                      <input
                        type="checkbox"
                        checked={inline.bold ?? false}
                        onChange={(event) => {
                          replaceInline(block, blockIndex, inlineIndex, {
                            ...inline,
                            bold: event.target.checked,
                          });
                        }}
                      />{" "}
                      عريض
                    </label>
                    <label className={styles["label"]}>
                      <input
                        type="checkbox"
                        checked={inline.italic ?? false}
                        onChange={(event) => {
                          replaceInline(block, blockIndex, inlineIndex, {
                            ...inline,
                            italic: event.target.checked,
                          });
                        }}
                      />{" "}
                      مائل
                    </label>
                    <TextInput
                      id={`text-link-${String(blockIndex)}-${String(inlineIndex)}`}
                      label="رابط داخلي اختياري"
                      containerClassName={styles["textInlineGrow"]}
                      value={inline.href ?? ""}
                      placeholder="/stories/example"
                      onChange={(event) => {
                        const { href: _previous, ...withoutLink } = inline;
                        replaceInline(
                          block,
                          blockIndex,
                          inlineIndex,
                          event.target.value === ""
                            ? withoutLink
                            : { ...withoutLink, href: event.target.value },
                        );
                      }}
                    />
                    <Button
                      variant="danger"
                      size="icon"
                      aria-label={`حذف جزء ${String(inlineIndex + 1)} من الفقرة ${String(blockIndex + 1)}`}
                      disabled={block.content.length === 1}
                      onClick={() => {
                        replaceBlock(blockIndex, {
                          ...block,
                          content: block.content.filter(
                            (_, position) => position !== inlineIndex,
                          ),
                        });
                      }}
                    >
                      ×
                    </Button>
                  </div>
                ))}
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={block.content.length >= 200}
                  onClick={() => {
                    replaceBlock(blockIndex, {
                      ...block,
                      content: [...block.content, { text: "" }],
                    });
                  }}
                >
                  إضافة جزء نصي
                </Button>
              </div>
            ) : null}
            {block.type === "list" ? (
              <div className={styles["textBlockList"]}>
                {block.items.map((item, itemIndex) => (
                  <div className={styles["textInlineRow"]} key={itemIndex}>
                    <TextInput
                      id={`text-item-${String(blockIndex)}-${String(itemIndex)}`}
                      label={`عنصر ${String(itemIndex + 1)} في القائمة ${String(blockIndex + 1)}`}
                      containerClassName={styles["textInlineGrow"]}
                      value={item}
                      maxLength={4000}
                      onChange={(event) => {
                        replaceBlock(blockIndex, {
                          ...block,
                          items: block.items.map((current, position) =>
                            position === itemIndex
                              ? event.target.value
                              : current,
                          ),
                        });
                      }}
                    />
                    <Button
                      variant="danger"
                      size="icon"
                      aria-label={`حذف عنصر ${String(itemIndex + 1)} من القائمة ${String(blockIndex + 1)}`}
                      disabled={block.items.length === 1}
                      onClick={() => {
                        replaceBlock(blockIndex, {
                          ...block,
                          items: block.items.filter(
                            (_, position) => position !== itemIndex,
                          ),
                        });
                      }}
                    >
                      ×
                    </Button>
                  </div>
                ))}
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={block.items.length >= 200}
                  onClick={() => {
                    replaceBlock(blockIndex, {
                      ...block,
                      items: [...block.items, ""],
                    });
                  }}
                >
                  إضافة عنصر
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
