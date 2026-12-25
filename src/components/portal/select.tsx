"use client";

import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type Option = { value: string; label: string; disabled: boolean };

/** Longer lists than this get a search box. */
const SEARCH_FROM = 7;
const GAP = 6;
const EDGE = 8;

const textOf = (node: ReactNode): string =>
  Children.toArray(node)
    .map((child) =>
      isValidElement<{ children?: ReactNode }>(child) ? textOf(child.props.children) : String(child)
    )
    .join("");

function readOptions(children: ReactNode): Option[] {
  return Children.toArray(children).flatMap((child): Option[] => {
    if (!isValidElement<ComponentProps<"option">>(child)) return [];
    if (child.type === Fragment) return readOptions(child.props.children);
    const label = textOf(child.props.children);
    return [{ value: String(child.props.value ?? label), label, disabled: Boolean(child.props.disabled) }];
  });
}

/**
 * Drop-in replacement for `<select>`: same props, same `<option>` children.
 * The real select stays underneath and holds the value, so FormData, required
 * checks, form resets and react-hook-form keep working. Only the look and the
 * menu are ours.
 */
export function Select({
  children,
  className = "",
  id,
  ref,
  value,
  defaultValue,
  disabled,
  required,
  onChange,
  "aria-label": ariaLabel,
  ...rest
}: ComponentProps<"select">) {
  const options = readOptions(children);
  const listed = options.filter((option) => option.value !== "" || !option.disabled);
  const initial = String(defaultValue ?? options.find((option) => !option.disabled)?.value ?? "");

  const native = useRef<HTMLSelectElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const listId = useId();

  // Where the menu is attached: null until it is first opened.
  const [host, setHost] = useState<Element | null>(null);
  const [wantsOpen, setOpen] = useState(false);
  const open = wantsOpen && !disabled;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState({ index: -1, instant: true });
  const [touched, setTouched] = useState(false);
  const [invalid, setInvalid] = useState(false);

  const subscribe = useCallback((notify: () => void) => {
    const element = native.current;
    const form = element?.form;
    const afterReset = () => setTimeout(notify);
    element?.addEventListener("change", notify);
    form?.addEventListener("reset", afterReset);
    return () => {
      element?.removeEventListener("change", notify);
      form?.removeEventListener("reset", afterReset);
    };
  }, []);
  const held = useSyncExternalStore(
    subscribe,
    () => native.current?.value ?? initial,
    () => initial
  );
  const current = value === undefined ? held : String(value);
  const chosen = options.find((option) => option.value === current);
  const isPlaceholder = !chosen || chosen.value === "";

  const searchable = listed.length > SEARCH_FROM;
  const wanted = query.trim().toLowerCase();
  const shown = wanted ? listed.filter((option) => option.label.toLowerCase().includes(wanted)) : listed;
  const optionId = (index: number) => `${listId}-${index}`;

  const place = useCallback(() => {
    const box = trigger.current?.getBoundingClientRect();
    const panel = menu.current;
    if (!box || !panel) return;
    const height = window.visualViewport?.height ?? window.innerHeight;
    const below = height - box.bottom - GAP - EDGE;
    const above = box.top - GAP - EDGE;
    const up = below < Math.min(panel.scrollHeight, 240) && above > below;
    panel.dataset.side = up ? "top" : "bottom";
    panel.style.minWidth = `${Math.min(box.width, window.innerWidth - EDGE * 2)}px`;
    panel.style.maxHeight = `${Math.max(140, Math.min(up ? above : below, 340))}px`;
    panel.style.top = up ? "auto" : `${box.bottom + GAP}px`;
    panel.style.bottom = up ? `${window.innerHeight - box.top + GAP}px` : "auto";
    panel.style.left = `${Math.max(EDGE, Math.min(box.left, window.innerWidth - panel.offsetWidth - EDGE))}px`;
  }, []);

  useLayoutEffect(() => {
    const panel = menu.current;
    if (!open || !panel) return;
    panel.showPopover();
    place();
    // On touch screens the keyboard would cover the list, so wait for a tap.
    if (window.matchMedia("(pointer: fine)").matches) search.current?.focus({ preventScroll: true });

    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.contains(target) && !trigger.current?.contains(target)) setOpen(false);
    };
    const moved = (event: Event) => {
      if (!panel.contains(event.target as Node | null)) place();
    };
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("scroll", moved, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("scroll", moved, true);
      window.removeEventListener("resize", place);
      if (panel.isConnected) panel.hidePopover();
    };
  }, [open, place]);

  // One highlight travels between the options. Arrow keys move it at once.
  useLayoutEffect(() => {
    const glide = pill.current;
    if (!open || !glide) return;
    const target = list.current?.querySelector<HTMLElement>(`[data-index="${active.index}"]`);
    if (!target) {
      glide.removeAttribute("data-on");
      return;
    }
    const instant = active.instant || !glide.hasAttribute("data-on");
    glide.toggleAttribute("data-instant", instant);
    glide.style.transform = `translateY(${target.offsetTop}px)`;
    glide.style.height = `${target.offsetHeight}px`;
    glide.setAttribute("data-on", "");
    if (active.instant) target.scrollIntoView({ block: "nearest" });
  }, [open, active, query]);

  function show() {
    if (disabled) return;
    setHost(trigger.current?.closest("dialog") ?? document.body);
    setQuery("");
    const at = listed.findIndex((option) => option.value === current);
    setActive({ index: at >= 0 ? at : listed.findIndex((option) => !option.disabled), instant: true });
    setOpen(true);
  }

  function hide() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  function choose(option: Option | undefined) {
    if (!option || option.disabled) return;
    hide();
    const element = native.current;
    if (!element || element.value === option.value) return;
    setTouched(true);
    setInvalid(false);
    element.value = option.value;
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function step(from: number, by: 1 | -1) {
    for (let at = from + by; at >= 0 && at < shown.length; at += by) {
      if (!shown[at].disabled) return setActive({ index: at, instant: true });
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const inSearch = event.target === search.current;
    const letter = event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey;

    if (!open) {
      if (!["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key) && !letter) return;
      event.preventDefault();
      show();
      return;
    }
    if (event.key === "Tab") {
      hide();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      hide();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      step(active.index, event.key === "ArrowDown" ? 1 : -1);
    } else if (!inSearch && event.key === "Home") {
      event.preventDefault();
      step(-1, 1);
    } else if (!inSearch && event.key === "End") {
      event.preventDefault();
      step(shown.length, -1);
    } else if (event.key === "Enter" || (event.key === " " && !inSearch)) {
      event.preventDefault();
      choose(shown[active.index]);
    } else if (letter && !inSearch) {
      event.preventDefault();
      const recent = event.timeStamp - typed.current.at < 700 ? typed.current.text : "";
      typed.current = { text: recent + event.key.toLowerCase(), at: event.timeStamp };
      const index = shown.findIndex(
        (option) => !option.disabled && option.label.toLowerCase().startsWith(typed.current.text)
      );
      if (index >= 0) setActive({ index, instant: true });
    }
  }

  const activeId = open && shown[active.index] ? optionId(active.index) : undefined;

  return (
    <span className={`ui-select ${/(^|\s)w-full(\s|$)/.test(className) ? "w-full" : ""}`}>
      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={host ? listId : undefined}
        aria-activedescendant={searchable ? undefined : activeId}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? hide() : show())}
        onKeyDown={onKeyDown}
        className={`ui-select-trigger ${className}`}
      >
        <span
          key={current}
          data-placeholder={isPlaceholder || undefined}
          className={`ui-select-value ${touched ? "ui-select-swap" : ""}`}
        >
          {chosen?.label || "Select"}
        </span>
        <svg aria-hidden viewBox="0 0 16 16" className="ui-select-chevron">
          <path d="M4 6.25 8 10l4-3.75" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <select
        {...rest}
        {...(value === undefined ? { defaultValue } : { value })}
        ref={(element) => {
          native.current = element;
          if (typeof ref === "function") return ref(element);
          if (ref) ref.current = element;
        }}
        aria-hidden
        tabIndex={-1}
        disabled={disabled}
        required={required}
        onChange={onChange ?? (() => {})}
        onFocus={() => trigger.current?.focus()}
        onInvalid={(event) => {
          event.preventDefault();
          setInvalid(true);
          const fields = Array.from(event.currentTarget.form?.elements ?? []);
          const first = fields.find((field) => field.matches("input, select, textarea") && field.matches(":invalid"));
          if (first === event.currentTarget) setTimeout(() => trigger.current?.focus());
        }}
        className="ui-select-native"
      >
        {children}
      </select>

      {invalid && (
        <span role="alert" className="mt-1 text-xs font-normal text-brand-red">
          Choose an option
        </span>
      )}

      {host &&
        createPortal(
          <div
            ref={menu}
            popover="manual"
            className="ui-menu"
            onKeyDown={onKeyDown}
            onClick={(event) => event.stopPropagation()}
          >
            {searchable && (
              <input
                ref={search}
                type="text"
                role="combobox"
                aria-label="Search the list"
                aria-expanded={open}
                aria-controls={listId}
                aria-activedescendant={activeId}
                autoComplete="off"
                placeholder="Search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive({ index: 0, instant: true });
                }}
                className="ui-menu-search"
              />
            )}
            <div ref={list} id={listId} role="listbox" aria-label={ariaLabel ?? "Options"} className="ui-menu-list">
              <span ref={pill} aria-hidden className="ui-menu-glide" />
              {shown.map((option, index) => (
                <div
                  key={option.value}
                  id={optionId(index)}
                  role="option"
                  data-index={index}
                  data-active={index === active.index || undefined}
                  aria-selected={option.value === current}
                  aria-disabled={option.disabled || undefined}
                  className="ui-option"
                  onPointerDown={(event) => event.preventDefault()}
                  onPointerMove={() => {
                    if (index !== active.index && !option.disabled) setActive({ index, instant: false });
                  }}
                  onClick={() => choose(option)}
                >
                  <span className="ui-option-label">{option.label}</span>
                  <svg aria-hidden viewBox="0 0 16 16" className="ui-option-check">
                    <path d="m3.5 8.5 3 3 6-7" pathLength={1} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              ))}
              {shown.length === 0 && <p className="px-3 py-4 text-sm text-zinc-600">Nothing matches that search.</p>}
            </div>
          </div>,
          host
        )}
    </span>
  );
}
