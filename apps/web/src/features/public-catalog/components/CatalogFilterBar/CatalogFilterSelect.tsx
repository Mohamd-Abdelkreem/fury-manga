import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import styles from "./CatalogFilterBar.module.css";

export type CatalogFilterOption = Readonly<{
  value: string;
  label: string;
}>;

type CatalogFilterSelectProps = Readonly<
  {
    id: string;
    label: string;
  } & (
    | {
        name: string;
        defaultValue: string;
        options: readonly CatalogFilterOption[];
        children?: never;
      }
    | {
        name?: never;
        defaultValue?: never;
        options?: never;
        children: ReactNode;
      }
  )
>;

/** Shared inline-labeled dropdown control used across public catalog filter bars. */
export function CatalogFilterSelect(props: CatalogFilterSelectProps) {
  return (
    <div className={styles["dropdownWrapper"]}>
      <div className={styles["dropdownControl"]}>
        <label htmlFor={props.id}>{props.label}</label>
        {props.options !== undefined ? (
          <select
            id={props.id}
            name={props.name}
            defaultValue={props.defaultValue}
          >
            {props.options.map((option) => (
              <option value={option.value} key={option.value || "all"}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          props.children
        )}
        <ChevronDown aria-hidden="true" />
      </div>
    </div>
  );
}
