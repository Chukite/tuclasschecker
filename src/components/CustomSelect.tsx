"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { MotionPresence } from "@/components/Motion";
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
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const initialFocus = useRef<number | null>(null);
  const typeahead = useRef({ value: "", time: 0 });
  const popupId = useId();
  const popupReady = popupLayer === "inline" || placement !== null;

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
    if (!isOpen || disabled || !popupReady) return;
    const selectedIndex = options.findIndex((option) => option.value === value);
    const index = initialFocus.current ?? Math.max(selectedIndex, 0);
    optionRefs.current[index]?.focus({ preventScroll: true });
    optionRefs.current[index]?.scrollIntoView?.({ block: "nearest" });
    initialFocus.current = null;
    const handleFocus = (event: FocusEvent) => {
      const target = event.target as Node;
      if (!containerRef.current?.contains(target) && !popupRef.current?.contains(target)) close();
    };
    document.addEventListener("focusin", handleFocus);
    return () => document.removeEventListener("focusin", handleFocus);
  }, [isOpen, disabled, popupReady, options, value, close]);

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

  function focusOption(index: number) {
    const option = optionRefs.current[index];
    option?.focus({ preventScroll: true });
    option?.scrollIntoView?.({ block: "nearest" });
  }

  function handlePopupKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = optionRefs.current.findIndex((option) => option === document.activeElement);
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      triggerRef.current?.focus();
    } else if (event.key === "Tab") {
      close();
      triggerRef.current?.focus();
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) && options.length) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1
        : (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
      focusOption(next);
    } else if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey && event.key !== " ") {
      event.preventDefault();
      const now = Date.now();
      const search = (now - typeahead.current.time < 600 ? typeahead.current.value : "") + event.key.toLocaleLowerCase();
      typeahead.current = { value: search, time: now };
      const match = options.findIndex((option) => option.label.toLocaleLowerCase().startsWith(search));
      if (match >= 0) focusOption(match);
    }
  }

  const optionList = (
    <>
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          role="option"
          aria-selected={option.value === value}
          tabIndex={-1}
          ref={(element) => { optionRefs.current[index] = element; }}
          className={`${styles.customSelectOption} ${option.value === value ? styles.customSelectOptionActive : ""}`}
          onClick={() => {
            onChange(option.value);
            close();
            triggerRef.current?.focus();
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
        tabIndex={-1}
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
        onKeyDown={(event) => {
          if (disabled || !options.length) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            initialFocus.current = event.key === "ArrowUp" ? options.length - 1 : Math.max(options.findIndex((option) => option.value === value), 0);
            setIsOpen(true);
          } else if (event.key === "Escape") close();
        }}
        className={`${styles.customSelectTrigger} ${triggerClassName}`}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? popupId : undefined}
      >
        <span>{selectedOption ? selectedOption.label : ""}</span>
        <ChevronDown aria-hidden="true" size={14} className={styles.customSelectChevron} style={{ transform: isOpen ? "rotate(180deg)" : "none" }} />
      </button>

      <MotionPresence kind="popover">{isOpen && !disabled && popupLayer === "inline" && (
        <div aria-label={ariaLabel} id={popupId} className={`${styles.customSelectPopup} ${popupClassName}`} onKeyDown={handlePopupKeyDown} ref={popupRef} role="listbox">
          {optionList}
        </div>
      )}</MotionPresence>

      {popupLayer === "viewport" && typeof document !== "undefined" && createPortal(
        <MotionPresence kind="popover">{isOpen && !disabled && placement && <div
          className={`${styles.customSelectPopup} ${styles.customSelectPopupPinned} ${popupClassName}`}
          ref={popupRef}
          role="listbox"
          aria-label={ariaLabel}
          id={popupId}
          onKeyDown={handlePopupKeyDown}
          data-placement={placement.top === undefined ? "top" : "bottom"}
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
        </div>}</MotionPresence>,
        document.body,
      )}
    </div>
  );
}
