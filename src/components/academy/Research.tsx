"use client";

import { useContext, useState } from "react";
import { EmergencyCard } from "@/components/health/EmergencyCard";
import { Icon } from "@/components/ui/Icon";
import { cite, CITE_STYLES, type CiteStyle } from "@/lib/academy/cite";
import type { AiFail, IdeasResult, PaperResult } from "@/lib/academy/core";
import type { Idea, Level, SaveError } from "@/lib/academy/logic";
import type { Paper, PaperSort } from "@/lib/academy/sources";
import type { Project } from "@/lib/academy/workspace";
import type { DangerKind } from "@/lib/health/danger";
import type { Lang } from "@/lib/i18n/lang";
import {
  AiTag,
  card,
  ExternalLink,
  Failure,
  fill,
  type DangerT,
  type T,
} from "./common";
import {
  AcademyHandlersContext,
  fieldClass,
  primarySmall,
  secondarySmall,
} from "./handlers";

const YEARS = ["", "2024", "2020", "2015", "2010", "2000"];
const STYLE_NAMES: Record<CiteStyle, string> = {
  apa: "APA 7",
  mla: "MLA 9",
  ieee: "IEEE",
  harvard: "Harvard",
};

function authorsLine(p: Paper) {
  if (p.authors.length === 0) return "";
  return p.authors.length > 3
    ? `${p.authors.slice(0, 3).join(", ")} et al.`
    : p.authors.join(", ");
}

type Explained = Extract<PaperResult, { ok: true }>;
type IdeasOk = Extract<IdeasResult, { ok: true }>;

function PaperCard({
  t,
  danger,
  lang,
  paper,
  n,
  level,
  projectId,
  onSaved,
}: {
  t: T;
  danger: DangerT;
  lang: Lang;
  paper: Paper;
  n: number;
  level: Level;
  projectId: string;
  onSaved: (projectId: string, count: number) => void;
}) {
  const h = useContext(AcademyHandlersContext);
  const r = t.research;
  const [explain, setExplain] = useState<Explained | null>(null);
  const [fail, setFail] = useState<AiFail | null>(null);
  const [busy, setBusy] = useState(false);
  const [citeOpen, setCiteOpen] = useState(false);
  const [style, setStyle] = useState<CiteStyle>("apa");
  const [copied, setCopied] = useState(false);
  const [save, setSave] = useState<"idle" | "saved" | SaveError>("idle");

  const doExplain = async () => {
    if (busy) return;
    if (!paper.abstract) {
      setFail({ ok: false, error: "noAbstract" });
      return;
    }
    setBusy(true);
    setFail(null);
    const res = await h
      .explain(paper.id, level, lang)
      .catch(() => ({ ok: false, error: "error" }) as AiFail);
    setBusy(false);
    if (res.ok) setExplain(res);
    else setFail(res);
  };

  const doSave = async () => {
    if (!projectId) return;
    const res = await h
      .savePaper(projectId, paper.id, "", "")
      .catch(() => null);
    if (res?.ok) {
      setSave("saved");
      onSaved(projectId, res.items.length);
    } else setSave(res && !res.ok ? res.error : "failed");
  };

  const citation = cite(paper, style);
  const s = r.sections;
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex gap-3">
        <span className="font-display text-lg font-bold text-brand">{n}</span>
        <div className="flex min-w-0 flex-col gap-1">
          <ExternalLink
            href={paper.url}
            className="text-base font-bold break-words text-ink hover:text-brand hover:underline"
          >
            {paper.title}
          </ExternalLink>
          {paper.authors.length ? (
            <span className="text-sm text-body">{authorsLine(paper)}</span>
          ) : null}
          <span className="text-sm text-muted">
            {[
              paper.venue,
              paper.year ?? r.noYear,
              fill(r.cited, paper.citedBy, lang),
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <ExternalLink href={paper.url} className={secondarySmall}>
          {r.readPaper}
        </ExternalLink>
        {paper.pdf ? (
          <ExternalLink href={paper.pdf} className={secondarySmall}>
            {r.freePdf}
          </ExternalLink>
        ) : null}
        <button
          type="button"
          className={secondarySmall}
          onClick={() => void doExplain()}
          disabled={busy}
        >
          <Icon name="sparkles" className="h-4 w-4" />
          {busy ? t.working : r.explain}
        </button>
        <button
          type="button"
          className={secondarySmall}
          aria-expanded={citeOpen}
          onClick={() => setCiteOpen(!citeOpen)}
        >
          {r.cite}
        </button>
        {projectId ? (
          <button
            type="button"
            className={secondarySmall}
            onClick={() => void doSave()}
            disabled={save === "saved"}
          >
            {r.addTo}
          </button>
        ) : null}
      </div>
      {save === "saved" ? (
        <p className="text-sm font-semibold text-ok">{r.added}</p>
      ) : null}
      {save !== "idle" && save !== "saved" ? (
        <p className="text-sm text-danger">
          {save === "exists" ? r.exists : t.workspace.errors[save]}
        </p>
      ) : null}
      {citeOpen ? (
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-ground p-3">
          <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            {r.citeStyle}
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
          <p className="text-sm break-words text-ink select-all">{citation}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={secondarySmall}
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(citation)
                  .then(() => setCopied(true));
              }}
            >
              {copied ? r.copied : r.copy}
            </button>
            <span className="text-xs text-body">{r.citeNote}</span>
          </div>
        </div>
      ) : null}
      {fail ? <Failure t={t} danger={danger} fail={fail} /> : null}
      {explain ? (
        <div className="flex flex-col gap-3 rounded-xl border border-brand/30 p-3">
          <AiTag t={t} />
          <p className="text-xs font-semibold text-ink">{r.explainNote}</p>
          <dl className="flex flex-col gap-2 text-sm">
            {(
              [
                [s.summary, explain.explain.summary],
                [s.question, explain.explain.question],
                [s.method, explain.explain.method],
                [s.findings, explain.explain.findings],
                [s.limits, explain.explain.limits],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <dt className="font-bold text-ink">{label}</dt>
                <dd className={value ? "text-body" : "text-muted italic"}>
                  {value || r.notSaid}
                </dd>
              </div>
            ))}
          </dl>
          {explain.explain.terms.length ? (
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-bold text-ink">{s.terms}</span>
              <ul className="flex flex-col gap-1">
                {explain.explain.terms.map((x) => (
                  <li key={x.term}>
                    <b className="text-ink">{x.term}</b>
                    <span className="text-body"> — {x.meaning}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function IdeaList({
  title,
  ideas,
  papers,
  t,
  onKeep,
}: {
  title: string;
  ideas: Idea[];
  papers: Paper[];
  t: T;
  onKeep: ((idea: Idea) => void) | null;
}) {
  if (ideas.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h4 className="font-bold text-ink">{title}</h4>
      <ul className="flex flex-col gap-2">
        {ideas.map((idea) => (
          <li
            key={idea.text}
            className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-3 text-sm"
          >
            <span className="font-semibold text-ink">{idea.text}</span>
            {idea.why ? <span className="text-body">{idea.why}</span> : null}
            {idea.papers.length ? (
              <span className="text-xs text-muted">
                {t.research.basedOn}:{" "}
                {idea.papers
                  .map((n) => `[${n}] ${papers[n - 1]?.title ?? ""}`)
                  .join("; ")}
              </span>
            ) : null}
            {onKeep ? (
              <button
                type="button"
                className={`${secondarySmall} self-start`}
                onClick={() => onKeep(idea)}
              >
                {t.research.keep}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Research Assistant: real papers from OpenAlex, explained from their abstracts, cited by code, saved to projects. */
export function Research({
  t,
  danger,
  lang,
  level,
  projects,
  onProjectItems,
}: {
  t: T;
  danger: DangerT;
  lang: Lang;
  level: Level;
  projects: Project[];
  onProjectItems: (projectId: string, count: number) => void;
}) {
  const h = useContext(AcademyHandlersContext);
  const r = t.research;
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<PaperSort>("relevance");
  const [year, setYear] = useState("");
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState<{
    q: string;
    sort: PaperSort;
    year: string;
  } | null>(null);
  const [papers, setPapers] = useState<Paper[] | null>(null);
  const [dangerKind, setDangerKind] = useState<DangerKind | null>(null);
  const [fail, setFail] = useState<
    AiFail | { ok: false; error: string } | null
  >(null);
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [ideas, setIdeas] = useState<IdeasOk | null>(null);
  const [ideasBusy, setIdeasBusy] = useState(false);
  const [ideasFail, setIdeasFail] = useState<AiFail | null>(null);
  const [kept, setKept] = useState<string[]>([]);

  const search = async () => {
    if (busy) return;
    setBusy(true);
    setFail(null);
    setIdeas(null);
    setIdeasFail(null);
    const res = await h
      .search(q, sort, year || null)
      .catch(() => ({ ok: false, error: "error" }) as const);
    setBusy(false);
    if (res.ok) {
      setPapers(res.papers);
      setDangerKind(res.danger);
      setSearched({ q, sort, year });
    } else setFail(res);
  };

  const findIdeas = async () => {
    if (!searched || ideasBusy) return;
    setIdeasBusy(true);
    setIdeasFail(null);
    const res = await h
      .ideas(searched.q, searched.sort, searched.year || null, lang)
      .catch(() => ({ ok: false, error: "error" }) as AiFail);
    setIdeasBusy(false);
    if (res.ok) setIdeas(res);
    else setIdeasFail(res);
  };

  const keep = async (idea: Idea) => {
    if (!projectId) return;
    const res = await h
      .saveNote({
        id: null,
        projectId,
        kind: "note",
        section: "",
        title: idea.text.slice(0, 300),
        body: idea.why,
        url: "",
        byAi: true,
      })
      .catch(() => null);
    if (res?.ok) {
      setKept([...kept, idea.text]);
      onProjectItems(projectId, res.items.length);
    }
  };

  const chosen = projects.some((p) => p.id === projectId)
    ? projectId
    : (projects[0]?.id ?? "");
  return (
    <section aria-labelledby="research-title" className={card}>
      <div className="flex flex-col gap-1">
        <h2 id="research-title" className="text-xl font-bold">
          {r.title}
        </h2>
        <p className="text-sm text-body">{r.intro}</p>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {r.label}
          <input
            className={fieldClass}
            value={q}
            maxLength={200}
            placeholder={r.placeholder}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {r.sort.label}
            <select
              className={`${fieldClass} w-auto`}
              value={sort}
              onChange={(e) => setSort(e.target.value as PaperSort)}
            >
              <option value="relevance">{r.sort.relevance}</option>
              <option value="cited">{r.sort.cited}</option>
              <option value="newest">{r.sort.newest}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {r.from}
            <select
              className={`${fieldClass} w-auto`}
              value={year}
              onChange={(e) => setYear(e.target.value)}
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y || r.any}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={primarySmall} disabled={busy}>
            <Icon name="search" className="h-4 w-4" />
            {busy ? t.working : r.search}
          </button>
        </div>
      </form>
      <Failure t={t} danger={danger} fail={fail} />
      {dangerKind ? <EmergencyCard kind={dangerKind} t={danger} /> : null}

      {papers ? (
        <div className="flex flex-col gap-3" aria-busy={busy}>
          <p className="text-sm font-semibold text-ink">
            {papers.length ? fill(r.found, papers.length, lang) : r.none}
          </p>
          {papers.length ? (
            <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              {r.addTo}:
              {projects.length ? (
                <select
                  className={`${fieldClass} w-auto max-w-full`}
                  value={chosen}
                  onChange={(e) => setProjectId(e.target.value)}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-normal text-body">{r.noProjects}</span>
              )}
            </label>
          ) : null}
          <ol className="flex flex-col gap-3">
            {papers.map((p, i) => (
              <PaperCard
                key={p.id}
                t={t}
                danger={danger}
                lang={lang}
                paper={p}
                n={i + 1}
                level={level}
                projectId={chosen}
                onSaved={onProjectItems}
              />
            ))}
          </ol>
          {papers.length >= 2 ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-ground p-4">
              <button
                type="button"
                className={`${primarySmall} self-start`}
                onClick={() => void findIdeas()}
                disabled={ideasBusy}
              >
                <Icon name="sparkles" className="h-4 w-4" />
                {ideasBusy ? t.working : r.ideas}
              </button>
              <Failure t={t} danger={danger} fail={ideasFail} />
              {ideas ? (
                <div className="flex flex-col gap-3">
                  <AiTag t={t} />
                  <p className="text-xs font-semibold text-ink">
                    {r.ideasNote}
                  </p>
                  <IdeaList
                    title={r.ideasTitle}
                    ideas={ideas.ideas.questions.filter(
                      (x) => !kept.includes(x.text),
                    )}
                    papers={ideas.papers}
                    t={t}
                    onKeep={chosen ? (x) => void keep(x) : null}
                  />
                  <IdeaList
                    title={r.gapsTitle}
                    ideas={ideas.ideas.gaps.filter(
                      (x) => !kept.includes(x.text),
                    )}
                    papers={ideas.papers}
                    t={t}
                    onKeep={chosen ? (x) => void keep(x) : null}
                  />
                  <IdeaList
                    title={r.conflictsTitle}
                    ideas={ideas.ideas.conflicts}
                    papers={ideas.papers}
                    t={t}
                    onKeep={null}
                  />
                  {kept.length ? (
                    <p className="text-sm font-semibold text-ok">{r.added}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
