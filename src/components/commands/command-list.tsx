"use client";

import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ChevronLeftIcon, ChevronRightIcon, SearchIcon } from "lucide-react";

import { SEARCH_MAX_LENGTH } from "@/lib/search";
import { cn } from "@/lib/utils";

export type Option = {
  id: string;
  icon: ReactNode;
  label: ReactNode;
  /** A second line, or a detail at the end of the first one. */
  excerpt?: ReactNode;
  detail?: ReactNode;
  /** Follows the detail, and is never cut off. */
  tag?: ReactNode;
  run: () => void;
  /** Shows what else can be done with it. */
  more?: () => void;
};

export type Section = {
  title: string;
  titleHidden?: boolean;
  options: Option[];
};

/** What the options below the field are about, with a way back to all of them. */
type Subject = { icon: ReactNode; title: string; onBack: () => void };

/** A field and the options for what is typed into it, one of which is chosen. */
export function CommandList({
  label,
  placeholder,
  subject,
  text,
  onText,
  sections: allSections,
  empty,
  note,
  searching = false,
  /** Whether an option may already be run while the search goes on. */
  isCertain = () => true,
  autoFocus = subject !== undefined,
  initialId,
  onClose,
}: {
  label: string;
  placeholder: string;
  subject?: Subject;
  text: string;
  onText: (text: string) => void;
  sections: Section[];
  /** Shown when there are no options. */
  empty?: string;
  /** Always shown below them. */
  note?: string;
  searching?: boolean;
  isCertain?: (option: Option) => boolean;
  autoFocus?: boolean;
  /** The option that is chosen at first, unless it is the one at the top. */
  initialId?: string;
  onClose: () => void;
}) {
  const id = useId();
  // Unset until the user moves the choice, so that it stays at the top.
  const [chosen, setChosen] = useState(
    initialId === undefined ? undefined : { text, id: initialId },
  );
  const enterFor = useRef<string>(undefined);

  const sections = allSections.filter(({ options }) => options.length > 0);
  const options = sections.flatMap((section) => section.options);
  const picked =
    chosen?.text === text
      ? options.find((option) => option.id === chosen.id)
      : undefined;
  const active = picked ?? options.at(0);
  const activeId = active && `${id}-${active.id}`;

  useEffect(() => {
    if (activeId) {
      document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
    }
  }, [activeId]);

  // Someone who types fast presses Enter before the results are there.
  const runLate = useEffectEvent(() => {
    if (enterFor.current === text) {
      active?.run();
    }
  });
  useEffect(() => {
    if (!searching) {
      runLate();
    }
  }, [searching]);

  function choose(option: Option) {
    setChosen({ text, id: option.id });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) {
      return;
    }
    const { key, currentTarget } = event;
    const { selectionStart, selectionEnd } = currentTarget;
    if (key === "ArrowDown" || key === "ArrowUp") {
      if (active) {
        const step = key === "ArrowDown" ? 1 : -1;
        const index = options.indexOf(active) + step + options.length;
        choose(options[index % options.length]);
      }
    } else if (key === "Enter") {
      if (picked || !searching || (active && isCertain(active))) {
        active?.run();
      } else {
        enterFor.current = text;
      }
    } else if (
      // At the end of the text, where it would not move the cursor.
      key === "ArrowRight" &&
      active?.more &&
      selectionStart === text.length
    ) {
      active.more();
    } else if (
      (key === "ArrowLeft" || (key === "Backspace" && !event.repeat)) &&
      subject &&
      selectionStart === 0 &&
      selectionEnd === 0
    ) {
      subject.onBack();
    } else {
      return;
    }
    event.preventDefault();
  }

  return (
    <>
      <div className="flex shrink-0 items-center gap-3 border-b px-4">
        {subject ? (
          <button
            type="button"
            aria-label="Back to all commands"
            title="Back"
            className="-ml-2 flex max-w-1/2 min-w-0 shrink-0 items-center gap-1.5 rounded-md bg-secondary py-1 pr-2.5 pl-1 text-sm transition-colors duration-quick hover:bg-accent [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
            onMouseDown={(event) => event.preventDefault()}
            onClick={subject.onBack}
          >
            <ChevronLeftIcon />
            <span className="grid size-5 shrink-0 place-items-center">
              {subject.icon}
            </span>
            <span className="truncate">{subject.title}</span>
          </button>
        ) : (
          <SearchIcon className="size-4.5 shrink-0 text-muted-foreground" />
        )}
        <input
          role="combobox"
          aria-label={label}
          aria-expanded={options.length > 0}
          aria-controls={id}
          aria-describedby={`${id}-keys`}
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          autoFocus={autoFocus}
          className="h-13 min-w-0 flex-1 bg-transparent text-[1rem] text-ellipsis outline-none placeholder:text-muted-foreground"
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          maxLength={SEARCH_MAX_LENGTH}
          value={text}
          onChange={(event) => {
            onText(event.currentTarget.value);
            enterFor.current = undefined;
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          className="-mr-1 shrink-0 rounded-sm px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground pointer-coarse:text-sm"
          onClick={onClose}
        >
          <span className="pointer-coarse:hidden">Esc</span>
          <span className="hidden pointer-coarse:inline">Close</span>
        </button>
      </div>
      <div
        id={id}
        role="listbox"
        aria-label="Results"
        className="min-h-0 overflow-y-auto overscroll-contain p-2 empty:hidden"
        // Keeps the focus in the field.
        onMouseDown={(event) => event.preventDefault()}
      >
        {sections.map(({ title, titleHidden, options }) => (
          <div
            key={title}
            role="group"
            aria-labelledby={`${id}-${title}`}
            className={titleHidden ? undefined : "not-first:mt-2"}
          >
            <div
              id={`${id}-${title}`}
              className={
                titleHidden
                  ? "sr-only"
                  : "px-2 py-1 text-sm font-medium text-muted-foreground"
              }
            >
              {title}
            </div>
            {options.map((option) => (
              <div
                key={option.id}
                id={`${id}-${option.id}`}
                role="option"
                aria-selected={option === active}
                className="group/option flex min-h-9 scroll-my-2 items-center gap-2.5 rounded-md px-2 py-1.5 aria-selected:bg-accent aria-selected:text-accent-foreground pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
                onPointerMove={() => choose(option)}
                onClick={option.run}
              >
                <span className="grid size-5 shrink-0 place-items-center">
                  {option.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-3">
                    <span className="min-w-0 flex-1 truncate">
                      {option.label}
                    </span>
                    {option.detail && (
                      <span className="max-w-2/5 shrink-0 truncate text-sm text-muted-foreground">
                        {option.detail}
                      </span>
                    )}
                    {option.tag && (
                      <span className="shrink-0 text-sm">{option.tag}</span>
                    )}
                  </span>
                  {option.excerpt && (
                    <span className="block truncate text-sm text-muted-foreground">
                      {option.excerpt}
                    </span>
                  )}
                </span>
                {option.more && (
                  <span
                    // The arrow key does the same, so it is not a button of its own.
                    aria-hidden="true"
                    title="Actions (→)"
                    className="-mr-0.5 grid size-6 shrink-0 place-items-center rounded-sm opacity-0 transition-[opacity,background-color] duration-quick group-aria-selected/option:opacity-100 hover:bg-foreground/8 pointer-coarse:-mr-2 pointer-coarse:size-10 pointer-coarse:opacity-100"
                    onClick={(event) => {
                      event.stopPropagation();
                      option.more?.();
                    }}
                  >
                    <ChevronRightIcon />
                  </span>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
      {options.length === 0 && empty && (
        <p
          role="status"
          className="px-4 py-6 text-center text-muted-foreground"
        >
          {empty}
        </p>
      )}
      <p
        role="status"
        className="shrink-0 border-t px-4 py-2.5 text-sm text-muted-foreground empty:hidden"
      >
        {note}
      </p>
      <p
        id={`${id}-keys`}
        className="flex shrink-0 gap-4 border-t px-4 py-2 text-xs text-muted-foreground pointer-coarse:hidden"
      >
        <KeyHint keys="↵" name="Enter">
          Choose
        </KeyHint>
        {subject ? (
          <KeyHint keys="←" name="Left arrow">
            Back
          </KeyHint>
        ) : (
          options.some(({ more }) => more) && (
            <KeyHint keys="→" name="Right arrow" faded={!active?.more}>
              Change
            </KeyHint>
          )
        )}
      </p>
    </>
  );
}

/** What a key does here. */
function KeyHint({
  keys,
  name,
  faded,
  children,
}: {
  keys: string;
  /** What screen readers say instead of the sign. */
  name: string;
  faded?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "flex items-center gap-1.5 transition-opacity duration-quick",
        faded && "opacity-40",
      )}
    >
      <kbd aria-hidden="true" className="key">
        {keys}
      </kbd>
      <span className="sr-only">{name}: </span>
      {children}
    </span>
  );
}
