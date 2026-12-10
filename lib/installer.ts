export function installerSettings() {
  const webUrl = process.env.AGENT_BOARD_URL?.trim().replace(/\/+$/, "") ?? "";
  const calmRepo = process.env.AGENT_CALM_REPO?.trim() ?? "";
  if (!/^https:\/\/[A-Za-z0-9.:-]+(?:\/[A-Za-z0-9._~-]+)*$/.test(webUrl) ||
      !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(calmRepo)) return;
  return { webUrl, apiUrl: `${webUrl}/api`, calmRepo };
}
