"use client";

import { useContext, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { cite, CITE_STYLES, type CiteStyle } from "@/lib/academy/cite";
import type { SaveError } from "@/lib/academy/logic";
import {
  bySection,
  fileName,
  projectHtml,
  projectMarkdown,
  sectionNames,
  type Item,
  type Project,
} from "@/lib/academy/workspace";
import type { Lang } from "@/lib/i18n/lang";
import { formatDay } from "@/lib/ui/dhaka-time";
import { card, download, ExternalLink, fill, type T } from "./common";
import {
  AcademyHandlersContext,
  fieldClass,
  primarySmall,
  secondarySmall,
  type NoteInput,
} from "./handlers";

const STYLE_NAMES: Record<CiteStyle, string> = {
  apa: "APA 7",
  mla: "MLA 9",
  ieee: "IEEE",
  harvard: "Harvard",
};
const areaClass = `${fieldClass} min-h-28 py-2.5 leading-relaxed`;

function Badge({ item, t }: { item: Item; t: T }) {
  const w = t.workspace;
  const [label, cls] =
    item.kind === "paper"
      ? [w.paper, "border-line bg-soft text-ink"]
      : item.byAi
        ? [w.byAi, "border-brand/40 bg-tint text-brand"]
        : [w.mine, "border-ok/40 bg-ok/10 text-ink"];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${cls}`}
    >
      {label}
    </span>
  );
}

/** Add or change a note or link. */
function NoteForm({
  t,
  kind,
  projectId,
  sections,
  start,
  onDone,
  onCancel,
}: {
  t: T;
  kind: "note" | "link";
  projectId: string;
  sections: string[];
  start: Item | null;
  onDone: (items: Item[]) => void;
  onCancel: () => void;
}) {
  const h = useContext(AcademyHandlersContext);
  const w = t.workspace;
  const [title, setTitle] = useState(start?.title ?? "");
  const [body, setBody] = useState(start?.body ?? "");
  const [url, setUrl] = useState(start?.url ?? "");
  const [section, setSection] = useState(start?.section ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SaveError | null>(null);
  const listId = `sections-${start?.id ?? kind}`;
  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border border-line bg-ground p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError(null);
        const input: NoteInput = {
          id: start?.id ?? null,
          projectId,
          kind,
          section,
          title,
          body,
          url,
          byAi: start?.byAi ?? false,
        };
        const r = await h.saveNote(input).catch(() => null);
        setBusy(false);
        if (r?.ok) onDone(r.items);
        else setError(r && !r.ok ? r.error : "failed");
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {w.noteTitle}
        <input
          className={fieldClass}
          value={title}
          maxLength={300}
          required={kind === "note"}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      {kind === "link" || start?.url ? (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {w.link}
          <input
            className={fieldClass}
            type="url"
            inputMode="url"
            value={url}
            required={kind === "link"}
            placeholder="https://"
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
      ) : null}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {w.noteBody}
        <textarea
          className={areaClass}
          value={body}
          maxLength={8000}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {w.section}
        <input
          className={fieldClass}
          value={section}
          maxLength={80}
          list={listId}
          placeholder={w.sectionPlaceholder}
          onChange={(e) => setSection(e.target.value)}
        />
        <datalist id={listId}>
          {sections.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </label>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {w.errors[error]}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primarySmall} disabled={busy}>
          {busy ? t.working : w.save}
        </button>
        <button type="button" className={secondarySmall} onClick={onCancel}>
          {w.cancel}
        </button>
      </div>
    </form>
  );
}

function ProjectForm({
  t,
  start,
  onDone,
  onCancel,
}: {
  t: T;
  start: Project | null;
  onDone: (projects: Project[], id: string) => void;
  onCancel: (() => void) | null;
}) {
  const h = useContext(AcademyHandlersContext);
  const w = t.workspace;
  const [title, setTitle] = useState(start?.title ?? "");
  const [question, setQuestion] = useState(start?.question ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SaveError | null>(null);
  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border border-line bg-ground p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError(null);
        const r = await h
          .saveProject(start?.id ?? null, title, question)
          .catch(() => null);
        setBusy(false);
        if (r?.ok) {
          onDone(r.projects, r.id);
          if (!start) {
            setTitle("");
            setQuestion("");
          }
        } else setError(r && !r.ok ? r.error : "failed");
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {w.projectTitle}
        <input
          className={fieldClass}
          value={title}
          maxLength={120}
          required
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {w.question}
        <textarea
          className={`${fieldClass} min-h-20 py-2.5`}
          value={question}
          maxLength={600}
          onChange={(e) => setQuestion(e.target.value)}
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {w.errors[error]}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primarySmall} disabled={busy}>
          {busy ? t.working : start ? w.saveProject : w.create}
        </button>
        {onCancel ? (
          <button type="button" className={secondarySmall} onClick={onCancel}>
            {w.cancel}
          </button>
        ) : null}
      </div>
    </form>
  );
}

function ItemCard({
  t,
  item,
  style,
  sections,
  onItems,
}: {
  t: T;
  item: Item;
  style: CiteStyle;
  sections: string[];
  onItems: (items: Item[]) => void;
}) {
  const h = useContext(AcademyHandlersContext);
  const w = t.workspace;
  const [editing, setEditing] = useState(false);
  const [failed, setFailed] = useState(false);
  if (
    editing &&
    item.projectId &&
    item.kind !== "paper" &&
    item.kind !== "discovery"
  ) {
    return (
      <li>
        <NoteForm
          t={t}
          kind={item.kind}
          projectId={item.projectId}
          sections={sections}
          start={item}
          onDone={(items) => {
            setEditing(false);
            onItems(items);
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge item={item} t={t} />
        <h4 className="min-w-0 font-bold break-words text-ink">
          {item.kind === "paper" ? null : item.title}
        </h4>
      </div>
      {item.kind === "paper" && item.paper ? (
        <p className="text-sm break-words text-ink">
          {cite(item.paper, style)}
        </p>
      ) : null}
      {item.body ? (
        <p className="text-sm leading-relaxed whitespace-pre-wrap text-body">
          {item.body}
        </p>
      ) : null}
      {item.url ? (
        <ExternalLink href={item.url}>
          {item.url.replace(/^https:\/\//, "").slice(0, 80)}
        </ExternalLink>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {item.kind === "note" || item.kind === "link" ? (
          <button
            type="button"
            className={secondarySmall}
            onClick={() => setEditing(true)}
          >
            {w.edit}
          </button>
        ) : null}
        <button
          type="button"
          className={secondarySmall}
          onClick={async () => {
            if (!window.confirm(w.confirmDelete)) return;
            const next = await h
              .deleteItem(item.id, item.projectId)
              .catch(() => null);
            if (next) onItems(next);
            else setFailed(true);
          }}
        >
          <Icon name="trash" className="h-4 w-4" />
          {w.delete}
        </button>
      </div>
      {failed ? <p className="text-sm text-danger">{w.errors.failed}</p> : null}
    </li>
  );
}

/** My research: the person's projects (notes, papers, links in sections) and saved discoveries. Private to them. */
export function Workspace({
  t,
  lang,
  projects,
  onProjects,
  discoveries,
  onDiscoveries,
}: {
  t: T;
  lang: Lang;
  projects: Project[];
  onProjects: (p: Project[]) => void;
  discoveries: Item[];
  onDiscoveries: (items: Item[]) => void;
}) {
  const h = useContext(AcademyHandlersContext);
  const w = t.workspace;
  const [openId, setOpenId] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState<"note" | "link" | null>(null);
  const [editingProject, setEditingProject] = useState(false);
  const [style, setStyle] = useState<CiteStyle>("apa");
  const project = projects.find((p) => p.id === openId) ?? null;

  const open = async (id: string) => {
    setLoading(true);
    setFailed(false);
    const list = await h.items(id).catch(() => null);
    setLoading(false);
    if (list) {
      setItems(list);
      setOpenId(id);
      setAdding(null);
      setEditingProject(false);
    } else setFailed(true);
  };

  const changeItems = (list: Item[]) => {
    setItems(list);
    if (openId)
      onProjects(
        projects.map((p) =>
          p.id === openId ? { ...p, items: list.length } : p,
        ),
      );
  };

  if (project) {
    const sections = sectionNames(items);
    const labels = w.exportLabels;
    const today = formatDay(new Date().toISOString(), lang);
    return (
      <section aria-labelledby="workspace-title" className={card}>
        <button
          type="button"
          className={`${secondarySmall} self-start`}
          onClick={() => setOpenId(null)}
        >
          ← {w.back}
        </button>
        {editingProject ? (
          <ProjectForm
            t={t}
            start={project}
            onDone={(list) => {
              onProjects(list);
              setEditingProject(false);
            }}
            onCancel={() => setEditingProject(false)}
          />
        ) : (
          <div className="flex flex-col gap-1">
            <h2 id="workspace-title" className="text-2xl font-bold break-words">
              {project.title}
            </h2>
            {project.question ? (
              <p className="text-body">
                <b className="text-ink">{labels.question}:</b>{" "}
                {project.question}
              </p>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className={secondarySmall}
                onClick={() => setEditingProject(true)}
              >
                {w.rename}
              </button>
              <button
                type="button"
                className={secondarySmall}
                onClick={async () => {
                  if (!window.confirm(w.confirmDeleteProject)) return;
                  const next = await h
                    .deleteProject(project.id)
                    .catch(() => null);
                  if (next) {
                    onProjects(next);
                    setOpenId(null);
                  } else setFailed(true);
                }}
              >
                <Icon name="trash" className="h-4 w-4" />
                {w.deleteProject}
              </button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-ground p-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {w.citeStyle}
            <select
              className={`${fieldClass} w-auto`}
              value={style}
              onChange={(e) => setStyle(e.target.value as CiteStyle)}
            >
              {CITE_STYLES.map((c) => (
                <option key={c} value={c}>
                  {STYLE_NAMES[c]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={secondarySmall}
            onClick={() =>
              download(
                fileName(project.title, "md"),
                projectMarkdown(project, items, style, labels, today),
                "text/markdown;charset=utf-8",
              )
            }
          >
            {w.download}: {w.downloadMd}
          </button>
          <button
            type="button"
            className={secondarySmall}
            onClick={() =>
              download(
                fileName(project.title, "doc"),
                projectHtml(project, items, style, labels, today),
                "application/msword;charset=utf-8",
              )
            }
          >
            {w.download}: {w.downloadDoc}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={primarySmall}
            onClick={() => setAdding(adding === "note" ? null : "note")}
          >
            {w.addNote}
          </button>
          <button
            type="button"
            className={secondarySmall}
            onClick={() => setAdding(adding === "link" ? null : "link")}
          >
            {w.addLink}
          </button>
        </div>
        {adding ? (
          <NoteForm
            key={adding}
            t={t}
            kind={adding}
            projectId={project.id}
            sections={sections}
            start={null}
            onDone={(list) => {
              changeItems(list);
              setAdding(null);
            }}
            onCancel={() => setAdding(null)}
          />
        ) : null}
        {failed ? (
          <p className="text-sm text-danger">{w.errors.failed}</p>
        ) : null}
        {items.length === 0 ? (
          <p className="text-sm text-body">{w.nothing}</p>
        ) : null}
        {bySection(items).map((g) => (
          <div key={g.section || "-"} className="flex flex-col gap-2">
            <h3 className="text-lg font-bold">{g.section || w.otherItems}</h3>
            <ul className="flex flex-col gap-2">
              {g.items.map((it) => (
                <ItemCard
                  key={it.id}
                  t={t}
                  item={it}
                  style={style}
                  sections={sections}
                  onItems={changeItems}
                />
              ))}
            </ul>
          </div>
        ))}
        <p className="text-xs text-body">{w.privacy}</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="workspace-title" className={card}>
      <div className="flex flex-col gap-1">
        <h2 id="workspace-title" className="text-xl font-bold">
          {w.title}
        </h2>
        <p className="text-sm text-body">{w.intro}</p>
      </div>
      {projects.length === 0 ? (
        <p className="text-sm text-body">{w.empty}</p>
      ) : null}
      <ul className="grid gap-3 sm:grid-cols-2">
        {projects.map((p) => (
          <li
            key={p.id}
            className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4"
          >
            <span className="font-bold break-words text-ink">{p.title}</span>
            {p.question ? (
              <span className="line-clamp-2 text-sm text-body">
                {p.question}
              </span>
            ) : null}
            <span className="text-xs text-muted">
              {fill(w.items, p.items, lang)}
            </span>
            <button
              type="button"
              className={`${primarySmall} self-start`}
              onClick={() => void open(p.id)}
              disabled={loading}
            >
              {w.open}
            </button>
          </li>
        ))}
      </ul>
      {failed ? <p className="text-sm text-danger">{w.errors.failed}</p> : null}
      <div className="flex flex-col gap-2">
        <h3 className="text-lg font-bold">{w.newProject}</h3>
        <ProjectForm
          t={t}
          start={null}
          onDone={(list, id) => {
            onProjects(list);
            void open(id);
          }}
          onCancel={null}
        />
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-lg font-bold">{w.discoveries}</h3>
        {discoveries.length === 0 ? (
          <p className="text-sm text-body">{w.noDiscoveries}</p>
        ) : null}
        <ul className="flex flex-col gap-2">
          {discoveries.map((d) => (
            <ItemCard
              key={d.id}
              t={t}
              item={d}
              style={style}
              sections={[]}
              onItems={onDiscoveries}
            />
          ))}
        </ul>
      </div>
      <p className="text-xs text-body">{w.privacy}</p>
    </section>
  );
}
