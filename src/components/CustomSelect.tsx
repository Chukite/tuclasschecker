"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import styles from "./Planner.module.css";

interface CustomSelectOption<T> {
  value: T;
  label: string;
}

interface CustomSelectProps<T> {
  id?: string;
  "aria-label"?: string;
  value: T;
  onChange: (value: T) => void;
  options: CustomSelectOption<T>[];
  disabled?: boolean;
  triggerClassName?: string;
  popupClassName?: string;
}

export default function CustomSelect<T extends string | number>({
  id,
  "aria-label": ariaLabel,
  value,
  onChange,
  options,
  disabled = false,
  triggerClassName = "",
  popupClassName = "",
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);

  return (
    <div ref={containerRef} className={styles.customSelectContainer}>
      <select
        id={id}
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => {
          const raw = e.target.value;
          const val = /^\d+$/.test(raw) ? Number(raw) : raw;
          onChange(val as T);
        }}
        disabled={disabled}
        className={styles.visuallyHiddenSelect}
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: "0",
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          border: "0",
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`${styles.customSelectTrigger} ${triggerClassName}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span>{selectedOption ? selectedOption.label : ""}</span>
        <ChevronDown size={14} className={styles.customSelectChevron} style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s ease" }} />
      </button>
      {isOpen && !disabled && (
        <div className={`${styles.customSelectPopup} ${popupClassName}`} role="listbox">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              className={`${styles.customSelectOption} ${option.value === value ? styles.customSelectOptionActive : ""}`}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
