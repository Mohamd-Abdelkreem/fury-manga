"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { Button } from "@/components/ui/Button/Button";
import { TextAreaInput, TextInput } from "@/components/ui/FormInput/FormInput";
import type { EditableTextBlock } from "../../model/admin-chapter-text";
import styles from "./AdminChapterForm.module.css";

type TextInline = Extract<
  EditableTextBlock,
  { type: "paragraph" }
>["content"][number];

const headingLabels = { 2: "عنوان رئيسي", 3: "عنوان فرعي" } as const;

const blockLabel = (block: EditableTextBlock): string => {
  switch (block.type) {
    case "paragraph":
      return "فقرة";
    case "heading":
      return headingLabels[block.level];
    case "list":
      return block.ordered ? "قائمة بالأرقام" : "قائمة بالنقاط";
  }
};

export function TextChapterEditor({
  blocks,
  onChange,
}: Readonly<{
  blocks: readonly EditableTextBlock[];
  onChange: (blocks: EditableTextBlock[]) => void;
}>) {
  const instructionsId = useId();
  const blockList = useRef<HTMLOListElement>(null);
  const addedBlockIndex = useRef<number | null>(null);
  useLayoutEffect(() => {
    const index = addedBlockIndex.current;
    if (index === null) return;
    addedBlockIndex.current = null;
    blockList.current?.children
      .item(index)
      ?.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea")
      ?.focus();
  }, [blocks.length]);

  const addBlock = (block: EditableTextBlock) => {
    addedBlockIndex.current = blocks.length;
    onChange([...blocks, block]);
  };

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
        <span className={styles["subtitle"]}>{blocks.length} من 500 مقطع</span>
      </div>
      <p id={instructionsId} className={styles["subtitle"]}>
        ابدأ بفقرة لكتابة نص الفصل. استخدم عنوانًا رئيسيًا لتقسيم الفصل،
        وعنوانًا فرعيًا لتنظيم النص داخل كل قسم. لتغيير الترتيب، استخدم السهمين
        بجانب كل مقطع.
      </p>
      <div
        className={styles["actionsArea"]}
        role="group"
        aria-label="إضافة مقطع"
        aria-describedby={instructionsId}
      >
        <Button
          variant="secondary"
          size="sm"
          disabled={blocks.length >= 500}
          onClick={() => {
            addBlock({ type: "paragraph", content: [{ text: "" }] });
          }}
        >
          إضافة فقرة
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={blocks.length >= 500}
          onClick={() => {
            addBlock({ type: "heading", level: 2, text: "" });
          }}
        >
          إضافة {headingLabels[2]}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={blocks.length >= 500}
          onClick={() => {
            addBlock({ type: "heading", level: 3, text: "" });
          }}
        >
          إضافة {headingLabels[3]}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={blocks.length >= 500}
          onClick={() => {
            addBlock({ type: "list", ordered: false, items: [""] });
          }}
        >
          إضافة قائمة بالنقاط
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={blocks.length >= 500}
          onClick={() => {
            addBlock({ type: "list", ordered: true, items: [""] });
          }}
        >
          إضافة قائمة بالأرقام
        </Button>
      </div>
      {blocks.length === 0 ? (
        <p className={styles["emptyStateText"]}>
          يمكنك حفظ المسودة فارغة وإكمالها لاحقًا.
        </p>
      ) : null}
      <ol
        ref={blockList}
        className={styles["textBlockList"]}
        aria-label="مقاطع الفصل"
      >
        {blocks.map((block, blockIndex) => (
          <li className={styles["textBlockItem"]} key={blockIndex}>
            <div className={styles["textBlockHeader"]}>
              <strong className={styles["textBlockTitle"]}>
                {blockLabel(block)} {blockIndex + 1}
              </strong>
              <div className={styles["textBlockActions"]}>
                <Button
                  variant="secondary"
                  size="iconSm"
                  aria-label={`تحريك المقطع ${String(blockIndex + 1)} للأعلى`}
                  title="نقل المقطع لأعلى"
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
                  title="نقل المقطع لأسفل"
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
                  title="حذف المقطع"
                  onClick={() => {
                    removeBlock(blockIndex);
                  }}
                >
                  ×
                </Button>
              </div>
            </div>
            {block.type === "heading" ? (
              <TextInput
                id={`text-heading-${String(blockIndex)}`}
                label={headingLabels[block.level]}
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
                  <div className={styles["textInlineCard"]} key={inlineIndex}>
                    <TextAreaInput
                      id={`text-inline-${String(blockIndex)}-${String(inlineIndex)}`}
                      label={`نص الفقرة ${String(blockIndex + 1)}، جزء ${String(inlineIndex + 1)}`}
                      textareaClassName={styles["textInlineTextarea"]}
                      value={inline.text}
                      maxLength={4000}
                      onChange={(event) => {
                        replaceInline(block, blockIndex, inlineIndex, {
                          ...inline,
                          text: event.target.value,
                        });
                      }}
                    />
                    <div className={styles["textInlineControls"]}>
                      <div className={styles["inlineToggleGroup"]}>
                        <label className={styles["checkboxChip"]}>
                          <input
                            type="checkbox"
                            className={styles["checkboxInput"]}
                            checked={inline.bold ?? false}
                            onChange={(event) => {
                              replaceInline(block, blockIndex, inlineIndex, {
                                ...inline,
                                bold: event.target.checked,
                              });
                            }}
                          />
                          <span>عريض</span>
                        </label>
                        <label className={styles["checkboxChip"]}>
                          <input
                            type="checkbox"
                            className={styles["checkboxInput"]}
                            checked={inline.italic ?? false}
                            onChange={(event) => {
                              replaceInline(block, blockIndex, inlineIndex, {
                                ...inline,
                                italic: event.target.checked,
                              });
                            }}
                          />
                          <span>مائل</span>
                        </label>
                      </div>
                      <TextInput
                        id={`text-link-${String(blockIndex)}-${String(inlineIndex)}`}
                        label="رابط داخلي اختياري"
                        size="sm"
                        dir="ltr"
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
                        size="iconSm"
                        className={styles["inlineRemoveBtn"]}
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
                  </div>
                ))}
                <Button
                  variant="secondary"
                  size="sm"
                  className={styles["inlineAddBtn"]}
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
                  <div className={styles["textInlineControls"]} key={itemIndex}>
                    <TextInput
                      id={`text-item-${String(blockIndex)}-${String(itemIndex)}`}
                      label={`عنصر ${String(itemIndex + 1)} في القائمة ${String(blockIndex + 1)}`}
                      size="sm"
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
                      size="iconSm"
                      className={styles["inlineRemoveBtn"]}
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
                  className={styles["inlineAddBtn"]}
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
