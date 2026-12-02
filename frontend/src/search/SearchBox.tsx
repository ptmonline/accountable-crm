import {
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router";
import { StageBadge } from "../components/Badges";
import { Icon } from "../components/Icon";
import type { Stage } from "../lib/stages";
import type { SearchResults } from "./types";
import { SEARCH_DELAY_MS, useDebouncedValue, useSearch } from "./useSearch";
import styles from "./SearchBox.module.css";

type Kind = "Organization" | "Contact" | "Deal";

/** One result in the dropdown, whatever its group. */
interface Option {
  key: string;
  kind: Kind;
  name: string;
  detail: string | null;
  stage?: Stage;
  path: string;
}

interface Group {
  heading: string;
  options: Option[];
}

/** The three groups in order, leaving out any with no matches. */
export function toGroups(results: SearchResults): Group[] {
  const groups: Group[] = [
    {
      heading: "Organizations",
      options: results.organizations.map((o) => ({
        key: `o${o.id}`,
        kind: "Organization",
        name: o.name,
        detail: o.industry,
        path: `/organizations/${o.id}`,
      })),
    },
    {
      heading: "Contacts",
      options: results.contacts.map((c) => ({
        key: `c${c.id}`,
        kind: "Contact",
        name: c.name,
        detail: c.organization_name,
        path: `/contacts/${c.id}`,
      })),
    },
    {
      heading: "Deals",
      options: results.deals.map((d) => ({
        key: `d${d.id}`,
        kind: "Deal",
        name: d.name,
        detail: d.organization_name,
        stage: d.stage,
        path: `/deals/${d.id}`,
      })),
    },
  ];
  return groups.filter((g) => g.options.length > 0);
}

/** The name with the first part that matches the text in bold, ignoring case. */
export function highlight(name: string, text: string): ReactNode {
  const query = text.trim().toLowerCase();
  const lower = name.toLowerCase();
  // Lower-casing can change a string's length for a few letters: then don't bold.
  const start = lower.length === name.length ? lower.indexOf(query) : -1;
  if (query === "" || start < 0) return name;
  const end = start + query.length;
  return (
    <>
      {name.slice(0, start)}
      <strong className={styles.match}>{name.slice(start, end)}</strong>
      {name.slice(end)}
    </>
  );
}

function optionLabel(option: Option): string {
  return [option.kind, option.name, option.detail, option.stage]
    .filter(Boolean)
    .join(", ");
}

function countText(count: number): string {
  if (count === 0) return "No results";
  return count === 1 ? "1 result" : `${count} results`;
}

/** What the dropdown holds for the text in the box and the settled text it searched for. */
function useResults(text: string, settled: string) {
  const search = useSearch(settled);
  const searching = text.trim() !== "" && settled.trim() !== "";
  // The results on screen, which may still be the previous search's while the next one loads.
  const found = searching ? search.data : undefined;
  const groups = useMemo(() => (found ? toGroups(found.results) : []), [found]);
  const shown = groups.flatMap((g) => g.options);
  // Only results that answer the settled text can be highlighted and opened.
  const current = found?.query === settled.trim();
  return {
    found,
    groups,
    shown,
    current,
    options: current ? shown : [],
    failed: searching && search.isError,
  };
}

/** The search box in the top bar: finds any organization, contact or deal by name. */
export function SearchBox() {
  const navigate = useNavigate();
  const id = useId();
  const listId = `${id}-list`;
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const settled = useDebouncedValue(text, SEARCH_DELAY_MS);
  const { found, groups, shown, current, options, failed } = useResults(
    text,
    settled,
  );
  const showing = open && (failed || !!found);
  const hasList = showing && !failed && shown.length > 0;

  function choose(option: Option) {
    setText("");
    setOpen(false);
    setActive(-1);
    navigate(option.path);
  }

  function move(step: 1 | -1) {
    if (options.length === 0) return;
    setOpen(true);
    setActive((i) =>
      i < 0 && step < 0
        ? options.length - 1
        : (i + step + options.length) % options.length,
    );
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter") {
      const option = showing ? options[active] : undefined;
      if (option) {
        event.preventDefault();
        choose(option);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (showing) setOpen(false);
      else setText("");
      setActive(-1);
    }
  }

  const activeOption = hasList ? options[active] : undefined;

  return (
    <div className={styles.box}>
      <Icon name="search" />
      <input
        className={`input ${styles.input}`}
        type="search"
        role="combobox"
        aria-label="Search"
        aria-autocomplete="list"
        aria-expanded={hasList}
        aria-controls={hasList ? listId : undefined}
        aria-activedescendant={
          activeOption ? `${id}-${activeOption.key}` : undefined
        }
        placeholder="Search organizations, contacts and deals"
        autoComplete="off"
        spellCheck={false}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
      />
      <div className="visually-hidden" role="status" aria-live="polite">
        {showing && !failed && current ? countText(shown.length) : ""}
      </div>
      {showing && (
        <Dropdown
          id={id}
          listId={listId}
          groups={groups}
          options={shown}
          active={current ? active : -1}
          failed={failed}
          query={found?.query ?? settled}
          onChoose={choose}
        />
      )}
    </div>
  );
}

interface DropdownProps {
  id: string;
  listId: string;
  groups: Group[];
  options: Option[];
  active: number;
  failed: boolean;
  query: string;
  onChoose: (option: Option) => void;
}

/** The results under the box, or why there are none. */
function Dropdown({
  id,
  listId,
  groups,
  options,
  active,
  failed,
  query,
  onChoose,
}: DropdownProps) {
  let content: ReactNode;
  if (failed)
    content = <p className={styles.message}>Couldn't search. Try again.</p>;
  else if (options.length === 0)
    content = (
      <p className={styles.message}>Nothing matches "{query.trim()}".</p>
    );
  else
    content = (
      <div id={listId} role="listbox" aria-label="Search results">
        {groups.map((group) => (
          <div
            key={group.heading}
            role="group"
            aria-labelledby={`${id}-${group.heading}`}
            className={styles.group}
          >
            <div
              id={`${id}-${group.heading}`}
              className={styles.heading}
              role="presentation"
            >
              {group.heading}
            </div>
            {group.options.map((option) => (
              <Result
                key={option.key}
                id={`${id}-${option.key}`}
                option={option}
                active={options.indexOf(option) === active}
                query={query}
                onChoose={onChoose}
              />
            ))}
          </div>
        ))}
      </div>
    );
  return <div className={styles.dropdown}>{content}</div>;
}

function Result({
  id,
  option,
  active,
  query,
  onChoose,
}: {
  id: string;
  option: Option;
  active: boolean;
  query: string;
  onChoose: (option: Option) => void;
}) {
  return (
    <div
      id={id}
      role="option"
      // Focus stays in the box (aria-activedescendant); -1 keeps the option out of the tab order.
      tabIndex={-1}
      aria-selected={active}
      aria-label={optionLabel(option)}
      className={`${styles.option} ${active ? styles.active : ""}`}
      // Keep focus in the box, so the click lands before the blur closes the list.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onChoose(option)}
      // Focus never reaches an option, so the box's own handler opens it with Enter; this is
      // here for the accessibility rule that a clickable element answers the keyboard too.
      onKeyDown={(e) => {
        if (e.key === "Enter") onChoose(option);
      }}
    >
      <span className={styles.name}>{highlight(option.name, query)}</span>
      {option.detail && <span className={styles.detail}>{option.detail}</span>}
      {option.stage && <StageBadge stage={option.stage} />}
    </div>
  );
}
