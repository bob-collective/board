export function boardWebUrl() {
  const webUrl = process.env.AGENT_BOARD_URL?.trim().replace(/\/+$/, "") ?? "";
  if (/^https:\/\/[A-Za-z0-9.:-]+(?:\/[A-Za-z0-9._~-]+)*$/.test(webUrl)) return webUrl;
}

export function installerSettings() {
  const webUrl = boardWebUrl();
  const calmRepo = process.env.AGENT_CALM_REPO?.trim() ?? "";
  if (!webUrl || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(calmRepo)) return;
  return { webUrl, apiUrl: `${webUrl}/api`, calmRepo };
}
