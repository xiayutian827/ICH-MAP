import { loadHeritageData } from "../shared/heritage.js";
import { loadPuzzleThemes } from "../shared/puzzles.js";
import { routeUrl } from "../shared/routes.js";

const puzzleThemes = loadPuzzleThemes().catch(error => {
  console.warn("地图拼图入口暂不可用：", error);
  return [];
});

  // 创建中国地图
  const map = L.map("map", {
    center: [35.86, 104.20],
    zoom: 4,
    minZoom: 3,
    maxZoom: 18
  });

  // OpenStreetMap底图
  L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }
  ).addTo(map);

  const markers = [];

// 创建非遗地点聚合图层
const markerCluster = L.markerClusterGroup({
  showCoverageOnHover: false,
  spiderfyOnMaxZoom: true,
  maxClusterRadius: 50
});

// 将聚合图层添加到地图
map.addLayer(markerCluster);

function initializeHeritageMap(heritageData) {

  // 红色非遗地点标记
  heritageData.forEach(item => {

   

const marker = L.marker(
  [item.latitude, item.longitude],
  {
    icon: L.divIcon({
      className: "heritage-marker-wrap",
      html: '<div class="heritage-marker"></div>',
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    })
  }
);

// 添加到聚合图层，而不是直接添加到地图
markerCluster.addLayer(marker);



    marker.bindTooltip(item.name);

    marker.on("click", () => {
      showDetail(item);
    });

    markers.push({
      item: item,
      marker: marker
    });

  });

  // 展示项目详情
 
function showDetail(item) {

  document.getElementById("results").style.display = "none";

  const detail = document.getElementById("detail");

  detail.style.display = "block";

  detail.innerHTML = `
    <button class="back-btn" type="button">
      ← 返回项目列表
    </button>

    <h3>${item.name}</h3>

    <span class="tag">${item.category}</span>

    <div class="detail-location">
      📍 ${item.province} · ${item.city}
    </div>

    <div class="detail-info">

      <div class="info-item">
        <span>项目编号</span>
        <strong>${item.projectCode || "待核实"}</strong>
      </div>

      <div class="info-item">
        <span>入选批次</span>
        <strong>${item.batch || "待核实"}</strong>
      </div>

      <div class="info-item">
        <span>所属省份</span>
        <strong>${item.province}</strong>
      </div>

      <div class="info-item">
        <span>所属城市</span>
        <strong>${item.city}</strong>
      </div>

    </div>

    <div class="detail-description">
      ${item.description}
    </div>

    <p class="source-note">
      地图位置为城市级关联位置，非具体传承场所。
      项目资料以官方名录核验结果为准。
    </p>
  `;

  detail.querySelector(".back-btn").addEventListener("click", showResults);
  const sourceNote = detail.querySelector(".source-note");
  puzzleThemes.then(themes => {
    if (!sourceNote.isConnected || !themes.some(theme => theme.projectId === item.id && theme.image)) return;
    const url = new URL(routeUrl("puzzles"));
    url.searchParams.set("id", item.id);
    url.searchParams.set("mode", "drag");
    const link = document.createElement("a");
    link.href = url.href;
    link.textContent = "体验非遗拼图 ↗";
    const action = document.createElement("p");
    action.append(link);
    sourceNote.before(action);
  });
  document.getElementById("listTitle").innerText = "非遗详情";

}


  // 返回列表
  function showResults() {

    document.getElementById("detail").style.display = "none";
    document.getElementById("results").style.display = "block";

    document.getElementById("listTitle").innerText = "非遗探索";

  }

  // 更新搜索结果
  function updateResults() {

    const keyword = document
      .getElementById("search")
      .value.trim()
      .toLowerCase();

    const category = document
      .getElementById("category")
      .value;

    const filtered = heritageData.filter(item => {

      const matchesKeyword =
        item.name.toLowerCase().includes(keyword) ||
        item.city.toLowerCase().includes(keyword) ||
        item.province.toLowerCase().includes(keyword);

      const matchesCategory =
        !category || item.category === category;

      return matchesKeyword && matchesCategory;

    });

    document.getElementById("count").innerText =
      filtered.length + " 个项目";

    const results = document.getElementById("results");

    results.innerHTML = "";

    showResults();

    if (filtered.length === 0) {

      results.innerHTML =
        '<div class="empty">没有找到相关非遗项目，试试其他关键词。</div>';

    }

    filtered.forEach(item => {

      const card = document.createElement("div");

      card.className = "result-card";

      card.innerHTML = `
        <h3>${item.name}</h3>
        <p>${item.province} · ${item.city}</p>
        <span class="tag">${item.category}</span>
      `;

      card.onclick = () => {

        map.flyTo(
          [item.latitude, item.longitude],
          10,
          { duration: 1.2 }
        );

        showDetail(item);

      };

      results.appendChild(card);

    });

    // 匹配的点高亮，不匹配的点淡化
    markers.forEach(({item, marker}) => {

      const visible = filtered.some(
        result => result.id === item.id
      );

      
marker.setOpacity(visible ? 1 : 0.15);


    });

    // 搜索城市或项目后，自动定位匹配地点
    if (keyword && filtered.length > 0) {

      if (filtered.length === 1) {

        const item = filtered[0];

        map.flyTo(
          [item.latitude, item.longitude],
          9,
          { duration: 1.2 }
        );

      } else {

        const bounds = L.latLngBounds(
          filtered.map(item => [
            item.latitude,
            item.longitude
          ])
        );

        map.fitBounds(bounds, {
          padding: [60, 60],
          maxZoom: 7
        });

      }

    }

  }

// 清除搜索并恢复全国地图
document
  .getElementById("clearSearch")
  .addEventListener("click", () => {

    document.getElementById("search").value = "";

    document.getElementById("clearSearch").style.display = "none";

    updateResults();

    map.flyTo(
      [35.86, 104.20],
      4,
      { duration: 1.2 }
    );

  });

  // 监听搜索
 
document
  .getElementById("search")
  .addEventListener("input", () => {

    const keyword = document
      .getElementById("search")
      .value.trim();

    document.getElementById("clearSearch").style.display =
      keyword ? "block" : "none";

    updateResults();

  });


  // 监听类别筛选
  document
    .getElementById("category")
    .addEventListener("change", updateResults);

  // 首次展示全部项目
  updateResults();
  openProjectFromUrl();

  function openProjectFromUrl() {
    const id = new URLSearchParams(location.search).get("id");
    if (id === null) return;

    const target = /^\d+$/.test(id) && markers.find(({ item }) => item.id === Number(id));
    if (!target) {
      const notice = document.createElement("p");
      notice.setAttribute("role", "status");
      notice.className = "empty";
      notice.textContent = "未找到链接指定的非遗项目，可以从下方列表浏览。";
      document.getElementById("results").prepend(notice);
      return;
    }

    map.setView(target.marker.getLatLng(), 10, { animate: false });
    markerCluster.zoomToShowLayer(target.marker, () => showDetail(target.item));
  }
}

async function initializeMapPage() {
  let heritageData;
  try {
    heritageData = await loadHeritageData();
  } catch (error) {
    const results = document.getElementById("results");
    results.setAttribute("role", "alert");
    results.textContent = "非遗数据加载失败。请通过本地静态服务器打开页面，确认 data/heritage.json 存在且格式正确，然后刷新重试。";
    document.getElementById("count").textContent = "加载失败";
    console.error("非遗数据加载失败：", error);
    return;
  }

  initializeHeritageMap(heritageData);
}

initializeMapPage();

