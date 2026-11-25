"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "@/app/story/[id]/chapter/[chapterId]/page.module.css";

export function ReaderSelect({
  label,
  value,
  options,
  onChange,
}: Readonly<{
  label: string;
  value: string;
  options: readonly Readonly<{ label: string; value: string }>[];
  onChange: (value: string) => void;
}>) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(value);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const selected = options.findIndex((option) => option.value === value);
  const focusOption = (index: number) => {
    const bounded = Math.max(0, Math.min(options.length - 1, index));
    const option = options[bounded];
    if (option === undefined) return;
    setFocused(option.value);
    root.current
      ?.querySelectorAll<HTMLElement>('[role="option"]')
      [bounded]?.focus();
  };
  useEffect(() => {
    if (open)
      root.current
        ?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')
        ?.focus();
  }, [open]);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target))
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => {
      document.removeEventListener("mousedown", close);
    };
  }, []);
  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
    trigger.current?.focus();
  };
  return (
    <div
      className={styles["customSelectWrapper"]}
      ref={root}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        onClick={() => {
          setFocused(value);
          setOpen(!open);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setFocused(value);
            setOpen(true);
          }
        }}
        className={`${styles["selectTrigger"] ?? ""} ${open ? (styles["triggerOpen"] ?? "") : ""}`}
      >
        <span className={styles["triggerText"]}>
          <span className={styles["selectLabel"]}>{label}</span>
          <span className={styles["selectValue"]}>
            {options[selected]?.label ?? value}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          size={14}
          className={styles["triggerArrow"]}
        />
      </button>
      {open ? (
        <ul
          id={id}
          role="listbox"
          aria-label={label}
          className={styles["optionsList"]}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
              trigger.current?.focus();
            }
            if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
              event.preventDefault();
              focusOption(
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? options.length - 1
                    : options.findIndex((option) => option.value === focused) +
                      (event.key === "ArrowDown" ? 1 : -1),
              );
            }
          }}
        >
          {options.map((option) => (
            <li
              key={option.value}
              role="option"
              aria-selected={option.value === value}
              tabIndex={option.value === focused ? 0 : -1}
              onFocus={() => {
                setFocused(option.value);
              }}
              onClick={() => {
                choose(option.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  choose(option.value);
                }
              }}
              className={`${styles["optionItem"] ?? ""} ${option.value === value ? (styles["activeOption"] ?? "") : ""}`}
            >
              <span className={styles["optionLabel"]}>{option.label}</span>
              {option.value === value ? (
                <Check
                  aria-hidden="true"
                  size={14}
                  className={styles["checkIcon"]}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
