import { useSelector } from "@xstate/store-react";
import { Check, Image, Search, SearchX, Type } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { getAgentStore, selectModel } from "../../agent/agentStore";
import { filterModelOptions } from "../../agent/modelCatalog";
import type { OpenRouterModelCatalog } from "./useOpenRouterModelCatalog";

export default function AgentModelPicker({
  catalog,
  query,
  onQueryChange,
  focusSearch,
}: {
  catalog: OpenRouterModelCatalog;
  query: string;
  onQueryChange: (query: string) => void;
  focusSearch: boolean;
}) {
  const agentStore = getAgentStore();
  const model = useSelector(agentStore, (s) => selectModel(s.context));
  const { modelOptions, isModelCatalogLoading, modelCatalogError } = catalog;
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (focusSearch) searchRef.current?.focus();
  }, [focusSearch]);

  // Bring the current choice to the top on open, even when the remote list
  // arrives later. Keep the order stable as arrow keys move through the group.
  const [initialModel] = useState(model);
  const first = modelOptions.find((option) => option.id === initialModel);
  const ordered = first
    ? [first, ...modelOptions.filter((option) => option !== first)]
    : modelOptions;
  const matches = filterModelOptions(ordered, query);
  const trimmedQuery = query.trim();
  const showCount =
    trimmedQuery && matches.length > 0 && !modelCatalogError && !isModelCatalogLoading;
  let filterStatus = "";
  if (trimmedQuery) {
    filterStatus =
      matches.length === 0
        ? `No models match ${trimmedQuery}`
        : `${matches.length} ${matches.length === 1 ? "model matches" : "models match"}`;
  }

  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold text-slate-100">Model</legend>
      <div className="relative mt-2">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute top-3 left-3 text-slate-400"
        />
        <input
          type="search"
          name="model-search"
          autoComplete="off"
          ref={searchRef}
          spellCheck={false}
          value={query}
          onChange={(event) => {
            if (listRef.current) listRef.current.scrollTop = 0;
            onQueryChange(event.target.value);
          }}
          placeholder="Search by name or provider…"
          aria-label="Search OpenRouter models"
          className="h-10 w-full rounded-lg border border-slate-700 bg-[#10131b] pr-3 pl-9 text-[13px] text-slate-100 outline-hidden placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/15"
        />
      </div>
      <div
        ref={listRef}
        className="editor-scrollbar mt-3 h-[13.625rem] overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-[#10131b] p-1 md:h-[16.875rem]"
      >
        {matches.map((option) => {
          const selected = model === option.id;
          const Capability = option.supportsImages ? Image : Type;
          const capabilityLabel = option.supportsImages ? "Supports image input" : "Text only";
          return (
            <label
              key={option.id}
              title={option.id}
              className={`relative flex h-13 cursor-pointer items-center gap-2 rounded-lg px-2.5 [content-visibility:auto] has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-indigo-300 ${selected ? "bg-indigo-400/15 text-indigo-100" : "text-slate-200 hover:bg-white/5"}`}
            >
              <input
                type="radio"
                name="agent-model"
                checked={selected}
                onChange={() => agentStore.trigger.setModel({ model: option.id })}
                className="pointer-events-none absolute inset-0 size-full scroll-m-1 opacity-0"
              />
              <span className="min-w-0 flex-1" translate="no">
                <span className="block truncate text-[13px] font-medium">{option.label}</span>
                <span className="mt-0.5 block truncate font-mono text-[11px] text-slate-400">
                  {option.id}
                </span>
              </span>
              <span title={capabilityLabel} className="shrink-0 text-slate-400">
                <Capability size={14} aria-hidden="true" />
                <span className="sr-only">{capabilityLabel}</span>
              </span>
              <span className="w-4 shrink-0 text-indigo-300">
                {selected ? <Check size={16} aria-hidden="true" strokeWidth={2.5} /> : null}
              </span>
            </label>
          );
        })}
        {!matches.length ? (
          <div className="flex min-h-full flex-col items-center justify-center gap-2 p-4 text-center">
            <SearchX aria-hidden="true" size={22} className="text-slate-400" />
            <p className="max-w-full text-[13px] wrap-anywhere text-slate-300">
              No models match “{trimmedQuery}”.
            </p>
          </div>
        ) : null}
      </div>
      <p role="status" className={showCount ? "mt-2.5 text-xs text-slate-400" : "sr-only"}>
        {filterStatus}
      </p>
      <p
        role="status"
        className={
          showCount
            ? "sr-only"
            : `mt-2.5 text-xs wrap-anywhere ${modelCatalogError ? "text-amber-300" : "text-slate-400"}`
        }
      >
        {isModelCatalogLoading
          ? "Loading models from OpenRouter…"
          : (modelCatalogError ?? `${modelOptions.length} models from OpenRouter.`)}
      </p>
    </fieldset>
  );
}
