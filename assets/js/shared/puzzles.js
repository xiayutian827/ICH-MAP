const puzzleDataUrl = new URL("../../../data/puzzles.json", import.meta.url);

export async function loadPuzzleThemes() {
  const response = await fetch(puzzleDataUrl);
  if (!response.ok) throw new Error(`拼图主题请求失败（HTTP ${response.status}）`);
  const themes = await response.json();
  if (!Array.isArray(themes)) throw new Error("拼图主题配置应为数组");
  return themes;
}
