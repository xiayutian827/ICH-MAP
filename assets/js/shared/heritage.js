const heritageDataUrl = new URL('../../../data/heritage.json', import.meta.url);

export async function loadHeritageData() {
  let response;
  try {
    response = await fetch(heritageDataUrl);
  } catch (error) {
    throw new Error("无法请求非遗数据文件 data/heritage.json", { cause: error });
  }
  if (!response.ok) {
    throw new Error(`非遗数据请求失败（HTTP ${response.status}）`);
  }

  let heritageData;
  try {
    heritageData = await response.json();
  } catch (error) {
    throw new Error("非遗数据文件不是有效的 JSON", { cause: error });
  }
  if (!Array.isArray(heritageData)) {
    throw new Error("非遗数据格式应为数组");
  }

  return heritageData;
}
