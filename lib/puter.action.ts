import puter from "@heyputer/puter.js";
import {
  getOrCreateHostingConfig,
  uploadImageToHosting,
} from "./puter.hosting";
import { isHostedUrl } from "./utils";
import { PUTER_WORKER_URL } from "./constants";

const getWorkerBaseUrl = () => {
  const raw = (PUTER_WORKER_URL || "").trim();

  if (!raw) return "";

  // Puter worker URLs must be absolute for fetch/new Request.
  // If protocol is missing, assume https.
  const normalized = /^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(raw)
    ? raw
    : `https://${raw}`;

  try {
    return new URL(normalized).toString().replace(/\/$/, "");
  } catch {
    return "";
  }
};

const buildWorkerUrl = (path: string) => {
  const base = getWorkerBaseUrl();
  if (!base) return "";

  const targetPath = path.replace(/^\/+/, "");
  const baseUrl = new URL(`${base}/`);
  const baseHasApiSuffix = baseUrl.pathname
    .replace(/\/+$/, "")
    .endsWith("/api");

  const normalizedPath = baseHasApiSuffix
    ? targetPath.replace(/^api\//, "")
    : targetPath;

  return new URL(normalizedPath, baseUrl).toString();
};

export const signIn = async () => await puter.auth.signIn();

export const signOut = () => puter.auth.signOut();

export const getCurrentUser = async () => {
  try {
    return await puter.auth.getUser();
  } catch {
    return null;
  }
};

export const createProject = async ({
  item,
  visibility = "private",
}: CreateProjectParams): Promise<DesignItem | null | undefined> => {
  const saveUrl = buildWorkerUrl("api/projects/save");

  if (!saveUrl) {
    console.warn("Missing VITE_PUTER_WORKER_URL; skip history fetch;");
    return null;
  }
  const projectId = item.id;

  const hosting = await getOrCreateHostingConfig();

  const hostedSource = projectId
    ? await uploadImageToHosting({
        hosting,
        url: item.sourceImage,
        projectId,
        label: "source",
      })
    : null;

  const hostedRender =
    projectId && item.renderedImage
      ? await uploadImageToHosting({
          hosting,
          url: item.renderedImage,
          projectId,
          label: "rendered",
        })
      : null;

  const resolvedSource =
    hostedSource?.url ||
    (isHostedUrl(item.sourceImage) ? item.sourceImage : "");

  if (!resolvedSource) {
    console.warn("Failed to host source image, skipping save.");
    return null;
  }

  const resolvedRender = hostedRender?.url
    ? hostedRender?.url
    : item.renderedImage && isHostedUrl(item.renderedImage)
      ? item.renderedImage
      : undefined;

  const {
    sourcePath: _sourcePath,
    renderedPath: _renderedPath,
    publicPath: _publicPath,
    ...rest
  } = item;

  const payload = {
    ...rest,
    sourceImage: resolvedSource,
    renderedImage: resolvedRender,
  };

  try {
    const response = await puter.workers.exec(saveUrl, {
      method: "POST",
      body: JSON.stringify({
        project: payload,
        visibility,
      }),
    });

    if (!response.ok) {
      console.error("failed to save the project", await response.text());
      return null;
    }

    const data = (await response.json()) as { project?: DesignItem | null };

    return data?.project ?? null;
  } catch (e) {
    console.log("Failed to save project", e);
    return null;
  }
};

export const getProjects = async () => {
  const listUrl = buildWorkerUrl("api/projects/list");

  if (!listUrl) {
    console.warn("Missing VITE_PUTER_WORKER_URL; skip history fetch;");
    return [];
  }

  try {
    const response = await puter.workers.exec(listUrl, { method: "GET" });

    if (!response.ok) {
      console.error("Failed to fetch history", await response.text());
      return [];
    }

    const data = (await response.json()) as { projects?: DesignItem[] | null };

    return Array.isArray(data?.projects) ? data?.projects : [];
  } catch (e) {
    console.error("Failed to get projects", e);
    return [];
  }
};

export const getProjectById = async ({ id }: { id: string }) => {
  const getUrl = buildWorkerUrl("api/projects/get");

  if (!getUrl) {
    console.warn("Missing VITE_PUTER_WORKER_URL; skipping project fetch.");
    return null;
  }

  console.log("Fetching project with ID:", id);

  try {
    const projectUrl = new URL(getUrl);
    projectUrl.searchParams.set("id", id);

    const response = await puter.workers.exec(projectUrl.toString(), {
      method: "GET",
    });

    console.log("Fetch project response:", response);

    if (!response.ok) {
      console.error("Failed to fetch project:", await response.text());
      return null;
    }

    const data = (await response.json()) as {
      project?: DesignItem | null;
    };

    console.log("Fetched project data:", data);

    return data?.project ?? null;
  } catch (error) {
    console.error("Failed to fetch project:", error);
    return null;
  }
};

export const deleteProject = async ({ id }: { id: string }) => {
  const deleteUrl = buildWorkerUrl("api/projects/delete");

  if (!deleteUrl) {
    console.warn("Missing VITE_PUTER_WORKER_URL; skipping project delete.");
    return false;
  }

  try {
    const response = await puter.workers.exec(deleteUrl, {
      method: "POST",
      body: JSON.stringify({ id }),
    });

    if (!response.ok) {
      console.error("Failed to delete project:", await response.text());
      return false;
    }

    return true;
  } catch (error) {
    console.error("Failed to delete project:", error);
    return false;
  }
};
