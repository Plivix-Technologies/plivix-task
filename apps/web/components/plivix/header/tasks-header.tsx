/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useRef, useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AddOutline,
  AnalyticsOutline,
  BoardLayoutOutline,
  CalendarLayoutOutline,
  CyclesOutline,
  FolderOutline,
  InfoOutline,
  LayerStackOutline,
  ListLayoutOutline,
  ListOutline,
  LockOutline,
  PreferencesOutline,
  StarOutline,
  SubWorkItemsOutline,
  TableLayoutOutline,
  TimelineLayoutOutline,
  TriggerOutline,
  ViewsOutline,
} from "@makeplane/propel/icons";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import {
  EIssueFilterType,
  EUserPermissions,
  EUserPermissionsLevel,
  ISSUE_DISPLAY_FILTERS_BY_PAGE,
  ISSUE_GROUP_BY_OPTIONS,
} from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { EIssueLayoutTypes, EIssuesStoreType, EViewAccess } from "@plane/types";
import type { IIssueDisplayFilterOptions, IIssueDisplayProperties } from "@plane/types";
import { cn, getPublishViewLink } from "@plane/utils";
// components
import { WorkItemsModal } from "@/components/analytics/work-items/modal";
import { CycleQuickActions } from "@/components/cycles/quick-actions";
import { DisplayFiltersSelection, FiltersDropdown } from "@/components/issues/issue-layouts/filters";
import { ModuleQuickActions } from "@/components/modules";
import { AutomationsDialog } from "../automations/automations-dialog";
import { RefreshButton } from "../live/refresh-button";
import { PhoneBackButton } from "../phone/back-button";
import { SpaceAvatar } from "@/components/plivix/space-avatar";
import { useHierarchy } from "@/components/plivix/use-hierarchy";
import { useIsPhone } from "@/components/plivix/use-is-phone";
import { CreateUpdateProjectViewModal } from "@/components/views/modal";
import { ViewQuickActions } from "@/components/views/quick-actions";
import { WorkItemFiltersToggle } from "@/components/work-item-filters/filters-toggle";
// hooks
import { useCommandPalette } from "@/hooks/store/use-command-palette";
import { useCycle } from "@/hooks/store/use-cycle";
import { useFavorite } from "@/hooks/store/use-favorite";
import { useIssues } from "@/hooks/store/use-issues";
import { useModule } from "@/hooks/store/use-module";
import { useProject } from "@/hooks/store/use-project";
import { useProjectView } from "@/hooks/store/use-project-view";
import { useUserPermissions } from "@/hooks/store/user";
import { useIssuesActions } from "@/hooks/use-issues-actions";
import useLocalStorage from "@/hooks/use-local-storage";
import { RepeatWatcher } from "../list/repeat-watcher";
import { FieldFilter } from "./field-filter";
import { ToolbarChip } from "./toolbar-chip";
import { VIEW_COLORS, ViewIcon, ViewTabs } from "./view-tabs";

const LAYOUTS = [
  { key: EIssueLayoutTypes.LIST, label: "List", Icon: ListLayoutOutline },
  { key: EIssueLayoutTypes.KANBAN, label: "Board", Icon: BoardLayoutOutline },
  { key: EIssueLayoutTypes.CALENDAR, label: "Calendar", Icon: CalendarLayoutOutline },
  { key: EIssueLayoutTypes.GANTT, label: "Gantt", Icon: TimelineLayoutOutline },
  { key: EIssueLayoutTypes.SPREADSHEET, label: "Table", Icon: TableLayoutOutline },
];

type TStoreType =
  | EIssuesStoreType.PROJECT
  | EIssuesStoreType.MODULE
  | EIssuesStoreType.CYCLE
  | EIssuesStoreType.PROJECT_VIEW;

/** The top of a space, a list, a sprint or a saved view: where you are, its views, and the toolbar. */
export const TasksHeader = observer(function TasksHeader({ storeType }: { storeType: TStoreType }) {
  const params = useParams();
  const router = useRouter();
  const { t } = useTranslation();
  const workspaceSlug = params.workspaceSlug?.toString() ?? "";
  const projectId = params.projectId?.toString() ?? "";
  const moduleId = params.moduleId?.toString();
  const cycleId = params.cycleId?.toString();
  const viewId = params.viewId?.toString();
  const entityId = moduleId ?? cycleId ?? viewId ?? projectId;
  const parentRef = useRef<HTMLDivElement>(null);
  const isPhone = useIsPhone();
  // states
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isAutomationsOpen, setIsAutomationsOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  // store hooks
  const {
    issuesFilter: { issueFilters },
  } = useIssues(storeType);
  const { updateFilters } = useIssuesActions(storeType);
  const { issuesFilter: spaceFilter } = useIssues(EIssuesStoreType.PROJECT);
  const { getProjectById, addProjectToFavorites, removeProjectFromFavorites } = useProject();
  const { getModuleById, addModuleToFavorites, removeModuleFromFavorites } = useModule();
  const { getCycleById } = useCycle();
  const { getProjectViews, getViewById, addViewToFavorites, removeViewFromFavorites } = useProjectView();
  const { entityMap } = useFavorite();
  const { toggleCreateIssueModal } = useCommandPalette();
  const { allowPermissions } = useUserPermissions();
  const { folders, lists } = useHierarchy(workspaceSlug);
  const detailsKey = cycleId ? "cycle_sidebar_collapsed" : "module_sidebar_collapsed";
  const { storedValue: isDetailsClosed, setValue: setIsDetailsClosed } = useLocalStorage(detailsKey, "true");
  // derived values
  const project = getProjectById(projectId);
  const list = lists.find(({ id }) => id === moduleId);
  const folder = folders.find(({ id }) => id === list?.folder_id);
  const listDetails = moduleId ? getModuleById(moduleId) : undefined;
  const cycleDetails = cycleId ? getCycleById(cycleId) : undefined;
  const view = viewId ? getViewById(viewId) : undefined;
  const publishLink = view?.anchor ? getPublishViewLink(view.anchor) : undefined;
  const displayFilters = issueFilters?.displayFilters;
  const layout = displayFilters?.layout ?? EIssueLayoutTypes.LIST;
  const layoutOptions = ISSUE_DISPLAY_FILTERS_BY_PAGE.issues.layoutOptions[layout];
  const groupOptions = ISSUE_GROUP_BY_OPTIONS.filter(({ key }) => {
    if (!layoutOptions?.display_filters.group_by?.includes(key)) return false;
    if (key === "module") return !moduleId && !!project?.module_view;
    if (key === "cycle") return !cycleId && !!project?.cycle_view;
    return true;
  });
  const canEdit = allowPermissions(
    [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
    EUserPermissionsLevel.PROJECT,
    workspaceSlug,
    projectId
  );
  const canAutomate = allowPermissions(
    [EUserPermissions.ADMIN],
    EUserPermissionsLevel.PROJECT,
    workspaceSlug,
    projectId
  );
  const base = `/${workspaceSlug}/projects/${projectId}`;
  const isFavorite = !!entityMap[entityId];

  const setDisplayFilters = (filters: Partial<IIssueDisplayFilterOptions>) =>
    void updateFilters(projectId, EIssueFilterType.DISPLAY_FILTERS, filters);
  const setDisplayProperties = (properties: Partial<IIssueDisplayProperties>) =>
    void updateFilters(projectId, EIssueFilterType.DISPLAY_PROPERTIES, properties);

  /** A saved view keeps its own layout, so List, Board and the others lead back to the space. */
  const openLayout = async (newLayout: EIssueLayoutTypes) => {
    if (!viewId) return setDisplayFilters({ layout: newLayout });
    await spaceFilter.fetchFilters(workspaceSlug, projectId);
    void spaceFilter.updateFilters(workspaceSlug, projectId, EIssueFilterType.DISPLAY_FILTERS, { layout: newLayout });
    router.push(`${base}/issues`);
  };

  const toggleFavorite = () => {
    if (viewId) {
      const change = isFavorite ? removeViewFromFavorites : addViewToFavorites;
      void change(workspaceSlug, projectId, viewId);
    } else if (moduleId) {
      const change = isFavorite ? removeModuleFromFavorites : addModuleToFavorites;
      void change(workspaceSlug, projectId, moduleId);
    } else {
      const change = isFavorite ? removeProjectFromFavorites : addProjectToFavorites;
      void change(workspaceSlug, projectId);
    }
  };

  const crumbClassName =
    "flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-body-sm-medium text-secondary hover:bg-layer-transparent-hover";
  const slash = <span className="shrink-0 text-body-xs-regular text-placeholder">/</span>;
  const title = listDetails?.name ?? list?.name ?? cycleDetails?.name ?? view?.name;

  return (
    <div className="flex w-full flex-col">
      <RepeatWatcher
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        entityId={moduleId ?? cycleId ?? viewId}
        storeType={storeType}
      />
      <WorkItemsModal
        isOpen={isAnalyticsOpen}
        onClose={() => setIsAnalyticsOpen(false)}
        projectDetails={project}
        moduleDetails={listDetails ?? undefined}
        cycleDetails={cycleDetails ?? undefined}
      />
      {project && (
        <CreateUpdateProjectViewModal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          workspaceSlug={workspaceSlug}
          projectId={projectId}
        />
      )}
      {/* Where you are */}
      <div
        ref={parentRef}
        className={cn(
          "flex h-12 items-center justify-between gap-2 px-3 md:h-11 md:px-4",
          isPhone && "plivix-chrome bg-surface-1"
        )}
      >
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-0.5">
          <span className="-ml-2 md:hidden">
            <PhoneBackButton />
          </span>
          {project ? (
            <Link href={`${base}/issues`} className={cn(crumbClassName, !title && "text-primary")}>
              <SpaceAvatar id={project.id} name={project.name} logo={project.logo_props} />
              <span className={cn("truncate", title && "hidden sm:inline")}>{project.name}</span>
            </Link>
          ) : (
            <span className="h-5 w-32 animate-pulse rounded-md bg-layer-1" />
          )}
          {folder && (
            <>
              <span className="hidden sm:contents">{slash}</span>
              <span className={cn(crumbClassName, "hidden hover:bg-transparent sm:flex")}>
                <FolderOutline className="size-4 shrink-0 text-tertiary" />
                <span className="truncate">{folder.name}</span>
              </span>
            </>
          )}
          {title && (
            <>
              {slash}
              <span className={cn(crumbClassName, "text-primary hover:bg-transparent")}>
                {cycleId ? (
                  <CyclesOutline className="size-4 shrink-0 text-tertiary" />
                ) : viewId ? (
                  <ViewsOutline className="size-4 shrink-0 text-tertiary" />
                ) : (
                  <ListOutline className="size-4 shrink-0 text-tertiary" />
                )}
                <span className="truncate">{title}</span>
              </span>
            </>
          )}
          {!cycleId && project && (
            <IconButton
              variant="ghost"
              size="xs"
              aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
              icon={<StarOutline className={cn("size-3.5", isFavorite && "fill-current text-warning-primary")} />}
              onClick={toggleFavorite}
            />
          )}
        </nav>
        <div className="flex shrink-0 items-center gap-1">
          {(view?.is_locked || view?.access === EViewAccess.PRIVATE) && (
            <LockOutline
              role="img"
              aria-label={view.is_locked ? t("common.locked") : "Private"}
              className="size-4 text-tertiary"
            />
          )}
          {publishLink && (
            <a
              href={publishLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-caption-md-medium underline"
            >
              {t("common.live")}
            </a>
          )}
          {canAutomate && !viewId && (
            <>
              <button
                type="button"
                onClick={() => setIsAutomationsOpen(true)}
                className="flex h-7 items-center gap-1.5 rounded-md px-2 text-body-xs-medium text-secondary hover:bg-layer-transparent-hover"
              >
                <TriggerOutline className="size-4" />
                <span className="max-md:sr-only">Automate</span>
              </button>
              <AutomationsDialog
                workspaceSlug={workspaceSlug}
                projectId={projectId}
                isOpen={isAutomationsOpen}
                onClose={() => setIsAutomationsOpen(false)}
              />
            </>
          )}
          {canEdit && !viewId && (
            <IconButton
              variant="ghost"
              size="md"
              icon={<Icon icon={AnalyticsOutline} />}
              aria-label="Reports"
              onClick={() => setIsAnalyticsOpen(true)}
            />
          )}
          {(moduleId || cycleId) && (
            <IconButton
              variant="ghost"
              size="md"
              icon={<Icon icon={InfoOutline} />}
              aria-label="Details"
              aria-pressed={isDetailsClosed !== "true"}
              onClick={() => setIsDetailsClosed(isDetailsClosed === "true" ? "false" : "true")}
            />
          )}
          {moduleId && (
            <ModuleQuickActions
              parentRef={parentRef}
              moduleId={moduleId}
              projectId={projectId}
              workspaceSlug={workspaceSlug}
            />
          )}
          {view && (
            <ViewQuickActions
              parentRef={parentRef}
              customClassName="grid size-7 shrink-0 place-items-center rounded-md"
              projectId={projectId}
              view={view}
              workspaceSlug={workspaceSlug}
            />
          )}
          {cycleId && (
            <CycleQuickActions
              parentRef={parentRef}
              cycleId={cycleId}
              projectId={projectId}
              workspaceSlug={workspaceSlug}
            />
          )}
          {isPhone && <RefreshButton />}
        </div>
      </div>
      {/* Views */}
      <div className="border-b border-subtle">
        <ViewTabs
          tabs={[
            ...LAYOUTS.map(({ key, label, Icon: LayoutIcon }) => ({
              key,
              label,
              icon: <ViewIcon color={VIEW_COLORS[key]} icon={LayoutIcon} />,
              isActive: !viewId && layout === key,
              onSelect: () => void openLayout(key),
            })),
            ...(moduleId || cycleId ? [] : (getProjectViews(projectId) ?? [])).map(({ id, name }) => ({
              key: id,
              label: name,
              icon: <ViewIcon color="#0f9d9f" icon={ViewsOutline} />,
              isActive: id === viewId,
              onSelect: () => router.push(`${base}/views/${id}`),
            })),
          ]}
          trailing={
            canEdit && project?.issue_views_view ? (
              <>
                <span className="my-auto h-4 w-px shrink-0 bg-layer-3" />
                <button
                  type="button"
                  onClick={() => setIsViewModalOpen(true)}
                  className="flex shrink-0 items-center gap-1 rounded-sm px-2 text-body-sm-medium text-tertiary hover:text-primary"
                >
                  <AddOutline className="size-4" />
                  View
                </button>
              </>
            ) : undefined
          }
        />
      </div>
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 md:px-4">
        <div className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto">
          {view && !view.is_locked && (
            <Menu>
              <MenuTrigger
                render={
                  <ToolbarChip
                    icon={<ListLayoutOutline className="size-3.5" />}
                    label={`Show as: ${LAYOUTS.find(({ key }) => key === layout)?.label ?? "List"}`}
                  />
                }
              />
              <MenuContent side="bottom" align="start">
                {LAYOUTS.map(({ key, label }) => (
                  <MenuItem
                    key={key}
                    label={label}
                    selected={layout === key}
                    onClick={() => layout !== key && setDisplayFilters({ layout: key })}
                  />
                ))}
              </MenuContent>
            </Menu>
          )}
          {!view?.is_locked && groupOptions.length > 0 && (
            <Menu>
              <MenuTrigger
                render={
                  <ToolbarChip
                    icon={<LayerStackOutline className="size-3.5" />}
                    label={
                      displayFilters?.group_by
                        ? `Group: ${t(groupOptions.find(({ key }) => key === displayFilters.group_by)?.titleTranslationKey ?? "common.none")}`
                        : "Group"
                    }
                    isOn={!!displayFilters?.group_by}
                  />
                }
              />
              <MenuContent side="bottom" align="start">
                {groupOptions.map(({ key, titleTranslationKey }) => (
                  <MenuItem
                    key={String(key)}
                    label={t(titleTranslationKey)}
                    selected={(displayFilters?.group_by ?? null) === key}
                    onClick={() => setDisplayFilters({ group_by: key })}
                  />
                ))}
              </MenuContent>
            </Menu>
          )}
          {!view?.is_locked && layoutOptions?.extra_options.values.includes("sub_issue") && (
            <ToolbarChip
              icon={<SubWorkItemsOutline className="size-3.5" />}
              label="Subtasks"
              aria-pressed={!!displayFilters?.sub_issue}
              isOn={!!displayFilters?.sub_issue}
              onClick={() => setDisplayFilters({ sub_issue: !displayFilters?.sub_issue })}
            />
          )}
          {!view?.is_locked && (
            <FieldFilter
              workspaceSlug={workspaceSlug}
              projectId={projectId}
              value={displayFilters?.plivix_field}
              onChange={(value) => setDisplayFilters({ plivix_field: value })}
            />
          )}
          {!view?.is_locked && (
            <FiltersDropdown
              title="Customize"
              placement="bottom-start"
              menuButton={
                <span className="flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-subtle-1 bg-surface-1 px-2.5 text-caption-md-medium whitespace-nowrap text-secondary hover:bg-layer-transparent-hover">
                  <PreferencesOutline className="size-3.5" />
                  Customize
                </span>
              }
            >
              <DisplayFiltersSelection
                layoutDisplayFiltersOptions={layoutOptions}
                displayFilters={displayFilters ?? {}}
                handleDisplayFiltersUpdate={setDisplayFilters}
                displayProperties={issueFilters?.displayProperties ?? {}}
                handleDisplayPropertiesUpdate={setDisplayProperties}
                ignoreGroupedFilters={moduleId ? ["module"] : cycleId ? ["cycle"] : []}
                cycleViewDisabled={!project?.cycle_view}
                moduleViewDisabled={!project?.module_view}
              />
            </FiltersDropdown>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <WorkItemFiltersToggle entityType={storeType} entityId={entityId} />
          {canEdit && (
            <Button
              variant="primary"
              size="md"
              stretch="auto"
              label="Add task"
              onClick={() => toggleCreateIssueModal(true, storeType)}
            />
          )}
        </div>
      </div>
    </div>
  );
});
