"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import styles from "./Planner.module.css";

const POPUP_MAX_HEIGHT = 250;
const POPUP_GAP = 5;
const VIEWPORT_MARGIN = 8;
const POPUP_MIN_HEIGHT = 90;

interface CustomSelectOption<T> {
  value: T;
  label: string;
}

type PopupPlacement = {
  left: number;
  width: number;
  maxHeight: number;
} & ({ top: number; bottom?: never } | { bottom: number; top?: never });

interface CustomSelectProps<T> {
  id?: string;
  "aria-label"?: string;
  value: T;
  onChange: (value: T) => void;
  options: CustomSelectOption<T>[];
  disabled?: boolean;
  triggerClassName?: string;
  popupClassName?: string;
  /**
   * "inline" positions the list against the trigger, which is right whenever
   * the surrounding page can scroll to reveal it. "viewport" pins it to the
   * screen instead: inside a scrollable box like the account dialog an inline
   * list adds to that box's scroll height, so the dialog grows a scrollbar and
   * clips the list. Pinning keeps the list out of the box's overflow so the
   * list scrolls on its own. It does not follow an ancestor that scrolls away,
   * so only reach for it inside a modal.
   */
  popupLayer?: "inline" | "viewport";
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
  popupLayer = "inline",
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<PopupPlacement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Dropping the stale placement on the way out keeps the next open from
  // painting a frame at the last position before the effect re-measures.
  const close = useCallback(() => {
    setIsOpen(false);
    setPlacement(null);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      // The pinned list lives outside the container, so it has to be checked
      // separately or picking an option would read as a click-away and close
      // the list before the option's own click lands.
      if (containerRef.current?.contains(target) || popupRef.current?.contains(target)) return;
      close();
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen, close]);

  useEffect(() => {
    if (!isOpen || popupLayer !== "viewport") return;

    const reposition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - POPUP_GAP - VIEWPORT_MARGIN;
      const spaceAbove = rect.top - POPUP_GAP - VIEWPORT_MARGIN;
      const openUpwards = spaceBelow < Math.min(POPUP_MAX_HEIGHT, spaceAbove);
      const available = Math.max(openUpwards ? spaceAbove : spaceBelow, POPUP_MIN_HEIGHT);

      setPlacement({
        left: rect.left,
        width: rect.width,
        maxHeight: Math.min(POPUP_MAX_HEIGHT, available),
        ...(openUpwards
          ? { bottom: window.innerHeight - rect.top + POPUP_GAP }
          : { top: rect.bottom + POPUP_GAP }),
      });
    };

    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [isOpen, popupLayer]);

  const selectedOption = options.find((opt) => opt.value === value);

  const optionList = (
    <>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="option"
          aria-selected={option.value === value}
          className={`${styles.customSelectOption} ${option.value === value ? styles.customSelectOptionActive : ""}`}
          onClick={() => {
            onChange(option.value);
            close();
          }}
        >
          {option.label}
        </button>
      ))}
    </>
  );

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
        ref={triggerRef}
        disabled={disabled}
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        className={`${styles.customSelectTrigger} ${triggerClassName}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span>{selectedOption ? selectedOption.label : ""}</span>
        <ChevronDown size={14} className={styles.customSelectChevron} style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s ease" }} />
      </button>

      {isOpen && !disabled && popupLayer === "inline" && (
        <div className={`${styles.customSelectPopup} ${popupClassName}`} ref={popupRef} role="listbox">
          {optionList}
        </div>
      )}

      {isOpen && !disabled && popupLayer === "viewport" && placement && typeof document !== "undefined" && createPortal(
        <div
          className={`${styles.customSelectPopup} ${styles.customSelectPopupPinned} ${popupClassName}`}
          ref={popupRef}
          role="listbox"
          style={{
            position: "fixed",
            left: placement.left,
            width: placement.width,
            maxHeight: placement.maxHeight,
            // Both edges are always set: the stylesheet's `top` resolves against
            // the viewport once this is fixed, and leaving it in place alongside
            // `bottom` over-constrains the box and collapses it.
            ...(placement.top === undefined
              ? { top: "auto", bottom: placement.bottom }
              : { top: placement.top, bottom: "auto" }),
            right: "auto",
          }}
        >
          {optionList}
        </div>,
        document.body,
      )}
    </div>
  );
}
